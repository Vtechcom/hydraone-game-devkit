// The check before signing. The transaction comes from the batcher, which the page does not trust:
// it is read here, and refused unless it does exactly what the player was shown. Nothing that the
// batcher says about the transaction counts, only what is in it.
import { addressToHex } from '@hydraone-sdk/core';

import { decode, decodeHex, type Cbor, type CborMap } from './cbor.ts';
import { readDepositDatum, readWithdrawDatum, type PlutusAddress } from './contract.ts';

/** The most a transaction on Cardano may cost the player in network fee. */
export const MAX_NETWORK_FEE = 2_000_000n;
/** The most a failing script may take from collateral. */
const MAX_COLLATERAL = 5_000_000n;
/** The latest `refund_after` accepted: the batcher may not keep a deposit out of reach for longer. */
export const MAX_LOCK_MS = 2 * 60 * 60 * 1000;

export class Refused extends Error {}

export interface DepositExpected {
  scriptAddress: string;
  /** The wallet in use: it owns the deposit, receives it in the head and gets the change. */
  walletAddress: string;
  headId: string;
  batcher: string;
  operator: string;
  /** What reaches the head. */
  amount: bigint;
  fee: bigint;
  now: number;
}

export interface Coin {
  /** `txHash#index`. */
  ref: string;
  lovelace: bigint;
}

export interface WithdrawalExpected {
  scriptAddress: string;
  walletAddress: string;
  batcher: string;
  /** The player's UTxOs in the head, as the game server sees them. */
  coins: Coin[];
  amount: bigint | 'all';
}

export interface RefundExpected {
  walletAddress: string;
  /** The deposit that is taken back, `txHash#index`. */
  ref: string;
  /** What it holds: amount and fee. */
  locked: bigint;
}

// Keys of a transaction body.
const INPUTS = 0;
const OUTPUTS = 1;
const FEE = 2;
const TTL = 3;
const AUXILIARY_DATA_HASH = 7;
const VALIDITY_START = 8;
const SCRIPT_DATA_HASH = 11;
const COLLATERAL = 13;
const REQUIRED_SIGNERS = 14;
const NETWORK_ID = 15;
const COLLATERAL_RETURN = 16;
const TOTAL_COLLATERAL = 17;
const REFERENCE_INPUTS = 18;

/** What a payment may hold. Certificates, reward withdrawals, minting and votes are never signed. */
const PAYMENT_FIELDS = [INPUTS, OUTPUTS, FEE, TTL, AUXILIARY_DATA_HASH, VALIDITY_START, REQUIRED_SIGNERS, NETWORK_ID];
/** Taking a deposit back runs a script, which needs collateral. */
const SCRIPT_FIELDS = [...PAYMENT_FIELDS, SCRIPT_DATA_HASH, COLLATERAL, COLLATERAL_RETURN, TOTAL_COLLATERAL, REFERENCE_INPUTS];

export function checkDeposit(txCbor: string, expected: DepositExpected): void {
  const tx = readTransaction(txCbor, PAYMENT_FIELDS);
  const wallet = walletOf(expected.walletAddress);
  if (tx.fee > MAX_NETWORK_FEE) throw new Refused('The network fee is far above what a deposit costs.');

  const { script, change } = split(tx.outputs, expected.scriptAddress);
  if (change.some((output) => output.address !== wallet.address)) {
    throw new Refused('Some of the money does not come back to your wallet.');
  }
  if (script.lovelace !== expected.amount + expected.fee || script.hasAssets) {
    throw new Refused('The amount is not the one shown.');
  }
  const datum = script.datum && readDepositDatum(script.datum);
  if (!datum) throw new Refused('The deposit is not written the way the contract reads it.');
  if (datum.owner !== wallet.keyHash) throw new Refused('Another key than yours could take the deposit back.');
  if (!isWallet(datum.recipient, wallet)) throw new Refused('The deposit does not go to your wallet.');
  if (datum.headId !== expected.headId) throw new Refused('The deposit goes to another head.');
  if (datum.batcher !== expected.batcher || datum.operator !== expected.operator) {
    throw new Refused('The deposit names another batcher.');
  }
  if (datum.fee !== expected.fee) throw new Refused('The fee is not the one shown.');
  if (datum.refundAfter > BigInt(expected.now + MAX_LOCK_MS)) {
    throw new Refused('You could not take the deposit back for too long.');
  }
}

