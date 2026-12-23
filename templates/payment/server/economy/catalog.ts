// The products and shop items declared in hydraone.json, validated at startup.

/** Smallest price the ledger can always pay out as its own output (about 0.85 ADA is the hard floor). */
export const MIN_PRICE_LOVELACE = 1_000_000n

/** Equipping this id goes back to the built-in look, so no shop item can use it. */
export const DEFAULT_SKIN_ID = 'default'

/** Coins the winner of a versus race gets on top, when hydraone.json does not say. */
const DEFAULT_PVP_WINNER_COINS = 10

/** Free runs of a player and day with PAYMENTS=off, when hydraone.json does not say. */
const DEFAULT_DEMO_TURNS_PER_DAY = 10

const PRODUCT_KINDS = ['turns', 'coins'] as const
const ITEM_KINDS = ['upgrade', 'skin'] as const

export type ProductKind = (typeof PRODUCT_KINDS)[number]

export interface Product {
  id: string
  kind: ProductKind
  amount: number
  priceLovelace: bigint
}

export interface ShopItem {
  id: string
  kind: (typeof ITEM_KINDS)[number]
  priceCoins: number
}

export interface Catalog {
  slug: string
  products: Product[]
  shop: ShopItem[]
  maxCoinsPerRun: number
  pvpWinnerCoins: number
  demoTurnsPerDay: number
}

type Json = Record<string, unknown>

/** `manifest` is the content of hydraone.json. */
export function parseCatalog(manifest: unknown): Catalog {
  const file = manifest as {
    slug?: unknown
    payment?: { products?: unknown }
    economy?: { maxCoinsPerRun?: unknown; pvpWinnerCoins?: unknown; demoTurnsPerDay?: unknown; shop?: unknown }
  }
  if (typeof file.slug !== 'string' || !file.slug) fail('"slug" is required')

  const products = list(file.payment?.products, 'payment.products').map((entry, i): Product => {
    const at = `payment.products[${i}]`
    const price = entry['priceLovelace']
    if (typeof price !== 'string' || !/^\d+$/.test(price) || BigInt(price) < MIN_PRICE_LOVELACE) {
      fail(`"${at}.priceLovelace" must be a string of at least ${MIN_PRICE_LOVELACE}`)
    }
    return {
      id: id(entry, at),
      kind: oneOf(entry['kind'], PRODUCT_KINDS, `${at}.kind`),
      amount: positive(entry['amount'], `${at}.amount`),
      priceLovelace: BigInt(price),
    }
  })
  if (products.length === 0) fail('"payment.products" must not be empty')

  const shop = list(file.economy?.shop, 'economy.shop').map((entry, i): ShopItem => {
    const at = `economy.shop[${i}]`
    return {
      id: id(entry, at),
      kind: oneOf(entry['kind'], ITEM_KINDS, `${at}.kind`),
      priceCoins: positive(entry['priceCoins'], `${at}.priceCoins`),
    }
  })

  for (const [entries, name] of [
    [products, 'payment.products'],
    [shop, 'economy.shop'],
  ] as const) {
    if (new Set(entries.map((entry) => entry.id)).size !== entries.length) fail(`ids in "${name}" must be unique`)
  }

  if (shop.some((item) => item.id === DEFAULT_SKIN_ID)) fail(`"${DEFAULT_SKIN_ID}" cannot be a shop item id`)

  return {
    slug: file.slug,
    products,
    shop,
    maxCoinsPerRun: positive(file.economy?.maxCoinsPerRun, 'economy.maxCoinsPerRun'),
    pvpWinnerCoins: count(file.economy?.pvpWinnerCoins ?? DEFAULT_PVP_WINNER_COINS, 'economy.pvpWinnerCoins'),
    demoTurnsPerDay: positive(file.economy?.demoTurnsPerDay ?? DEFAULT_DEMO_TURNS_PER_DAY, 'economy.demoTurnsPerDay'),
  }
}

function fail(problem: string): never {
  throw new Error(`hydraone.json: ${problem}.`)
}

function list(value: unknown, name: string): Json[] {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== 'object' || entry === null)) {
    fail(`"${name}" must be an array of objects`)
  }
  return value as Json[]
}

function id(entry: Json, at: string): string {
  const value = entry['id']
  if (typeof value !== 'string' || !value) fail(`"${at}.id" is required`)
  return value
}

function count(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) fail(`"${name}" must be 0 or more`)
  return value
}

function positive(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) fail(`"${name}" must be a positive integer`)
  return value
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], name: string): T {
  if (!allowed.includes(value as T)) fail(`"${name}" must be one of: ${allowed.join(', ')}`)
  return value as T
}
