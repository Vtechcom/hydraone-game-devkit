import { Hono } from 'hono'

import { ApiError } from '../errors.ts'
import type { AppEnv } from '../http.ts'
import type { Catalog } from './catalog.ts'
import type { Runs } from './runs.ts'
import type { Shop } from './shop.ts'

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

export function catalogView({ products, shop, maxCoinsPerRun, pvpWinnerCoins }: Catalog, hostOrigins: string[]) {
  return {
    products: products.map((product) => ({ ...product, priceLovelace: String(product.priceLovelace) })),
    shop,
    maxCoinsPerRun,
    pvpWinnerCoins,
    // Already public in the frame-ancestors header; the frontend needs them for the SDK.
    hostOrigins,
  }
}

/** Runs and shop. Mounted under /api, behind sign-in. */
export function economyRoutes(runs: Runs, shop: Shop) {
  const app = new Hono<AppEnv>()

  app.post('/runs', (c) => c.json(runs.start(c.get('player'))))

  app.post('/runs/:id/finish', async (c) => {
    const json = (await c.req.json().catch(() => null)) as { score?: unknown; coins?: unknown } | null
    if (!isCount(json?.score) || !isCount(json.coins)) {
      throw new ApiError(400, 'INVALID_REQUEST', 'Expected a JSON body with non-negative integers "score" and "coins".')
    }
    return c.json(runs.finish(c.get('player'), c.req.param('id'), json.score, json.coins))
  })

  app.post('/shop/:itemId/purchase', (c) => c.json(shop.purchase(c.get('player'), c.req.param('itemId'))))

  app.post('/shop/:itemId/equip', (c) => c.json(shop.equip(c.get('player'), c.req.param('itemId'))))

  return app
}
