// The batcher contract as the page knows it: where orders are locked and how their datum is laid
// out. Everything that changes with the contract is in this file.
import { addressToBech32 } from '@hydraone-sdk/core';

import type { Cbor } from './cbor.ts';

/** Head ids of offline heads start with the bytes of "offline-". */
const OFFLINE_HEAD_ID = '6f66666c696e652d';

/** Hex of "stand-in-batcher-placeholder": the 28 bytes of a script hash that no script has. */
const PLACEHOLDER_HASH = '7374616e642d696e2d626174636865722d706c616365686f6c646572';

/**
 * The address of the batcher script, where deposits and withdrawals are locked. The page signs
 * nothing that pays any other script.
 */
export const SCRIPT_ADDRESS: { preprod: string | null; offline: string } = {
  /**
   * From contracts/preprod.json of https://github.com/Vtechcom/hydraone-deposit-batcher. It changes
   * with the contract and with the deposit script of hydra-node.
   */
  preprod: 'addr_test1wphem8nagm6kephefjznp6ntrnnyuvnmt24srcemvvqe70gjj8csa',
  /**
   * For the stand-in batcher of `hydraone dev`. No script has this address, so money sent to it on
   * a real chain is lost: it is accepted on an offline head only.
   */
  offline: addressToBech32(`70${PLACEHOLDER_HASH}`),
};

/** The script address the page accepts for this head, or null when it has none for it. */
export const scriptAddressFor = (headId: string): string | null =>
  headId.startsWith(OFFLINE_HEAD_ID) ? SCRIPT_ADDRESS.offline : SCRIPT_ADDRESS.preprod;

/** A Plutus address: the key or script hash that pays, and the one that stakes. All in hex. */
export interface PlutusAddress {
  payment: { script: boolean; hash: string };
  stake: { script: boolean; hash: string } | null;
}

/** `Deposit`, the first constructor of `Order`: locked on L1 until it is moved into the head. */
export interface DepositDatum {
  /** The key that may take the money back. */
  owner: string;
  recipient: PlutusAddress;
  headId: string;
  batcher: string;
  operator: string;
  fee: bigint;
  /** POSIX time in milliseconds after which the owner may take it back. */
  refundAfter: bigint;
}

/** `Withdraw`, the second constructor: locked in the head until it is paid out on L1. */
export interface WithdrawDatum {
  owner: string;
  recipient: PlutusAddress;
  /** The only key that may pay it out in a batch. */
  batcher: string;
}

const DEPOSIT = 0;
const WITHDRAW = 1;

/** Null when `data` is not a `Deposit` in this layout. */
export function readDepositDatum(data: Cbor): DepositDatum | null {
  const fields = fieldsOf(data, DEPOSIT, 7);
  if (!fields) return null;
  const [owner, recipient, headId, batcher, operator, fee, refundAfter] = fields;
  const address = readAddress(recipient!);
  if (!isBytes(owner) || !address || !isBytes(headId) || !isBytes(batcher) || !isBytes(operator)) return null;
  if (typeof fee !== 'bigint' || typeof refundAfter !== 'bigint') return null;
  return {
    owner: hex(owner),
    recipient: address,
    headId: hex(headId),
    batcher: hex(batcher),
    operator: hex(operator),
    fee,
    refundAfter,
  };
}

/** Null when `data` is not a `Withdraw` in this layout. */
export function readWithdrawDatum(data: Cbor): WithdrawDatum | null {
  const fields = fieldsOf(data, WITHDRAW, 3);
  if (!fields) return null;
  const [owner, recipient, batcher] = fields;
  const address = readAddress(recipient!);
  if (!isBytes(owner) || !address || !isBytes(batcher)) return null;
  return { owner: hex(owner), recipient: address, batcher: hex(batcher) };
}

/** The fields of Plutus data constructor `index`, which is CBOR tag 121 + index for the first seven. */
function fieldsOf(data: Cbor, index: number, count: number): Cbor[] | null {
  if (data === null || typeof data !== 'object' || !('tag' in data) || data.tag !== 121 + index) return null;
  return Array.isArray(data.value) && data.value.length === count ? data.value : null;
}

// Address { payment_credential: Credential, stake_credential: Option<Referenced<Credential>> }
function readAddress(data: Cbor): PlutusAddress | null {
  const fields = fieldsOf(data, 0, 2);
  if (!fields) return null;
  const payment = readCredential(fields[0]!);
  if (!payment) return null;
  if (fieldsOf(fields[1]!, 1, 0)) return { payment, stake: null };
  // Some(Inline(credential)). A pointer to a stake credential is not accepted.
  const some = fieldsOf(fields[1]!, 0, 1);
  const inline = some && fieldsOf(some[0]!, 0, 1);
  const stake = inline && readCredential(inline[0]!);
  return stake ? { payment, stake } : null;
}

// Credential { VerificationKey(hash), Script(hash) }
function readCredential(data: Cbor): { script: boolean; hash: string } | null {
  for (const script of [false, true]) {
    const fields = fieldsOf(data, script ? 1 : 0, 1);
    if (fields) return isBytes(fields[0]) ? { script, hash: hex(fields[0]) } : null;
  }
  return null;
}

const isBytes = (value: Cbor | undefined): value is Uint8Array => value instanceof Uint8Array;
const hex = (bytes: Uint8Array): string => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
