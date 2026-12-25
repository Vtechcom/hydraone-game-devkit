// The transactions of the stand-in batcher, with the datums of the batcher contract. The game's page
// reads them back before signing (templates/payment/src/platform/money), so both follow the same
// layout.
import { randomBytes } from 'node:crypto';

import { CardanoWASM } from '@hydra-sdk/cardano-wasm';

/**
 * The bytes of "stand-in-batcher-placeholder" as a script hash: no script has it. The game accepts
 * this address on an offline head only.
 */
export const STAND_IN_SCRIPT_ADDRESS = 'addr_test1wpehgctwvskkjm3dvfshgcmgv4ez6urvv93k26r0d3jx2usw5lqpc';

export interface UnsignedTx {
  txCbor: string;
  txId: string;
}

export interface Coin {
  txHash: string;
  index: number;
  lovelace: bigint;
}

export interface Output {
  address: string;
  lovelace: bigint;
  /** Inline datum. */
  datum?: CardanoWASM.PlutusData;
}

export interface DepositDatum {
  /** Key hash that may take the money back, in hex. */
  owner: string;
  /** Bech32 address the head pays. */
  recipient: string;
  headId: string;
  batcher: string;
  operator: string;
  fee: bigint;
  /** POSIX time in milliseconds. */
  refundAfter: bigint;
}

const num = (value: number | bigint) => CardanoWASM.BigNum.from_str(String(value));
const bytes = (hex: string) => CardanoWASM.PlutusData.new_bytes(Buffer.from(hex, 'hex'));
const integer = (value: bigint) =>
  CardanoWASM.PlutusData.new_integer(CardanoWASM.BigInt.from_str(String(value)));

function constr(index: number, ...fields: CardanoWASM.PlutusData[]): CardanoWASM.PlutusData {
  const list = CardanoWASM.PlutusList.new();
  for (const field of fields) list.add(field);
  return CardanoWASM.PlutusData.new_constr_plutus_data(CardanoWASM.ConstrPlutusData.new(num(index), list));
}

/** The payment key hash of a testnet address, or null when a script pays or the address is no good. */
export function keyHashOf(address: string): string | null {
  const parsed = CardanoWASM.Address.from_bech32(address);
  if (parsed.network_id() !== 0) return null;
  const credential = (CardanoWASM.BaseAddress.from_address(parsed) ?? CardanoWASM.EnterpriseAddress.from_address(parsed))
    ?.payment_cred();
  return credential?.to_keyhash()?.to_hex() ?? null;
}

const credentialData = (credential: CardanoWASM.Credential) => {
  const key = credential.to_keyhash();
  return key ? constr(0, bytes(key.to_hex())) : constr(1, bytes(credential.to_scripthash()!.to_hex()));
};

/** A Plutus address: the payment credential, and the stake credential written inline if any. */
function addressData(address: string): CardanoWASM.PlutusData {
  const parsed = CardanoWASM.Address.from_bech32(address);
  const base = CardanoWASM.BaseAddress.from_address(parsed);
  if (base) return constr(0, credentialData(base.payment_cred()), constr(0, constr(0, credentialData(base.stake_cred()))));
  const enterprise = CardanoWASM.EnterpriseAddress.from_address(parsed);
  if (!enterprise) throw new Error('Only base and enterprise addresses are supported.');
  return constr(0, credentialData(enterprise.payment_cred()), constr(1));
}

export const depositDatum = (datum: DepositDatum) =>
  constr(
    0,
    bytes(datum.owner),
    addressData(datum.recipient),
    bytes(datum.headId),
    bytes(datum.batcher),
    bytes(datum.operator),
    integer(datum.fee),
    integer(datum.refundAfter),
  );

export const withdrawDatum = (owner: string, recipient: string, batcher: string) =>
  constr(1, bytes(owner), addressData(recipient), bytes(batcher));

export interface TxParts {
  inputs: { txHash: string; index: number }[];
  outputs: Output[];
  fee: bigint;
  /** Key hashes that have to sign. */
  signers?: string[];
}

