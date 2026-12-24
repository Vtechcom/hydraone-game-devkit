import { randomBytes } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

import type { HydraBridge } from '@hydra-sdk/bridge';
import { CardanoWASM } from '@hydra-sdk/cardano-wasm';
import { Resolver, type Protocol, type UTxO } from '@hydra-sdk/core';
import { TxBuilder } from '@hydra-sdk/transaction';

import { CliError } from '../cli.js';
import { addWitnesses } from './keys.js';
import {
  assertOfflineHead,
  createBridge,
  openHeadId,
  snapshotUtxos,
  sumLovelace,
} from './node.js';
import { loadNodeWallet } from './store.js';
import type { DevWallet, HeadConnection } from './types.js';
import { assertTestnetAddress, parseLovelace, type Lovelace } from './validate.js';

export interface Payment {
  txId: string;
}

const CONNECT_TIMEOUT_MS = 30_000;
const CONFIRM_TIMEOUT_MS = 30_000;
/** How long to keep rebuilding a transaction whose inputs another one spent first. */
const CONFLICT_TIMEOUT_MS = 30_000;
/** Transaction metadata label of CIP-20 messages. */
const MESSAGE_LABEL = 674;

/** Sends test ADA from the node's own address. Works on offline heads only. */
export async function fundAddress(
  head: HeadConnection,
  address: string,
  lovelace: Lovelace,
): Promise<Payment> {
  const amount = parseLovelace(lovelace);
  assertTestnetAddress(address);
  const bridge = createBridge(head);
  await assertOfflineHead(bridge);
  const node = await loadNodeWallet(head);
  return oneAtATime(head, node, () => transfer(bridge, node, address, amount));
}

/** Pays `to` from a wallet's L2 funds and waits until a confirmed snapshot holds the payment. */
export async function sendPayment(
  head: HeadConnection,
  wallet: DevWallet,
  to: string,
  lovelace: Lovelace,
): Promise<Payment> {
  const amount = parseLovelace(lovelace);
  assertTestnetAddress(to);
  assertTestnetAddress(wallet.address);
  const bridge = createBridge(head);
  await openHeadId(bridge);
  return oneAtATime(head, wallet, () => transfer(bridge, wallet, to, amount));
}

/**
 * Sends a transaction somebody else signed into the head and waits for a confirmed snapshot.
 * Returns false when another transaction spent its inputs first.
 */
export async function submitSigned(head: HeadConnection, signed: string): Promise<boolean> {
  const bridge = createBridge(head);
  await openHeadId(bridge);
  await connect(bridge);
  try {
    return await submit(bridge, signed);
  } finally {
    await bridge.disconnect();
  }
}

const queues = new Map<string, Promise<unknown>>();

/**
 * Runs the transfers of one sender one after another: they spend the same UTxOs, and each holds
 * one of the few WebSocket connections a node accepts. Other processes can still take the same
 * UTxOs first, which `transfer` handles by building again.
 */
function oneAtATime<T>(head: HeadConnection, sender: DevWallet, task: () => Promise<T>): Promise<T> {
  const key = `${head.nodeUrl} ${sender.address}`;
  const result = (queues.get(key) ?? Promise.resolve()).catch(() => {}).then(task);
  queues.set(key, result);
  return result;
}

async function transfer(
  bridge: HydraBridge,
  wallet: DevWallet,
  to: string,
  amount: bigint,
): Promise<Payment> {
  const params = await bridge.getProtocolParameters();
  assertAboveMinimum(params, to, amount);

  await connect(bridge);
  try {
    const deadline = Date.now() + CONFLICT_TIMEOUT_MS;
    for (;;) {
      const { inputs, change } = selectInputs(
        await snapshotUtxos(bridge, wallet.address),
        amount,
        minimumLovelace(params, wallet.address, amount),
      );
      const builder = new TxBuilder({ isHydra: true, params })
        .setInputs(inputs)
        .txOut(to, [{ unit: 'lovelace', quantity: amount.toString() }])
        .setFee('0')
        // Without a nonce, two identical payments built from the same UTxOs share one txId,
        // and both would be reported as confirmed although only one took place.
        .metadataValue(MESSAGE_LABEL, { msg: [randomBytes(16).toString('hex')] });
      if (change > 0n) {
        builder.txOut(wallet.address, [{ unit: 'lovelace', quantity: change.toString() }]);
      }
      const unsigned = await builder.completeCbor();
      const signed = addWitnesses(unsigned, await wallet.signTx(unsigned));

      if (await submit(bridge, signed)) return { txId: Resolver.resolveTxHash(signed) };

      if (Date.now() > deadline) {
        throw new CliError('Other transactions kept spending the same funds.', 'Try again.');
      }
      await sleep(50 + Math.random() * 250);
    }
  } finally {
    await bridge.disconnect();
  }
}

