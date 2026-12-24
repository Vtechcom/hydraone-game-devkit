// CIP-8 / CIP-30 signData verification.
import * as cose from '@emurgo/cardano-message-signing-nodejs'
import { CardanoWASM } from '@hydra-sdk/cardano-wasm'

import type { PlayerAddress } from '../address.ts'
import { isSafeCbor } from '../cbor.ts'

/** A COSE_Sign1 over the sign-in message is about 300 bytes, a COSE_Key about 50. */
const MAX_SIGNED_BYTES = 1024

const ALG_EDDSA = -8
const KEY_TYPE_OKP = 1
const CURVE_ED25519 = 6

export interface SignedData {
  /** COSE_Sign1 as hex. */
  signature: string
  /** COSE_Key as hex. */
  key: string
}

/**
 * "ok" only if `signed` is a signature over exactly `message`, made for `address`, by the key that
 * controls the payment part of `address`. "other-key" when the message is signed well by another key,
 * such as the stake key of the wallet. Hashed payloads are not accepted.
 */
export function checkSignedMessage(
  address: PlayerAddress,
  message: string,
  signed: SignedData,
): 'ok' | 'other-key' | 'invalid' {
  if (!isSafeCbor(signed.signature, MAX_SIGNED_BYTES) || !isSafeCbor(signed.key, MAX_SIGNED_BYTES)) return 'invalid'
  try {
    const sign1 = cose.COSESign1.from_bytes(Buffer.from(signed.signature, 'hex'))
    const key = cose.COSEKey.from_bytes(Buffer.from(signed.key, 'hex'))
    const headers = sign1.headers()
    const protectedHeaders = headers.protected().deserialized_headers()

    if (protectedHeaders.algorithm_id()?.as_int()?.as_i32() !== ALG_EDDSA) return 'invalid'
    if (headers.unprotected().header(cose.Label.new_text('hashed'))?.as_special()?.as_bool() === true) return 'invalid'

    const payload = sign1.payload()
    if (!payload || !Buffer.from(payload).equals(Buffer.from(message, 'utf8'))) return 'invalid'

    const publicKeyBytes = readEd25519Key(key)
    if (!publicKeyBytes) return 'invalid'
    const publicKey = CardanoWASM.PublicKey.from_bytes(publicKeyBytes)
    const signature = CardanoWASM.Ed25519Signature.from_bytes(sign1.signature())
    if (!publicKey.verify(sign1.signed_data().to_bytes(), signature)) return 'invalid'
    // Said before the address is compared: a wallet that signs with its stake key may name that too.
    if (publicKey.hash().to_hex() !== address.paymentKeyHash) return 'other-key'

    const signedAddress = protectedHeaders.header(cose.Label.new_text('address'))?.as_bytes()
    return signedAddress && Buffer.from(signedAddress).equals(Buffer.from(address.bytes)) ? 'ok' : 'invalid'
  } catch {
    // Malformed CBOR, keys or signatures.
    return 'invalid'
  }
}

function readEd25519Key(key: cose.COSEKey): Uint8Array | null {
  const parameter = (label: number) => key.header(cose.Label.new_int(cose.Int.new_i32(label)))
  if (key.key_type().as_int()?.as_i32() !== KEY_TYPE_OKP) return null
  if (parameter(-1)?.as_int()?.as_i32() !== CURVE_ED25519) return null
  const x = parameter(-2)?.as_bytes()
  return x?.length === 32 ? x : null
}
