import { CardanoWASM } from '@hydra-sdk/cardano-wasm'

export interface PlayerAddress {
  /** Canonical bech32 form, used as the player's identity. */
  bech32: string
  bytes: Uint8Array
  /** Hash of the payment key that signs for this address. */
  paymentKeyHash: string
}

/**
 * A testnet base or enterprise address is 63 or 108 characters. Nothing much longer may reach the
 * library: an old-style address is CBOR inside, which it reads recursively.
 */
const TESTNET_ADDRESS = /^addr_test1[02-9ac-hj-np-z]{50,100}$/

/** Returns the parsed address when it is a testnet address, otherwise null. */
function parseTestnetAddress(value: string): CardanoWASM.Address | null {
  if (!TESTNET_ADDRESS.test(value)) return null
  try {
    const address = CardanoWASM.Address.from_bech32(value)
    return address.network_id() === 0 ? address : null
  } catch {
    return null
  }
}

/** The base or enterprise form of an address, the two kinds that can be paid to. */
function paymentPart(address: CardanoWASM.Address) {
  return CardanoWASM.BaseAddress.from_address(address) ?? CardanoWASM.EnterpriseAddress.from_address(address)
}

/**
 * A testnet base or enterprise address, as canonical bech32, or null. A stake address also has
 * network id 0, but the ledger refuses an output to it.
 */
export function parsePaymentAddress(value: string): string | null {
  const address = parseTestnetAddress(value)
  return address && paymentPart(address) ? address.to_bech32() : null
}

/** A player address must be a testnet base or enterprise address with a key (not script) payment credential. */
export function parsePlayerAddress(value: string): PlayerAddress | null {
  const address = parseTestnetAddress(value)
  if (!address) return null

  const paymentKeyHash = paymentPart(address)?.payment_cred().to_keyhash()?.to_hex()
  if (!paymentKeyHash) return null

  return { bech32: address.to_bech32(), bytes: address.to_bytes(), paymentKeyHash }
}
