// The prize of hydraone.json, refused where the sales could not cover it. No database and no
// package: "npm run deploy" checks it as well.
import { MIN_DRIVERS } from '../../src/match/prize.ts'
import { formatAda } from '../../src/platform/amounts.ts'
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
  // The head holds no amount under 1 ADA, so a prize may only leave the wallet with nothing or that
  // much. When two drivers have used up a pack each, the wallet keeps what both packs cost over their
  // prizes: enough from each, or nothing from any, or the last prize waits for a sale nobody may make.
  const over = (pack: (typeof packs)[number]) => pack.priceLovelace - prize * BigInt(pack.amount)
  // Named in the message: the one that keeps too little, before one that keeps nothing at all.
  const tooLittle = packs.filter((pack) => 2n * over(pack) < MIN_PRICE_LOVELACE)
  const short = tooLittle.find((pack) => over(pack) > 0n) ?? tooLittle[0]
  const nothingOver = prize >= MIN_PRICE_LOVELACE && packs.every((pack) => over(pack) === 0n)
  if (short && !nothingOver) {
    const half = formatAda(MIN_PRICE_LOVELACE / 2n)
    fail(
      `the last prize of the product "${short.id}" could wait for ever, as the prize wallet has to end with ` +
        `nothing or at least 1 ADA. Sell a bigger pack, or change ${name}: every pack of turns has to cost ` +
        `at least ${half} ADA more than the prizes of its turns, or exactly as much with a prize of at least 1 ADA`,
    )
  }
  return prize
}

function fail(problem: string): never {
  throw new Error(`hydraone.json: ${problem}.`)
}
