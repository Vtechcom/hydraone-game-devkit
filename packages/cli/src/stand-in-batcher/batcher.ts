// A stand-in for the deposit batcher, so that deposits and withdrawals can be built and tried on an
// offline head. It is not a batcher: there is no L1 and no contract. It keeps the transfers in
// memory and moves them through the states of the real service on short timers. What moves for real
// is test ADA in the head: a deposit that is done comes from the node's address, and a withdrawal
// leaves the player's balance for an address that nothing can spend.
import { randomBytes } from 'node:crypto';

import type { HeadConnection } from '../hydra/types.js';
import { createBridge, openHeadId, queryUtxos } from '../hydra/node.js';
import { fundAddress, submitSigned } from '../hydra/transfer.js';
import {
  type Coin,
  depositTx,
  keyHashOf,
  refundTx,
  STAND_IN_SCRIPT_ADDRESS,
  type UnsignedTx,
  withdrawalTx,
  withSignature,
} from './tx.js';

export type TransferStatus =
  | 'created'
  | 'submitted'
  | 'waiting'
  | 'batched'
  | 'done'
  | 'expired'
  | 'refundable'
  | 'refunded'
  | 'returned'
  | 'cancelled';

/** As `GET /v1/transfers/:txId` answers it. */
export interface Transfer {
  txId: string;
  kind: 'deposit' | 'withdrawal';
  status: TransferStatus;
  address: string;
  amount: string;
  fee: string;
  /** The deposit on L1, `txHash#index`. Null for a withdrawal. */
  ref: string | null;
  createdAt: string;
  updatedAt: string;
}

/** What the stand-in can be told to do, from the dev host page. */
export interface Controls {
  /** Takes nothing new, and what is waiting stays waiting. */
  paused: boolean;
  /** Ten times slower. */
  slow: boolean;
  /**
   * How the next steps of a deposit go: into the head; not in time, so that it can be taken back;
   * refused by the head, so that it goes back on its own; or never included on L1.
   */
  deposits: 'done' | 'refundable' | 'returned' | 'expired';
  /** Answers as a service that does not have this game switched on: no new deposit is taken. */
  gameOff: boolean;
}

export interface Delays {
  submitted: number;
  waiting: number;
  batched: number;
}

export const DEFAULT_DELAYS: Delays = { submitted: 3_000, waiting: 5_000, batched: 4_000 };
const SLOW_FACTOR = 10;

export const DEPOSIT_FEE = 1_500_000n;
const MIN_DEPOSIT = 3_000_000n;
const MAX_DEPOSIT = 1_000_000_000n;
/**
 * Above the smallest output of the ledger that carries the datum of a withdrawal, about 1.5 ADA.
 * For now: the exact number is still to be measured with the contract.
 */
const MIN_WITHDRAWAL = 1_600_000n;
const MIN_REMAINDER = 1_000_000n;
/** How long an unsigned transaction may wait for its signature. */
const SIGN_WITHIN_MS = 5 * 60_000;
/** How far ahead `refund_after` is written into a deposit. */
const REFUND_AFTER_MS = 60 * 60_000;

export class BatcherError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

interface Entry {
  transfer: Transfer;
  unsigned: UnsignedTx;
  /** When the status was last changed. */
  since: number;
  /** A step that talks to the head is under way. */
  busy: boolean;
  /** The transaction that takes a deposit back, once asked for. */
  refund?: UnsignedTx;
  /** The refund has been signed and sent. */
  refunding?: boolean;
}

export interface StandInBatcher {
  info(): Record<string, unknown>;
  deposit(address: string, amount: bigint): UnsignedTx & { amount: string; fee: string; total: string; expiresAt: string };
  withdraw(address: string, amount: bigint | 'all'): Promise<UnsignedTx & { expiresAt: string }>;
  refund(ref: string): UnsignedTx & { expiresAt: string };
  submit(txId: string, signed: string): Promise<Transfer>;
  transfer(txId: string): Transfer;
  transfers(address: string): Transfer[];
  readonly controls: Controls;
  set(changes: Partial<Controls>): Controls;
  /** Cancels the withdrawals that are waiting, and gives the money back in the head. */
  cancelWithdrawals(): void;
  stop(): void;
}

export interface StandInOptions {
  head: HeadConnection;
  delays?: Delays;
  log?: (message: string) => void;
}

