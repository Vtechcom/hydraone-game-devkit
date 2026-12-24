// The wallet side: what a player's (or studio's) CIP-30 wallet does, with freshly generated keys.
import * as cose from '@emurgo/cardano-message-signing-nodejs'
import { CardanoWASM } from '@hydra-sdk/cardano-wasm'

export interface TestWallet {
  address: string
  paymentKey: CardanoWASM.PrivateKey
}

export function createWallet(network = 0, stakeKey = CardanoWASM.PrivateKey.generate_ed25519()): TestWallet {
  const paymentKey = CardanoWASM.PrivateKey.generate_ed25519()
  const credential = (key: CardanoWASM.PrivateKey) => CardanoWASM.Credential.from_keyhash(key.to_public().hash())
  const address = CardanoWASM.BaseAddress.new(network, credential(paymentKey), credential(stakeKey))
    .to_address()
    .to_bech32()
  return { address, paymentKey }
}

/** Returns the whole transaction with the wallet's witness added, like signTx with mergeWitnesses. */
export function signTx(cbor: string, key: CardanoWASM.PrivateKey): string {
  const transaction = CardanoWASM.FixedTransaction.from_hex(cbor)
  transaction.sign_and_add_vkey_signature(key)
  return transaction.to_hex()
}

/**
 * How extension wallets write signData. "lace": the address is the key id as well, in both halves
 * (cardano-js-sdk, cip30signData.ts). "eternl": no key id, and "hashed": false beside the signature.
 */
export type CoseShape = 'lace' | 'eternl'

/** CIP-30 signData: a COSE_Sign1 over `payloadHex` and the COSE_Key of the signer. */
export function signData(
  wallet: TestWallet,
  payloadHex: string,
  shape?: CoseShape,
): { signature: string; key: string } {
  const addressBytes = CardanoWASM.Address.from_bech32(wallet.address).to_bytes()
  const headers = cose.HeaderMap.new()
  headers.set_algorithm_id(cose.Label.from_algorithm_id(cose.AlgorithmId.EdDSA))
  if (shape === 'lace') headers.set_key_id(addressBytes)
  headers.set_header(cose.Label.new_text('address'), cose.CBORValue.new_bytes(addressBytes))
  const unprotected = cose.HeaderMap.new()
  if (shape === 'eternl') {
    unprotected.set_header(cose.Label.new_text('hashed'), cose.CBORValue.new_special(cose.CBORSpecial.new_bool(false)))
  }
  const builder = cose.COSESign1Builder.new(
    cose.Headers.new(cose.ProtectedHeaderMap.new(headers), unprotected),
    Buffer.from(payloadHex, 'hex'),
    false,
  )
  const signature = wallet.paymentKey.sign(builder.make_data_to_sign().to_bytes())

  const key = cose.COSEKey.new(cose.Label.from_key_type(cose.KeyType.OKP))
  if (shape === 'lace') key.set_key_id(addressBytes)
  key.set_algorithm_id(cose.Label.from_algorithm_id(cose.AlgorithmId.EdDSA))
  const label = (value: number) => cose.Label.new_int(cose.Int.new_i32(value))
  key.set_header(label(-1), cose.CBORValue.new_int(cose.Int.new_i32(6))) // crv: Ed25519
  key.set_header(label(-2), cose.CBORValue.new_bytes(wallet.paymentKey.to_public().as_bytes()))

  return {
    signature: Buffer.from(builder.build(signature.to_bytes()).to_bytes()).toString('hex'),
    key: Buffer.from(key.to_bytes()).toString('hex'),
  }
}
