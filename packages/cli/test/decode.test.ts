import { CardanoWASM } from '@hydra-sdk/cardano-wasm';
import { describe, expect, it } from 'vitest';

import { decodeUtxo, decodeValue, describeTx } from '../src/dev-host/decode.js';
import { generateSigningKey, walletFromEnvelope } from '../src/hydra/keys.js';

const { address } = walletFromEnvelope(generateSigningKey());
const addressBytes = Buffer.from(CardanoWASM.Address.from_bech32(address).to_bytes()).toString('hex');

/** A CBOR byte string. */
const bytes = (hex: string) => `5a${(hex.length / 2).toString(16).padStart(8, '0')}${hex}`;
/** The same byte string in chunks of 100 bytes, which the libraries read joined into one. */
const chunked = (hex: string) => `5f${hex.match(/.{1,200}/g)!.map(bytes).join('')}ff`;
/** `depth` arrays inside each other: enough of them overflow the stack of the WASM libraries. */
const nested = (depth: number) => `${'81'.repeat(depth)}00`;

const body = 'a300800180021800';
/** A transaction with one output that carries an inline datum, wrapped in a byte string. */
const withDatum = (datum: string, wrap = bytes) =>
  `84a300800181a300${bytes(addressBytes)}010002${`8201d818${wrap(datum)}`}0200a0f5f6`;

describe('CBOR from the game', () => {
  it('is refused when it nests too deeply, and later requests still work', () => {
    const deep = nested(20_000);
    const transactions = [
      `84${body}a0f5a100${deep}`, // metadata
      `84${body}a10481${deep}f5f6`, // Plutus data of the witnesses
      `84${body}a0f5a100${'9f'.repeat(20_000)}${'ff'.repeat(20_000)}`, // indefinite lengths
      withDatum(deep),
      withDatum(deep, chunked), // no single chunk is deep
    ];
    for (const tx of transactions) expect(() => describeTx(tx, address)).toThrow('nests too deeply');
    expect(() => decodeValue(deep)).toThrow('nests too deeply');
    expect(() => decodeUtxo(deep)).toThrow('nests too deeply');
    expect(() => describeTx(`84${body}a0f5a10081`, address)).toThrow('not valid CBOR');

    expect(describeTx(withDatum(nested(50)), address).outputs).toHaveLength(1);
    expect(describeTx(withDatum(nested(150), chunked), address).outputs).toHaveLength(1);
  });
});