export function checkWithdrawal(txCbor: string, expected: WithdrawalExpected): void {
  const tx = readTransaction(txCbor, PAYMENT_FIELDS);
  const wallet = walletOf(expected.walletAddress);
  if (tx.fee !== 0n) throw new Refused('A transaction in the head has no fee.');

  const coins = new Map(expected.coins.map((coin) => [coin.ref, coin.lovelace]));
  const spent = tx.inputs.reduce((sum, ref) => {
    const lovelace = coins.get(ref);
    if (lovelace === undefined) throw new Refused('It spends something that is not your balance.');
    return sum + lovelace;
  }, 0n);
  const balance = expected.coins.reduce((sum, coin) => sum + coin.lovelace, 0n);
  const amount = expected.amount === 'all' ? balance : expected.amount;

  const { script, change } = split(tx.outputs, expected.scriptAddress);
  if (change.some((output) => output.address !== wallet.address || output.hasAssets)) {
    throw new Refused('What is left does not come back to your wallet.');
  }
  const returned = change.reduce((sum, output) => sum + output.lovelace, 0n);
  if (script.lovelace !== amount || script.hasAssets || spent - returned !== amount) {
    throw new Refused('The amount is not the one shown.');
  }
  const datum = script.datum && readWithdrawDatum(script.datum);
  if (!datum) throw new Refused('The withdrawal is not written the way the contract reads it.');
  if (datum.owner !== wallet.keyHash) throw new Refused('Another key than yours could take the withdrawal back.');
  if (!isWallet(datum.recipient, wallet)) throw new Refused('The withdrawal does not pay your wallet.');
  if (datum.batcher !== expected.batcher) throw new Refused('The withdrawal names another batcher.');
}

export function checkRefund(txCbor: string, expected: RefundExpected): void {
  const tx = readTransaction(txCbor, SCRIPT_FIELDS);
  const wallet = walletOf(expected.walletAddress);
  if (tx.fee > MAX_NETWORK_FEE) throw new Refused('The network fee is far above what this costs.');
  if (!tx.inputs.includes(expected.ref)) throw new Refused('It does not take back the deposit shown.');
  if (tx.outputs.some((output) => output.address !== wallet.address)) {
    throw new Refused('Some of the money does not come back to your wallet.');
  }
  const returned = tx.outputs.reduce((sum, output) => sum + output.lovelace, 0n);
  if (returned < expected.locked - MAX_NETWORK_FEE) throw new Refused('Less than the deposit comes back.');

  if (tx.fields.has(COLLATERAL)) {
    const total = tx.fields.get(TOTAL_COLLATERAL);
    if (typeof total !== 'bigint' || total > MAX_COLLATERAL) throw new Refused('It puts too much at risk as collateral.');
  }
  const collateralReturn = tx.fields.get(COLLATERAL_RETURN);
  if (collateralReturn !== undefined && readOutput(collateralReturn).address !== wallet.address) {
    throw new Refused('The collateral does not come back to your wallet.');
  }
}

interface Output {
  /** The bytes of the address, in hex. */
  address: string;
  lovelace: bigint;
  hasAssets: boolean;
  /** The inline datum, decoded. */
  datum: Cbor | null;
  hasScript: boolean;
}

interface Transaction {
  inputs: string[];
  outputs: Output[];
  fee: bigint;
  fields: Map<number, Cbor>;
}

const unreadable = () => new Refused('The transaction could not be read.');

function readTransaction(txCbor: string, allowed: number[]): Transaction {
  try {
    const parts = decodeHex(txCbor);
    if (!Array.isArray(parts) || parts.length < 3 || !isMap(parts[0])) throw unreadable();
    const fields = new Map<number, Cbor>();
    for (const [key, value] of parts[0].map) {
      if (typeof key !== 'bigint' || !allowed.includes(Number(key))) {
        throw new Refused('It does more than move your money, so it is not signed.');
      }
      fields.set(Number(key), value);
    }
    const network = fields.get(NETWORK_ID);
    if (network !== undefined && network !== 0n) throw new Refused('It is not for the test network.');
    const inputs = setOf(fields.get(INPUTS)).map(readInput);
    const outputs = setOf(fields.get(OUTPUTS)).map(readOutput);
    const fee = fields.get(FEE);
    if (inputs.length === 0 || new Set(inputs).size !== inputs.length || typeof fee !== 'bigint') throw unreadable();
    return { inputs, outputs, fee, fields };
  } catch (error) {
    throw error instanceof Refused ? error : unreadable();
  }
}

