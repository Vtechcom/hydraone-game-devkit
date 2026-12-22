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
 * True only if `signed` is a signature over exactly `message`, made for `address`, by the key
 * that controls the payment part of `address`. Hashed payloads are not accepted.
 */
export function verifySignedMessage(address: PlayerAddress, message: string, signed: SignedData): boolean {
  if (!isSafeCbor(signed.signature, MAX_SIGNED_BYTES) || !isSafeCbor(signed.key, MAX_SIGNED_BYTES)) return false
  try {
    const sign1 = cose.COSESign1.from_bytes(Buffer.from(signed.signature, 'hex'))
    const key = cose.COSEKey.from_bytes(Buffer.from(signed.key, 'hex'))
    const headers = sign1.headers()
    const protectedHeaders = headers.protected().deserialized_headers()

    if (protectedHeaders.algorithm_id()?.as_int()?.as_i32() !== ALG_EDDSA) return false
    if (headers.unprotected().header(cose.Label.new_text('hashed'))?.as_special()?.as_bool() === true) return false

    const payload = sign1.payload()
    if (!payload || !Buffer.from(payload).equals(Buffer.from(message, 'utf8'))) return false

    const signedAddress = protectedHeaders.header(cose.Label.new_text('address'))?.as_bytes()
    if (!signedAddress || !Buffer.from(signedAddress).equals(Buffer.from(address.bytes))) return false

    const publicKeyBytes = readEd25519Key(key)
    if (!publicKeyBytes) return false
    const publicKey = CardanoWASM.PublicKey.from_bytes(publicKeyBytes)
    if (publicKey.hash().to_hex() !== address.paymentKeyHash) return false

    return publicKey.verify(
      sign1.signed_data().to_bytes(),
      CardanoWASM.Ed25519Signature.from_bytes(sign1.signature()),
    )
  } catch {
    // Malformed CBOR, keys or signatures.
    return false
  }
}

function readEd25519Key(key: cose.COSEKey): Uint8Array | null {
  const parameter = (label: number) => key.header(cose.Label.new_int(cose.Int.new_i32(label)))
  if (key.key_type().as_int()?.as_i32() !== KEY_TYPE_OKP) return null
  if (parameter(-1)?.as_int()?.as_i32() !== CURVE_ED25519) return null
  const x = parameter(-2)?.as_bytes()
  return x?.length === 32 ? x : null
}
