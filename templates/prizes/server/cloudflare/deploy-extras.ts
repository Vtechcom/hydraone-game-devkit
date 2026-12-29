// What a game that pays prizes adds to "npm run deploy": the key of the prize wallet, the prize of
// hydraone.json checked as the server checks it, and what the studio earns.
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { parseCatalog, type Catalog } from '../economy/catalog.ts'
import { prizePerDriver } from '../prize/rules.ts'

/** A secret of this template that a selling Worker needs, and that "npm run deploy" makes when it has none. */
export interface SellingSecret {
  name: string
  /** The file of .secrets/ with the value for the Worker of this name. */
  file: (worker: string) => string
  make: () => string
  /** What a value of that file has to be, and whether this one is. */
  rule: string
  valid: (value: string) => boolean
}

export const SELLING_SECRETS: SellingSecret[] = [
  {
    // The key of the wallet that pays the prizes. One for each Worker: two must never share a wallet.
    name: 'PRIZE_WALLET_KEY',
    file: (worker) => `${worker}-prize-wallet.key`,
    make: () => randomBytes(32).toString('hex'),
    rule: '64 hex characters (32 bytes)',
    valid: (value) => /^[0-9a-f]{64}$/i.test(value),
  },
]

/** A share in tenths of a percent, written as "10%" or "12.5%". */
const percent = (tenths: bigint) => `${tenths / 10n}${tenths % 10n ? `.${tenths % 10n}` : ''}%`

/** What the studio keeps of the sales, by source. */
function earnings(catalog: Catalog, perDriver: bigint): string {
  const shares = catalog.products
    .filter((product) => product.kind === 'turns')
    .map((pack) => ((pack.priceLovelace - perDriver * BigInt(pack.amount)) * 1000n) / pack.priceLovelace)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  const [least, most] = [percent(shares[0]!), percent(shares.at(-1)!)]
  const sources = [
    ...(catalog.products.some((product) => product.kind === 'coins') ? ['100% of coin packs'] : []),
    '100% of single runs',
    // Packs of different prices a turn leave different shares.
    `${least === most ? least : `${least} to ${most}`} of versus runs`,
  ]
  return sources.join(', ')
}

/**
 * What stops this deployment beside the settings of the server, or else the lines to add to what is
 * shown before the question. `vars` are those of wrangler.jsonc as they are about to be deployed.
 */
export function deployExtras(directory: string, vars: Record<string, unknown>): { problem?: string; summary: string[] } {
  const selling = vars['PAYMENTS'] !== 'off'
  const address = typeof vars['STUDIO_ADDRESS'] === 'string' ? vars['STUDIO_ADDRESS'].trim() : ''
  try {
    const manifest = JSON.parse(readFileSync(join(directory, 'hydraone.json'), 'utf8')) as unknown
    const catalog = parseCatalog(manifest)
    const earned = earnings(catalog, prizePerDriver(manifest, catalog))
    return { summary: [`Studio earns: ${earned}${selling ? ` -> ${address}` : ' (once sales are on)'}`] }
  } catch (error) {
    // Nothing is sold in demo mode, and the server does not look at the prize then.
    return selling ? { problem: (error as Error).message, summary: [] } : { summary: [] }
  }
}