const isMap = (value: Cbor | undefined): value is CborMap =>
  value !== null && typeof value === 'object' && 'map' in value;

/** A list, written as an array or as a set (tag 258). */
function setOf(value: Cbor | undefined): Cbor[] {
  const list = value !== null && typeof value === 'object' && 'tag' in value && value.tag === 258 ? value.value : value;
  if (!Array.isArray(list)) throw unreadable();
  return list;
}

const hexOf = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

function readInput(value: Cbor): string {
  if (!Array.isArray(value) || value.length !== 2) throw unreadable();
  const [hash, index] = value;
  if (!(hash instanceof Uint8Array) || hash.length !== 32 || typeof index !== 'bigint') throw unreadable();
  return `${hexOf(hash)}#${index}`;
}

/** An output as a map (0 address, 1 value, 2 datum, 3 script) or in the older form of an array. */
function readOutput(value: Cbor): Output {
  let address: Cbor | undefined;
  let amount: Cbor | undefined;
  let datumOption: Cbor | undefined;
  let script: Cbor | undefined;
  if (Array.isArray(value) && (value.length === 2 || value.length === 3)) {
    [address, amount] = value;
  } else if (isMap(value)) {
    for (const [key, item] of value.map) {
      if (key === 0n) address = item;
      else if (key === 1n) amount = item;
      else if (key === 2n) datumOption = item;
      else if (key === 3n) script = item;
      else throw unreadable();
    }
  }
  if (!(address instanceof Uint8Array)) throw unreadable();
  const hasAssets = Array.isArray(amount);
  const lovelace = Array.isArray(amount) ? amount[0] : amount;
  if (typeof lovelace !== 'bigint') throw unreadable();
  return { address: hexOf(address), lovelace, hasAssets, datum: inlineDatum(datumOption), hasScript: script !== undefined };
}

/** `[1, #6.24(bytes)]` is a datum written into the output. A datum known by its hash alone is not read. */
function inlineDatum(option: Cbor | undefined): Cbor | null {
  if (!Array.isArray(option) || option.length !== 2 || option[0] !== 1n) return null;
  const wrapped = option[1];
  if (wrapped === null || typeof wrapped !== 'object' || !('tag' in wrapped) || wrapped.tag !== 24) return null;
  return wrapped.value instanceof Uint8Array ? decode(wrapped.value) : null;
}

/** The one output to the script, and all the others. */
function split(outputs: Output[], scriptAddress: string): { script: Output; change: Output[] } {
  const address = addressToHex(scriptAddress);
  const scripts = outputs.filter((output) => output.address === address);
  const change = outputs.filter((output) => output.address !== address);
  const [script] = scripts;
  if (!script || scripts.length !== 1) throw new Refused('It does not pay the batcher contract of this game.');
  if (script.hasScript) throw new Refused('It puts a script into the deposit.');
  return { script, change };
}

interface WalletKeys {
  /** The bytes of the address, in hex. */
  address: string;
  keyHash: string;
  stake: PlutusAddress['stake'];
}

/**
 * The parts of a Shelley address: a header byte naming its kind, then 28 bytes of payment hash and,
 * for a base address, 28 of stake hash.
 */
function walletOf(walletAddress: string): WalletKeys {
  const address = addressToHex(walletAddress);
  const kind = Number.parseInt(address.slice(0, 1), 16);
  // 0 and 2: a key pays, with a stake key or script. 6: a key pays, with no stake part.
  if (address.slice(1, 2) !== '0' || ![0, 2, 6].includes(kind)) {
    throw new Refused('This wallet address cannot own a deposit.');
  }
  const stake = kind === 6 ? null : { script: kind === 2, hash: address.slice(58, 114) };
  return { address, keyHash: address.slice(2, 58), stake };
}

/** Whether the address of a datum is exactly that of the wallet, stake part included. */
const isWallet = (address: PlutusAddress, wallet: WalletKeys): boolean =>
  !address.payment.script &&
  address.payment.hash === wallet.keyHash &&
  address.stake?.hash === wallet.stake?.hash &&
  address.stake?.script === wallet.stake?.script;