export async function createStandInBatcher(options: StandInOptions): Promise<StandInBatcher> {
  const { head, delays = DEFAULT_DELAYS, log = () => undefined } = options;
  const headId = await openHeadId(createBridge(head));
  const batcher = randomBytes(28).toString('hex');
  const operator = randomBytes(28).toString('hex');
  const entries = new Map<string, Entry>();
  const controls: Controls = { paused: false, slow: false, deposits: 'done', gameOff: false };

  const delay = (step: keyof Delays) => delays[step] * (controls.slow ? SLOW_FACTOR : 1);
  const expiry = () => new Date(Date.now() + SIGN_WITHIN_MS).toISOString();

  function move(entry: Entry, status: TransferStatus): void {
    entry.transfer.status = status;
    entry.transfer.updatedAt = new Date().toISOString();
    entry.since = Date.now();
    log(`Stand-in batcher: ${entry.transfer.kind} ${entry.transfer.txId.slice(0, 8)} is ${status}.`);
  }

  /** Runs a step that needs the head, and leaves the transfer as it is to try again if that fails. */
  async function onHead(entry: Entry, step: () => Promise<void>): Promise<void> {
    entry.busy = true;
    try {
      await step();
    } catch (error) {
      entry.since = Date.now();
      log(`Stand-in batcher: ${(error as Error).message}`);
    } finally {
      entry.busy = false;
    }
  }

  function advance(entry: Entry): void {
    const { transfer } = entry;
    const deposit = transfer.kind === 'deposit';
    const age = Date.now() - entry.since;
    if (transfer.status === 'created') {
      if (age >= SIGN_WITHIN_MS) move(entry, 'expired');
    } else if (transfer.status === 'submitted') {
      if (age < delay('submitted')) return;
      move(entry, deposit && controls.deposits === 'expired' ? 'expired' : 'waiting');
    } else if (transfer.status === 'waiting') {
      if (age < delay('waiting')) return;
      // Time runs out also while nothing is batched.
      if (deposit && controls.deposits === 'refundable') move(entry, 'refundable');
      else if (!controls.paused) move(entry, 'batched');
    } else if (transfer.status === 'batched') {
      if (age < delay('batched')) return;
      if (!deposit) return move(entry, 'done');
      if (controls.deposits === 'returned') return move(entry, 'returned');
      void onHead(entry, async () => {
        await fundAddress(head, transfer.address, BigInt(transfer.amount));
        move(entry, 'done');
      });
    } else if (transfer.status === 'refundable' && entry.refunding && age >= delay('batched')) {
      move(entry, 'refunded');
    }
  }

  const timer = setInterval(() => {
    for (const entry of entries.values()) if (!entry.busy) advance(entry);
  }, 200);
  // The server's connections keep the process alive, not this.
  timer.unref();

  function open(kind: Transfer['kind'], address: string, unsigned: UnsignedTx, amount: bigint, fee: bigint) {
    const now = new Date().toISOString();
    const ref = kind === 'deposit' ? `${unsigned.txId}#0` : null;
    const transfer: Transfer = {
      txId: unsigned.txId,
      kind,
      status: 'created',
      address,
      amount: String(amount),
      fee: String(fee),
      ref,
      createdAt: now,
      updatedAt: now,
    };
    entries.set(unsigned.txId, { transfer, unsigned, since: Date.now(), busy: false });
  }

  function takeNew(address: string): void {
    if (controls.paused) throw new BatcherError(503, 'PAUSED', 'The deposit service is paused. Try again later.');
    if (!isPlayer(address)) throw new BatcherError(400, 'INVALID_ADDRESS', 'Expected a testnet payment address.');
  }

  const entryOf = (txId: string): Entry => {
    const entry = entries.get(txId);
    if (!entry) throw new BatcherError(404, 'NOT_FOUND', 'No such transfer.');
    return entry;
  };

  async function coinsOf(address: string): Promise<Coin[]> {
    return (await queryUtxos(head, address))
      .filter(
        ({ output }) =>
          output.amount.every((asset) => asset.unit === 'lovelace') &&
          !output.datum &&
          !output.inlineDatum &&
          !output.scriptRef,
      )
      .map(({ input, output }) => ({
        txHash: input.txHash,
        index: input.outputIndex,
        lovelace: BigInt(output.amount.find((asset) => asset.unit === 'lovelace')!.quantity),
      }));
  }

  return {
    controls,
    info: () => ({
      network: 'preprod',
      headId,
      scriptAddress: STAND_IN_SCRIPT_ADDRESS,
      batcher,
      operator,
      depositFee: String(DEPOSIT_FEE),
      minDeposit: String(MIN_DEPOSIT),
      maxDeposit: String(MAX_DEPOSIT),
      minWithdrawal: String(MIN_WITHDRAWAL),
      depositWaitSeconds: Math.round((delay('submitted') + delay('waiting') + delay('batched')) / 1000),
      withdrawalWaitSeconds: Math.round((delay('submitted') + delay('waiting') + delay('batched')) / 1000),
      paused: controls.paused,
    }),

    deposit(address, amount) {
      takeNew(address);
      // Deposits only: what a player has can always be taken out.
      if (controls.gameOff) {
        throw new BatcherError(403, 'GAME_NOT_ENABLED', 'Deposits are not available for this game.');
      }
      if (amount < MIN_DEPOSIT || amount > MAX_DEPOSIT) {
        throw new BatcherError(400, 'INVALID_AMOUNT', 'The amount is outside the limits of /v1/info.');
      }
      const unsigned = depositTx(address, amount, {
        owner: keyHashOf(address)!,
        recipient: address,
        headId,
        batcher,
        operator,
        fee: DEPOSIT_FEE,
        refundAfter: BigInt(Date.now() + REFUND_AFTER_MS),
      });
      open('deposit', address, unsigned, amount, DEPOSIT_FEE);
      const total = String(amount + DEPOSIT_FEE);
      return { ...unsigned, amount: String(amount), fee: String(DEPOSIT_FEE), total, expiresAt: expiry() };
    },

    async withdraw(address, amount) {
      takeNew(address);
      const coins = await coinsOf(address);
      const balance = coins.reduce((sum, coin) => sum + coin.lovelace, 0n);
      const value = amount === 'all' ? balance : amount;
      if (value > balance) throw new BatcherError(400, 'INSUFFICIENT_BALANCE', 'That is more than the balance.');
      if (value < MIN_WITHDRAWAL) {
        throw new BatcherError(400, 'INVALID_AMOUNT', 'The amount is below the smallest withdrawal.');
      }
      if (balance - value > 0n && balance - value < MIN_REMAINDER) {
        throw new BatcherError(400, 'REMAINDER_TOO_SMALL', 'What stays has to be nothing or at least 1 ADA.');
      }
      const unsigned = withdrawalTx(address, coins, value, batcher);
      open('withdrawal', address, unsigned, value, 0n);
      return { ...unsigned, expiresAt: expiry() };
    },

    refund(ref) {
      const entry = [...entries.values()].find(({ transfer }) => transfer.ref === ref);
      if (!entry) throw new BatcherError(404, 'NOT_FOUND', 'No such deposit.');
      if (entry.transfer.status !== 'refundable') {
        throw new BatcherError(409, 'NOT_REFUNDABLE', 'This deposit cannot be taken back now.');
      }
      const { address, amount, fee, txId } = entry.transfer;
      entry.refund = refundTx(address, { txHash: txId, index: 0 }, BigInt(amount) + BigInt(fee));
      return { ...entry.refund, expiresAt: expiry() };
    },

    async submit(txId, signed) {
      const entry = entries.get(txId) ?? [...entries.values()].find((item) => item.refund?.txId === txId);
      if (!entry) throw new BatcherError(404, 'NOT_FOUND', 'No such transaction.');
      const refund = entry.refund?.txId === txId ? entry.refund : undefined;
      // Sent before: the same answer again.
      if (refund ? entry.refunding : entry.transfer.status !== 'created') return entry.transfer;

      const { address, kind } = entry.transfer;
      const transaction = withSignature(refund ?? entry.unsigned, signed, keyHashOf(address)!);
      if (!transaction) throw new BatcherError(400, 'INVALID_SIGNATURE', 'This is not the signed transaction.');
      if (refund) {
        entry.refunding = true;
        entry.since = Date.now();
        return entry.transfer;
      }
      if (kind === 'withdrawal') {
        entry.busy = true;
        try {
          if (!(await submitSigned(head, transaction))) {
            throw new BatcherError(409, 'INPUTS_SPENT', 'Your balance changed meanwhile. Try again.');
          }
        } finally {
          entry.busy = false;
        }
      }
      move(entry, 'submitted');
      return entry.transfer;
    },

    transfer: (txId) => entryOf(txId).transfer,
    transfers: (address) =>
      [...entries.values()]
        .map((entry) => entry.transfer)
        .filter((transfer) => transfer.address === address)
        .reverse(),

    set(changes) {
      Object.assign(controls, changes);
      return controls;
    },

    cancelWithdrawals() {
      for (const entry of entries.values()) {
        const { kind, status, address, amount } = entry.transfer;
        if (kind !== 'withdrawal' || status !== 'waiting' || entry.busy) continue;
        // Nothing can spend the address it was locked at, so the node's address gives it back.
        void onHead(entry, async () => {
          await fundAddress(head, address, BigInt(amount));
          move(entry, 'cancelled');
        });
      }
    },

    stop: () => clearInterval(timer),
  };
}

function isPlayer(address: string): boolean {
  try {
    return address.startsWith('addr_test1') && keyHashOf(address) !== null;
  } catch {
    return false;
  }
}
