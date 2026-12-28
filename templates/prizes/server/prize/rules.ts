// The prize of hydraone.json, refused where the sales could not cover it. No database and no
// package: "npm run deploy" checks it as well.
import { MIN_DRIVERS } from '../../src/match/prize.ts'
import { MIN_PRICE_LOVELACE, type Catalog } from '../economy/catalog.ts'

/** economy.prizePerDriverLovelace: what the winner of a race gets for each driver who paid. */
export function prizePerDriver(manifest: unknown, catalog: Catalog): bigint {
  const value = (manifest as { economy?: { prizePerDriverLovelace?: unknown } }).economy?.prizePerDriverLovelace
  const name = '"economy.prizePerDriverLovelace"'
  if (typeof value !== 'string' || !/^\d+$/.test(value)) fail(`${name} must be a string of digits`)
  const prize = BigInt(value)
  // The smallest prize is that of a race of two, and it has to be an output the head can pay.
  if (prize * BigInt(MIN_DRIVERS) < MIN_PRICE_LOVELACE) {
    fail(`${name} times ${MIN_DRIVERS} drivers must be at least ${MIN_PRICE_LOVELACE}`)
  }
  const packs = catalog.products.filter((product) => product.kind === 'turns')
  if (packs.length === 0) fail(`${name} needs a pack of turns in "payment.products" to be paid from`)
  for (const pack of packs) {
    // One turn costs price / amount: compared by multiplying, so that nothing is rounded.
    if (prize * BigInt(pack.amount) > pack.priceLovelace) {
      fail(`${name} is more than one turn of the product "${pack.id}" costs, so prizes would not be covered`)
    }
  }
  return prize
}

function fail(problem: string): never {
  throw new Error(`hydraone.json: ${problem}.`)
}
