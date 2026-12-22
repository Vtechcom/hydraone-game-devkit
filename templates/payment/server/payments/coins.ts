// Which UTxOs of a player pay for an order.
import { ApiError } from '../errors.ts'

/** A UTxO that holds only ADA. */
export interface Coin {
  txHash: string
  index: number
  lovelace: bigint
}

/** The ledger rejects outputs below about 0.85 ADA, so what is left must be nothing or at least this. */
export const MIN_REMAINING_LOVELACE = 1_000_000n

/** Keeps the transaction well below the protocol's maximum size. */
const MAX_INPUTS = 100

export const totalOf = (coins: Coin[]): bigint => coins.reduce((sum, coin) => sum + coin.lovelace, 0n)

/** Picks the smallest UTxOs first, so that paying also cleans up the player's small ones. */
export function selectCoins(coins: Coin[], price: bigint): Coin[] {
  const total = totalOf(coins)
  if (total < price) {
    throw new ApiError(409, 'INSUFFICIENT_BALANCE', 'Your balance in the head is too low for this purchase.')
  }
  const remaining = total - price
  if (remaining > 0n && remaining < MIN_REMAINING_LOVELACE) {
    throw new ApiError(
      409,
      'REMAINDER_TOO_SMALL',
      `This purchase would leave ${remaining} lovelace, and the head cannot hold less than ${MIN_REMAINING_LOVELACE}. Add funds first.`,
    )
  }

  const selected: Coin[] = []
  let sum = 0n
  for (const coin of [...coins].sort((a, b) => (a.lovelace < b.lovelace ? -1 : a.lovelace > b.lovelace ? 1 : 0))) {
    selected.push(coin)
    sum += coin.lovelace
    // Too many inputs: give up the smallest one and keep going with larger ones.
    if (selected.length > MAX_INPUTS) sum -= selected.shift()!.lovelace
    const change = sum - price
    if (change === 0n || change >= MIN_REMAINING_LOVELACE) return selected
  }
  // Reachable only if the player has more than MAX_INPUTS UTxOs that together barely cover the price.
  throw new ApiError(409, 'TOO_MANY_UTXOS', 'Your balance is split into too many small pieces to pay in one transaction.')
}