/**
 * Submits a signed transaction and waits for a confirmed snapshot. Returns false when another
 * transaction spent the inputs first, so that the caller can build a new one.
 */
async function submit(bridge: HydraBridge, signed: string): Promise<boolean> {
  const txId = Resolver.resolveTxHash(signed);
  try {
    await bridge.submitTxSync(
      { type: 'Witnessed Tx ConwayEra', description: '', cborHex: signed, txId },
      { timeout: CONFIRM_TIMEOUT_MS },
    );
    return true;
  } catch (error) {
    const { tag, reason } = error as { tag?: string; reason?: string };
    if (tag === 'TxInvalid' && /All inputs are spent|BadInputsUTxO/.test(reason ?? '')) {
      return false;
    }
    if (tag === 'Timeout') {
      const snapshot = await bridge.querySnapshotUtxo().catch(() => ({}));
      if (Object.keys(snapshot).some((ref) => ref.startsWith(`${txId}#`))) return true;
      throw new CliError(
        `Transaction ${txId} was sent but not confirmed in time.`,
        'Check the balance before retrying.',
      );
    }
    // Without a tag the error did not come from the head, for example a dropped connection.
    if (!tag) throw error;
    throw new CliError(`The head rejected the transaction (${tag}): ${reason}`, 'Run "hydraone head status".');
  }
}

/** Retries for a while: Hexcore refuses a connection when a node already has 8 open. */
async function connect(bridge: HydraBridge): Promise<void> {
  const deadline = Date.now() + CONNECT_TIMEOUT_MS;
  for (;;) {
    const timeout = new AbortController();
    try {
      await Promise.race([
        bridge.connect(),
        sleep(10_000, undefined, { signal: timeout.signal }).then(() => Promise.reject(new Error())),
      ]);
      return;
    } catch {
      await bridge.disconnect();
      if (Date.now() > deadline) {
        throw new CliError('Cannot connect to the node of the head.', 'Run "hydraone head status".');
      }
    } finally {
      timeout.abort();
    }
    await sleep(100 + Math.random() * 400);
  }
}

/** The smallest amount the ledger accepts in an ADA-only output to `address`. */
function minimumLovelace(params: Protocol, address: string, amount: bigint): bigint {
  const output = CardanoWASM.TransactionOutput.new(
    CardanoWASM.Address.from_bech32(address),
    CardanoWASM.Value.new(CardanoWASM.BigNum.from_str(amount.toString())),
  );
  const cost = CardanoWASM.DataCost.new_coins_per_byte(
    CardanoWASM.BigNum.from_str(String(params.coinsPerUtxoSize)),
  );
  return BigInt(CardanoWASM.min_ada_for_output(output, cost).to_str());
}

function assertAboveMinimum(params: Protocol, address: string, amount: bigint): void {
  const minimum = minimumLovelace(params, address, amount);
  if (amount < minimum) {
    throw new CliError(
      `${amount} lovelace is below the ledger minimum of ${minimum} lovelace for one output.`,
      'Use a larger amount.',
    );
  }
}

/** Spends the smallest UTxOs first, leaving either no change or an output the ledger accepts. */
function selectInputs(
  utxos: UTxO[],
  amount: bigint,
  minimumChange: bigint,
): { inputs: UTxO[]; change: bigint } {
  const spendable = utxos
    .filter(
      ({ output }) =>
        output.amount.every((asset) => asset.unit === 'lovelace') &&
        !output.datum &&
        !output.inlineDatum &&
        !output.scriptRef,
    )
    .sort((a, b) => (sumLovelace([a]) < sumLovelace([b]) ? -1 : 1));

  const inputs: UTxO[] = [];
  let total = 0n;
  for (const utxo of spendable) {
    inputs.push(utxo);
    total += sumLovelace([utxo]);
    if (total === amount || total >= amount + minimumChange) {
      return { inputs, change: total - amount };
    }
  }
  if (total < amount) {
    throw new CliError(
      `Not enough funds: ${total} lovelace available, ${amount} needed.`,
      'Fund the wallet, or pay a smaller amount.',
    );
  }
  throw new CliError(
    `Paying ${amount} of ${total} lovelace would leave ${total - amount} lovelace of change, ` +
      `below the ledger minimum of ${minimumChange}.`,
    'Pay the full balance or a smaller amount.',
  );
}
