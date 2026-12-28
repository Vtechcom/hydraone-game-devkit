// What a game that pays prizes adds to "npm run deploy": the key of the prize wallet, the prize of
// hydraone.json checked as the server checks it, and what the studio earns.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { parseCatalog, type Catalog } from '../economy/catalog.ts'
import { prizePerDriver } from '../prize/rules.ts'

/** A secret the Worker needs once it sells, and what to tell the maker who has not stored it. */
export interface SellingSecret {
  name: string
  howTo: (wrangler: string) => string
}

// Makes the key and a copy of it in the home folder, once, and hands it to wrangler on its standard
// input, so that it is never on the screen. Without "!" and "$", which shells read in double quotes.
const MAKE_KEY =
  `node -e "const fs = require('node:fs'), ` +
  `file = require('node:os').homedir() + '/' + require('node:path').basename(process.cwd()) + '-prize-wallet.key'; ` +
  `fs.existsSync(file) || fs.writeFileSync(file, require('node:crypto').randomBytes(32).toString('hex'), ` +
  `{ mode: 0o600, flag: 'wx' }); process.stdout.write(fs.readFileSync(file, 'utf8'))"`

export const SELLING_SECRETS: SellingSecret[] = [
  {
    name: 'PRIZE_WALLET_KEY',
    howTo: (wrangler) =>
      'PRIZE_WALLET_KEY is a secret: the key of the wallet that pays the prizes. In the folder of the game, this\n' +
      'makes one and stores it without showing it:\n' +
      `  ${MAKE_KEY} | npx ${wrangler} secret put PRIZE_WALLET_KEY\n` +
      'It keeps a copy in your home folder, in a file ending in "-prize-wallet.key". Keep that file to yourself:\n' +
      'without it, what the wallet holds is lost together with the Worker.',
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
