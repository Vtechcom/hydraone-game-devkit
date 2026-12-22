import { existsSync } from 'node:fs'

import { serveStatic } from '@hono/node-server/serve-static'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'

import type { Sessions } from './auth/session.ts'
import type { Config } from './config.ts'
import type { Catalog } from './economy/catalog.ts'
import type { Grants } from './economy/grants.ts'
import { catalogView, economyRoutes } from './economy/routes.ts'
import type { Runs } from './economy/runs.ts'
import type { Shop } from './economy/shop.ts'
import { ApiError } from './errors.ts'
import type { AppEnv } from './http.ts'
import type { HydraNode } from './payments/node.ts'
import type { Order, Orders } from './payments/orders.ts'
import { totalOf } from './payments/coins.ts'

export interface Services {
  config: Config
  version: string
  catalog: Catalog
  node: HydraNode
  grants: Grants
  runs: Runs
  shop: Shop
  sessions: Sessions
  orders: Orders
  /** Directory of the built frontend, served when it exists. */
  webRoot: string
}

const orderStatus = (order: Order) => ({
  orderId: order.id,
  status: order.status,
  txId: order.tx_id,
  productId: order.product_id,
  kind: order.kind,
  amount: order.amount,
  priceLovelace: order.price_lovelace,
  expiresAt: new Date(order.expires_at).toISOString(),
})

async function body<T extends string>(c: Context, ...fields: T[]): Promise<Record<T, string>> {
  const json = (await c.req.json().catch(() => null)) as Record<string, unknown> | null
  if (!json || fields.some((field) => typeof json[field] !== 'string')) {
    throw new ApiError(400, 'INVALID_REQUEST', `Expected a JSON body with: ${fields.join(', ')}.`)
  }
  return json as Record<T, string>
}

export function createApp(services: Services) {
  const { config, version, catalog, node, grants, runs, shop, sessions, orders, webRoot } = services
  const app = new Hono<AppEnv>()
  const frameAncestors = `frame-ancestors ${config.hostOrigins.join(' ')}`

  app.use(async (c, next) => {
    await next()
    c.header('Content-Security-Policy', frameAncestors)
    c.header('X-Content-Type-Options', 'nosniff')
  })
  app.use('/api/*', bodyLimit({ maxSize: 64 * 1024 }))

  app.onError((error, c) => {
    if (error instanceof ApiError) {
      return c.json({ error: { code: error.code, message: error.message } }, error.status)
    }
    console.error(error)
    return c.json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Try again.' } }, 500)
  })

  app.get('/healthz', (c) =>
    c.json({
      version,
      node: { connected: node.connected },
      head: { status: node.headStatus, offline: node.headOffline },
    }),
  )

  app.get('/.well-known/hydraone-verify.txt', (c) =>
    config.verifyToken ? c.text(config.verifyToken) : c.notFound(),
  )

  app.post('/api/auth/challenge', async (c) => {
    const { address } = await body(c, 'address')
    return c.json(sessions.challenge(address))
  })

  app.post('/api/auth/verify', async (c) => {
    const { address, nonce, signature, key } = await body(c, 'address', 'nonce', 'signature', 'key')
    return c.json(await sessions.verify(address, nonce, { signature, key }))
  })

  app.get('/api/catalog', (c) => c.json(catalogView(catalog, config.hostOrigins)))

  for (const path of ['/api/me', '/api/orders/*', '/api/runs/*', '/api/shop/*']) {
    app.use(path, async (c, next) => {
      c.set('player', await sessions.authenticate(c.req.header('Authorization')))
      await next()
    })
  }

  app.get('/api/me', async (c) => {
    const player = c.get('player')
    const coins = node.ready ? await node.coinsOf(player).catch(() => null) : null
    const open = orders.openOrder(player)
    return c.json({
      address: player,
      balanceLovelace: coins ? String(totalOf(coins)) : null,
      turns: grants.turnsOf(player),
      coins: grants.coinsOf(player),
      items: shop.itemsOf(player),
      equippedSkin: shop.equippedSkinOf(player),
      openOrder: open ? orderStatus(open) : null,
      headOffline: node.headOffline,
    })
  })

  app.post('/api/orders', async (c) => {
    const { productId } = await body(c, 'productId')
    const order = await orders.create(c.get('player'), productId)
    return c.json({ ...orderStatus(order), txCbor: order.unsigned_cbor })
  })

  app.post('/api/orders/:id/submit', async (c) => {
    const { txCbor } = await body(c, 'txCbor')
    return c.json(orderStatus(await orders.submit(c.get('player'), c.req.param('id'), txCbor)))
  })

  app.get('/api/orders/:id', (c) => c.json(orderStatus(orders.get(c.get('player'), c.req.param('id')))))

  app.route('/api', economyRoutes(runs, shop))

  app.all('/api/*', () => {
    throw new ApiError(404, 'NOT_FOUND', 'Unknown API route.')
  })

  if (existsSync(webRoot)) app.use('*', serveStatic({ root: webRoot }))

  return app
}
