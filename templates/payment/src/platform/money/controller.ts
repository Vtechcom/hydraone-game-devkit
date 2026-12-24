// Deposits and withdrawals: asks the batcher, checks and signs what it sends back, and follows the
// transfers until they end. It draws nothing. Nothing is kept in the browser: after a reload the
// batcher is asked again, so a transfer that is under way shows up again.
import { HydraBridgeError } from '@hydraone-sdk/core';

import { text } from '../../text.ts';
import { formatAda, withdrawalProblem } from '../amounts.ts';
import { BatcherError, type Batcher, type BatcherInfo, type Transfer } from './batcher.ts';
import { checkDeposit, checkRefund, checkWithdrawal, Refused, type Coin } from './check.ts';
import { scriptAddressFor } from './contract.ts';

/** Why nothing can be moved right now. */
export type Blocked =
  | 'loading'
  | 'unreachable'
  | 'otherNetwork'
  | 'noHead'
  | 'otherHead'
  | 'noContract'
  | 'otherContract'
  | 'paused';

export function blockedBy(info: BatcherInfo | null, unreachable: boolean, headId: string | null): Blocked | null {
  if (!info) return unreachable ? 'unreachable' : 'loading';
  if (info.network !== 'preprod') return 'otherNetwork';
  if (!headId) return 'noHead';
  if (info.headId !== headId) return 'otherHead';
  const expected = scriptAddressFor(headId);
  if (!expected) return 'noContract';
  if (info.scriptAddress !== expected) return 'otherContract';
  return info.paused ? 'paused' : null;
}

/** A transfer that will still change without the player doing anything. */
export const inFlight = ({ status }: Transfer): boolean => ['submitted', 'waiting', 'batched'].includes(status);
/** A transfer that is not over: it may also wait for the player to take it back. */
export const pending = (transfer: Transfer): boolean => inFlight(transfer) || transfer.status === 'refundable';

export interface Work {
  kind: 'deposit' | 'withdraw' | 'refund';
  step: 'preparing' | 'signing' | 'sending';
}

export interface MoneyState {
  info: BatcherInfo | null;
  unreachable: boolean;
  /** The newest first. */
  transfers: Transfer[];
  /** Taken back, but the batcher has not seen that yet: since when, by transfer. */
  takingBack: Map<string, number>;
  work: Work | null;
  notice: { tone: 'info' | 'error'; message: string } | null;
}

export interface MoneyContext {
  batcher: Batcher;
  wallet: { address: string; signTx(txCbor: string): Promise<string> };
  /** The head of the game, as the game server last said it. */
  headId(): string | null;
  /** The head of the game and the player's UTxOs in it, asked of the game server now. */
  coins(): Promise<{ headId: string; coins: Coin[] | null }>;
  changed(): void;
  /** The balance may no longer be the one on screen. */
  balanceChanged(): void;
  /** For tests. */
  now?: () => number;
}

export interface Money {
  readonly state: MoneyState;
  /** Reads the batcher again. */
  refresh(): Promise<void>;
  /** Reads it again when that is due: often while a transfer is under way. */
  tick(): void;
  /** `fee` is the one on screen. */
  deposit(amount: bigint, fee: bigint): Promise<void>;
  withdraw(amount: bigint | 'all'): Promise<void>;
  /** Takes back a deposit that was not moved in time. */
  takeBack(txId: string): Promise<void>;
  clearNotice(): void;
  stop(): void;
}

const PENDING_POLL_MS = 4_000;
const IDLE_POLL_MS = 60_000;
/** After this long a transaction that takes a deposit back counts as lost, and can be asked for again. */
const TAKE_BACK_MS = 5 * 60_000;

const price = (lovelace: bigint) => text.ada(formatAda(lovelace));

/** A reason to stop that is said to the player as it is. */
class Stop extends Error {}

