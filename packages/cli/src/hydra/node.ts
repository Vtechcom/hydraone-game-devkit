import { HydraBridge, HydraHeadStatus } from '@hydra-sdk/bridge';
import { Converter, type UTxO } from '@hydra-sdk/core';

import { CliError } from '../cli.js';
import { assertTestnetAddress } from './validate.js';
import type { HeadConnection } from './types.js';

/** Head ids of offline heads start with the bytes of "offline-". */
export const OFFLINE_HEAD_ID = '6f66666c696e652d';

export function createBridge(head: HeadConnection): HydraBridge {
  const url = new URL(head.nodeUrl);
  url.searchParams.set('X-Api-Key', head.nodeToken);
  return new HydraBridge({ url: url.href });
}

/** Returns the id of the open head, and throws if the node has none. */
export async function openHeadId(bridge: HydraBridge): Promise<string> {
  const info = await reach(() => bridge.headInfo());
  if (info.headStatus !== HydraHeadStatus.Open || !info.headId) {
    throw new CliError(`The head is not open (${info.headStatus}).`, 'Run "hydraone head status".');
  }
  return info.headId;
}

export async function assertOfflineHead(bridge: HydraBridge): Promise<void> {
  if (!(await openHeadId(bridge)).startsWith(OFFLINE_HEAD_ID)) {
    throw new CliError('Test ADA can only be funded on an offline head.', 'Use the offline head.');
  }
}

/** UTxOs of `address` in the latest confirmed snapshot. */
export async function snapshotUtxos(bridge: HydraBridge, address: string): Promise<UTxO[]> {
  // querySnapshotUtxo always asks the node; queryAddressUTxO may answer from a stale cache.
  const snapshot = await reach(() => bridge.querySnapshotUtxo());
  return Converter.convertUTxOObjectToUTxO(snapshot).filter((u) => u.output.address === address);
}

export async function queryUtxos(head: HeadConnection, address: string): Promise<UTxO[]> {
  assertTestnetAddress(address);
  const bridge = createBridge(head);
  await openHeadId(bridge);
  return snapshotUtxos(bridge, address);
}

/** L2 balance of `address` in lovelace. */
export async function getBalance(head: HeadConnection, address: string): Promise<bigint> {
  return sumLovelace(await queryUtxos(head, address));
}

/** L2 balances of several addresses, all from one snapshot, so that money on its way counts once. */
export async function getBalances(head: HeadConnection, addresses: string[]): Promise<bigint[]> {
  addresses.forEach((address) => assertTestnetAddress(address));
  const bridge = createBridge(head);
  await openHeadId(bridge);
  const snapshot = await reach(() => bridge.querySnapshotUtxo());
  const utxos = Converter.convertUTxOObjectToUTxO(snapshot);
  return addresses.map((address) => sumLovelace(utxos.filter((u) => u.output.address === address)));
}

export function sumLovelace(utxos: UTxO[]): bigint {
  return utxos
    .flatMap((u) => u.output.amount)
    .filter((asset) => asset.unit === 'lovelace')
    .reduce((sum, asset) => sum + BigInt(asset.quantity), 0n);
}

async function reach<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch {
    throw new CliError('Cannot reach the node of the head.', 'Run "hydraone head status".');
  }
}
