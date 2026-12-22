import {
  AlgorithmId,
  BigNum,
  CBORValue,
  COSEKey,
  COSESign1Builder,
  HeaderMap,
  Headers,
  Int,
  KeyType,
  Label,
  ProtectedHeaderMap,
} from '@emurgo/cardano-message-signing-nodejs';
import { CardanoWASM } from '@hydra-sdk/cardano-wasm';

import type { DevWallet } from './types.js';

// CBOR prefix of a 32-byte string, as in the cardano-cli key envelope.
const CBOR_BYTES_32 = '5820';

/** A cardano-cli key envelope holding a plain ed25519 payment signing key. */
export interface SigningKeyEnvelope {
  type: 'PaymentSigningKeyShelley_ed25519';
  description: string;
  cborHex: string;
}

export function generateSigningKey(): SigningKeyEnvelope {
  const key = CardanoWASM.PrivateKey.generate_ed25519();
  return {
    type: 'PaymentSigningKeyShelley_ed25519',
    description: 'Payment Signing Key',
    cborHex: CBOR_BYTES_32 + Buffer.from(key.as_bytes()).toString('hex'),
  };
}

/** Builds a wallet with the testnet enterprise address of the key. */
export function walletFromEnvelope(envelope: unknown): DevWallet {
  const cborHex = (envelope as Partial<SigningKeyEnvelope> | null)?.cborHex;
  // The message must not quote the value: it may be a key.
  if (typeof cborHex !== 'string' || !/^5820[0-9a-f]{64}$/i.test(cborHex)) {
    throw new Error('Not a payment signing key in the cardano-cli format.');
  }
  const key = CardanoWASM.PrivateKey.from_normal_bytes(Buffer.from(cborHex.slice(4), 'hex'));
  const enterprise = CardanoWASM.EnterpriseAddress.new(
    0,
    CardanoWASM.Credential.from_keyhash(key.to_public().hash()),
  ).to_address();
  const address = enterprise.to_bech32();

  return {
    address,
    signTx: (txCborHex) =>
      Promise.resolve().then(() => {
        // FixedTransaction hashes the body bytes as received.
        const hash = CardanoWASM.FixedTransaction.from_hex(txCborHex).transaction_hash();
        const witnesses = CardanoWASM.Vkeywitnesses.new();
        witnesses.add(CardanoWASM.make_vkey_witness(hash, key));
        const witnessSet = CardanoWASM.TransactionWitnessSet.new();
        witnessSet.set_vkeys(witnesses);
        return witnessSet.to_hex();
      }),
    signData: (payloadHex) =>
      Promise.resolve().then(() => signData(key, enterprise.to_bytes(), payloadHex)),
  };
}

/** Adds the signatures of a CIP-30 witness set to a transaction, keeping its body bytes. */
export function addWitnesses(txCborHex: string, witnessSetCborHex: string): string {
  const tx = CardanoWASM.FixedTransaction.from_hex(txCborHex);
  const vkeys = CardanoWASM.TransactionWitnessSet.from_hex(witnessSetCborHex).vkeys();
  for (let i = 0; i < (vkeys?.len() ?? 0); i++) tx.add_vkey_witness(vkeys!.get(i));
  return tx.to_hex();
}

/** CIP-8 signature as returned by CIP-30 `signData`. */
function signData(
  key: CardanoWASM.PrivateKey,
  addressBytes: Uint8Array,
  payloadHex: string,
): { signature: string; key: string } {
  if (!/^(?:[0-9a-f]{2})*$/i.test(payloadHex)) {
    throw new Error('The payload to sign must be a hex string.');
  }
  const eddsa = Label.from_algorithm_id(AlgorithmId.EdDSA);
  // COSE key parameters have negative labels: -1 is the curve, -2 the public key.
  const parameter = (n: string) => Label.new_int(Int.new_negative(BigNum.from_str(n)));
  const ed25519Curve = CBORValue.new_int(Int.new_i32(6));

  const protectedHeaders = HeaderMap.new();
  protectedHeaders.set_algorithm_id(eddsa);
  protectedHeaders.set_header(Label.new_text('address'), CBORValue.new_bytes(addressBytes));
  const builder = COSESign1Builder.new(
    Headers.new(ProtectedHeaderMap.new(protectedHeaders), HeaderMap.new()),
    Buffer.from(payloadHex, 'hex'),
    false,
  );
  const signature = key.sign(builder.make_data_to_sign().to_bytes()).to_bytes();

  const coseKey = COSEKey.new(Label.from_key_type(KeyType.OKP));
  coseKey.set_algorithm_id(eddsa);
  coseKey.set_header(parameter('1'), ed25519Curve);
  coseKey.set_header(parameter('2'), CBORValue.new_bytes(key.to_public().as_bytes()));

  return {
    signature: Buffer.from(builder.build(signature).to_bytes()).toString('hex'),
    key: Buffer.from(coseKey.to_bytes()).toString('hex'),
  };
}