export function createMoney(context: MoneyContext): Money {
  const { batcher, wallet } = context;
  const now = context.now ?? Date.now;
  const state: MoneyState = {
    info: null,
    unreachable: false,
    transfers: [],
    takingBack: new Map(),
    work: null,
    notice: null,
  };
  /** Transfers seen under way, so that their end is said once. */
  const followed = new Set<string>();
  /** Every one that was, so that one which then expired stays in the list. */
  const underWay = new Set<string>();
  const follow = (txId: string) => {
    followed.add(txId);
    underWay.add(txId);
  };
  let stopped = false;
  let readAt = 0;
  let reading: Promise<void> | null = null;

  const changed = () => {
    if (!stopped) context.changed();
  };
  const seen = () => JSON.stringify([state.info, state.unreachable, state.transfers], (_, value: unknown) =>
    typeof value === 'bigint' ? String(value) : value,
  );

  async function read(): Promise<void> {
    const before = seen();
    const known = new Map(state.transfers.map((transfer) => [transfer.txId, transfer.status]));
    const [info, transfers] = await Promise.all([
      batcher.info().catch(() => null),
      batcher.transfers(wallet.address).catch(() => null),
    ]);
    if (stopped) return;
    readAt = now();
    for (const [txId, since] of state.takingBack) if (now() - since >= TAKE_BACK_MS) state.takingBack.delete(txId);
    state.info = info;
    state.unreachable = !info;
    let moved = false;
    if (transfers) {
      // "created" is not signed yet, and one that expired unsigned was never more than that.
      state.transfers = transfers.filter(
        ({ txId, status }) => status !== 'created' && (status !== 'expired' || underWay.has(txId)),
      );
      for (const transfer of state.transfers) {
        const old = known.get(transfer.txId);
        if (old !== undefined && old !== transfer.status) moved = true;
        // What was said when it was sent no longer holds.
        if (old !== transfer.status && transfer.status === 'refundable') state.notice = null;
        if (pending(transfer)) follow(transfer.txId);
        else if (followed.delete(transfer.txId)) {
          state.takingBack.delete(transfer.txId);
          state.notice = endOf(transfer);
          moved = true;
        }
      }
    }
    if (seen() !== before) changed();
    if (moved) context.balanceChanged();
  }

  function endOf({ kind, status, amount, fee }: Transfer): MoneyState['notice'] {
    if (status === 'done') {
      return { tone: 'info', message: text.money.done[kind](price(amount)) };
    }
    // Either way the deposit fee comes back with it.
    if (status === 'refunded' || status === 'returned') {
      return { tone: 'info', message: text.money.done[status](price(amount + fee)) };
    }
    if (status === 'cancelled') return { tone: 'info', message: text.money.done.cancelled(price(amount)) };
    return { tone: 'error', message: text.money.done.expired };
  }

  function refresh(): Promise<void> {
    reading ??= read().finally(() => (reading = null));
    return reading;
  }

  /** The batcher and the head of the game, asked again right before something is signed. */
  async function ready(): Promise<{ info: BatcherInfo; headId: string; coins: Coin[] | null }> {
    const [info, head] = await Promise.all([batcher.info(), context.coins()]);
    state.info = info;
    state.unreachable = false;
    const blocked = blockedBy(info, false, head.headId);
    if (blocked) throw new Stop(text.money.blocked[blocked]);
    return { info, headId: head.headId, coins: head.coins };
  }

  function step(kind: Work['kind'], name: Work['step']): void {
    state.work = { kind, step: name };
    changed();
  }

  /** Signs what has passed the check and hands it to the batcher. */
  async function signAndSend(kind: Work['kind'], made: { txCbor: string; txId: string }): Promise<void> {
    if (stopped) return;
    step(kind, 'signing');
    const signed = await wallet.signTx(made.txCbor);
    if (stopped) return;
    step(kind, 'sending');
    try {
      await batcher.submit(made.txId, signed);
    } catch (error) {
      // The answer may be lost after the batcher took it: ask before saying that it failed.
      const current = await batcher.transfer(made.txId).catch(() => null);
      if (!current || current.status === 'created' || current.status === 'expired') throw error;
    }
    follow(made.txId);
    state.notice = { tone: 'info', message: text.money.sent[kind] };
  }

  async function work(kind: Work['kind'], run: () => Promise<void>): Promise<void> {
    if (state.work || stopped) return;
    state.notice = null;
    step(kind, 'preparing');
    try {
      await run();
    } catch (error) {
      state.notice = { tone: 'error', message: reasonOf(error) };
    }
    state.work = null;
    changed();
    // A read that began before this work is not enough.
    await reading;
    await refresh();
    context.balanceChanged();
  }

  function reasonOf(error: unknown): string {
    if (error instanceof Stop) return error.message;
    if (error instanceof Refused) return text.money.refused(error.message);
    if (error instanceof BatcherError) {
      if (error.code === 'NETWORK') return text.money.blocked.unreachable;
      return error.code === 'GAME_NOT_ENABLED' ? text.money.gameNotEnabled : error.message;
    }
    switch (error instanceof HydraBridgeError ? error.code : null) {
      case 'ERR_USER_REJECTED':
        return text.money.signatureRejected;
      case 'ERR_TIMEOUT':
        return text.money.signatureTimedOut;
      case null:
        // Not an answer of the wallet: the game server did not say what the head holds.
        return text.money.gameDown;
      default:
        return text.money.signatureFailed;
    }
  }

  return {
    state,
    refresh,
    tick() {
      const busy = state.transfers.some(inFlight) || state.takingBack.size > 0;
      if (!stopped && now() - readAt >= (busy ? PENDING_POLL_MS : IDLE_POLL_MS)) void refresh();
    },
    deposit: (amount, fee) =>
      work('deposit', async () => {
        const { info, headId } = await ready();
        if (info.depositFee !== fee) throw new Stop(text.money.feeChanged(price(info.depositFee)));
        const made = await batcher.deposit(wallet.address, amount);
        if (made.amount !== amount || made.fee !== fee || made.total !== amount + fee) {
          throw new Refused('The batcher answered with other amounts.');
        }
        checkDeposit(made.txCbor, {
          scriptAddress: scriptAddressFor(headId)!,
          walletAddress: wallet.address,
          headId,
          batcher: info.batcher,
          operator: info.operator,
          amount,
          fee,
          now: now(),
        });
        await signAndSend('deposit', made);
      }),
    withdraw: (amount) =>
      work('withdraw', async () => {
        const { info, headId, coins } = await ready();
        if (!coins) throw new Stop(text.money.blocked.noHead);
        const balance = coins.reduce((sum, coin) => sum + coin.lovelace, 0n);
        const value = amount === 'all' ? balance : amount;
        const problem = withdrawalProblem(value, balance, info.minWithdrawal);
        if (problem) throw new Stop(text.money.problems[problem](price(info.minWithdrawal)));
        const all = value === balance;
        const made = await batcher.withdraw(wallet.address, all ? 'all' : value);
        checkWithdrawal(made.txCbor, {
          scriptAddress: scriptAddressFor(headId)!,
          walletAddress: wallet.address,
          batcher: info.batcher,
          coins,
          amount: all ? 'all' : value,
        });
        await signAndSend('withdraw', made);
      }),
    takeBack: (txId) =>
      work('refund', async () => {
        const transfer = state.transfers.find((item) => item.txId === txId);
        if (transfer?.status !== 'refundable' || !transfer.ref) return;
        const made = await batcher.refund(transfer.ref);
        checkRefund(made.txCbor, {
          walletAddress: wallet.address,
          ref: transfer.ref,
          locked: transfer.amount + transfer.fee,
        });
        await signAndSend('refund', made);
        state.takingBack.set(txId, now());
      }),
    clearNotice() {
      state.notice = null;
      changed();
    },
    stop() {
      stopped = true;
    },
  };
}
