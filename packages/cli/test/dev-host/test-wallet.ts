import MS from '@emurgo/cardano-message-signing-nodejs';
import { CardanoWASM } from '@hydra-sdk/cardano-wasm';
import type { DevWallet } from '../../src/hydra/types.js';

export interface TestWallet extends DevWallet {
  readonly publicKey: InstanceType<typeof CardanoWASM.PublicKey>;
  /** Number of signatures made, to show a refused request never reached the key. */
  signCount: number;
}

/** A small signer for tests, with a fresh throwaway key unless one is given. */
export function createTestWallet(
  key: InstanceType<typeof CardanoWASM.PrivateKey> = CardanoWASM.PrivateKey.generate_ed25519(),
): TestWallet {
  const publicKey = key.to_public();
  const address = CardanoWASM.EnterpriseAddress.new(
    0,
    CardanoWASM.Credential.from_keyhash(publicKey.hash()),
  ).to_address();

  const wallet: TestWallet = {
    address: address.to_bech32(),
    publicKey,
    signCount: 0,
    signTx(txCborHex) {
      wallet.signCount++;
      const hash = CardanoWASM.FixedTransaction.from_hex(txCborHex).transaction_hash();
      const witnesses = CardanoWASM.Vkeywitnesses.new();
      witnesses.add(CardanoWASM.make_vkey_witness(hash, key));
      const set = CardanoWASM.TransactionWitnessSet.new();
      set.set_vkeys(witnesses);
      return Promise.resolve(set.to_hex());
    },
    signData(payloadHex) {
      wallet.signCount++;
      const protectedHeaders = MS.HeaderMap.new();
      protectedHeaders.set_algorithm_id(MS.Label.from_algorithm_id(MS.AlgorithmId.EdDSA));
      protectedHeaders.set_header(
        MS.Label.new_text('address'),
        MS.CBORValue.new_bytes(address.to_bytes()),
      );
      const builder = MS.COSESign1Builder.new(
        MS.Headers.new(MS.ProtectedHeaderMap.new(protectedHeaders), MS.HeaderMap.new()),
        Buffer.from(payloadHex, 'hex'),
        false,
      );
      const signature = builder.build(key.sign(builder.make_data_to_sign().to_bytes()).to_bytes());

      const coseKey = MS.COSEKey.new(MS.Label.from_key_type(MS.KeyType.OKP));
      coseKey.set_algorithm_id(MS.Label.from_algorithm_id(MS.AlgorithmId.EdDSA));
      coseKey.set_header(
        MS.Label.new_int(MS.Int.new_i32(-1)), // crv
        MS.CBORValue.new_int(MS.Int.new_i32(6)), // Ed25519
      );
      coseKey.set_header(
        MS.Label.new_int(MS.Int.new_i32(-2)), // x
        MS.CBORValue.new_bytes(publicKey.as_bytes()),
      );
      return Promise.resolve({
        signature: Buffer.from(signature.to_bytes()).toString('hex'),
        key: Buffer.from(coseKey.to_bytes()).toString('hex'),
      });
    },
  };
  return wallet;
}

/** An unsigned transaction with the given outputs. Its input does not have to exist. */
export function buildTx(
  outputs: { address: string; lovelace: string }[],
  input = { txHash: '11'.repeat(32), index: 0 },
): string {
  const inputs = CardanoWASM.TransactionInputs.new();
  inputs.add(
    CardanoWASM.TransactionInput.new(
      CardanoWASM.TransactionHash.from_hex(input.txHash),
      input.index,
    ),
  );
  const list = CardanoWASM.TransactionOutputs.new();
  for (const { address, lovelace } of outputs) {
    list.add(
      CardanoWASM.TransactionOutput.new(
        CardanoWASM.Address.from_bech32(address),
        CardanoWASM.Value.new(CardanoWASM.BigNum.from_str(lovelace)),
      ),
    );
  }
  const body = CardanoWASM.TransactionBody.new_tx_body(
    inputs,
    list,
    CardanoWASM.BigNum.from_str('0'),
  );
  return CardanoWASM.Transaction.new(body, CardanoWASM.TransactionWitnessSet.new()).to_hex();
}