export function buildUnsigned({ inputs, outputs, fee, signers }: TxParts): UnsignedTx {
  const txInputs = CardanoWASM.TransactionInputs.new();
  for (const { txHash, index } of inputs) {
    txInputs.add(CardanoWASM.TransactionInput.new(CardanoWASM.TransactionHash.from_hex(txHash), index));
  }
  const txOutputs = CardanoWASM.TransactionOutputs.new();
  for (const { address, lovelace, datum } of outputs) {
    const output = CardanoWASM.TransactionOutput.new(
      CardanoWASM.Address.from_bech32(address),
      CardanoWASM.Value.new(num(lovelace)),
    );
    if (datum) output.set_plutus_data(datum);
    txOutputs.add(output);
  }
  const body = CardanoWASM.TransactionBody.new_tx_body(txInputs, txOutputs, num(fee));
  if (signers) {
    const required = CardanoWASM.Ed25519KeyHashes.new();
    for (const hash of signers) required.add(CardanoWASM.Ed25519KeyHash.from_hex(hash));
    body.set_required_signers(required);
  }
  const txCbor = CardanoWASM.Transaction.new(body, CardanoWASM.TransactionWitnessSet.new()).to_hex();
  return { txCbor, txId: txIdOf(txCbor) };
}

export const txIdOf = (txCbor: string): string =>
  CardanoWASM.FixedTransaction.from_hex(txCbor).transaction_hash().to_hex();

/** The network fee the stand-in writes into its pretend L1 transactions. */
const L1_FEE = 200_000n;
/** What the pretend L1 wallet of the player holds beyond the deposit. */
const L1_REST = 40_000_000n;

/**
 * The transaction on L1 that locks a deposit. An offline head has no L1, so what it spends does not
 * exist: it is only signed and kept.
 */
export function depositTx(player: string, amount: bigint, datum: DepositDatum): UnsignedTx {
  return buildUnsigned({
    inputs: [{ txHash: randomBytes(32).toString('hex'), index: 0 }],
    outputs: [
      { address: STAND_IN_SCRIPT_ADDRESS, lovelace: amount + datum.fee, datum: depositDatum(datum) },
      { address: player, lovelace: L1_REST },
    ],
    fee: L1_FEE,
  });
}

/** The pretend transaction on L1 that takes a deposit back. */
export function refundTx(player: string, ref: { txHash: string; index: number }, locked: bigint): UnsignedTx {
  return buildUnsigned({
    inputs: [ref],
    outputs: [{ address: player, lovelace: locked - L1_FEE }],
    fee: L1_FEE,
    signers: [keyHashOf(player)!],
  });
}

/** The transaction in the head that locks a withdrawal and returns the rest to the player. */
export function withdrawalTx(player: string, coins: Coin[], amount: bigint, batcher: string): UnsignedTx {
  const rest = coins.reduce((sum, coin) => sum + coin.lovelace, 0n) - amount;
  return buildUnsigned({
    inputs: coins,
    outputs: [
      { address: STAND_IN_SCRIPT_ADDRESS, lovelace: amount, datum: withdrawDatum(keyHashOf(player)!, player, batcher) },
      ...(rest > 0n ? [{ address: player, lovelace: rest }] : []),
    ],
    fee: 0n,
  });
}

/**
 * The server's own transaction with the player's signature from `signed` added, or null when that
 * is not the same transaction or was not signed with the key of `keyHash`.
 */
export function withSignature(unsigned: UnsignedTx, signed: string, keyHash: string): string | null {
  const theirs = CardanoWASM.FixedTransaction.from_hex(signed);
  if (theirs.transaction_hash().to_hex() !== unsigned.txId) return null;
  const transaction = CardanoWASM.FixedTransaction.from_hex(unsigned.txCbor);
  const hash = transaction.transaction_hash().to_bytes();
  const witnesses = theirs.witness_set().vkeys();
  for (let i = 0; witnesses && i < witnesses.len(); i++) {
    const witness = witnesses.get(i);
    const key = witness.vkey().public_key();
    if (key.hash().to_hex() !== keyHash || !key.verify(hash, witness.signature())) continue;
    transaction.add_vkey_witness(witness);
    return transaction.to_hex();
  }
  return null;
}
