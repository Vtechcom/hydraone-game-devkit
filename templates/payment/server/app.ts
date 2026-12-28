import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'

import type { Sessions } from './auth/session.ts'
import type { Config } from './config.ts'
import type { Catalog } from './economy/catalog.ts'
import type { Grants } from './economy/grants.ts'
import { catalogView, economyRoutes } from './economy/routes.ts'
import type { Runs } from './economy/runs.ts'
import type { Shop } from './economy/shop.ts'
import { ApiError, dailyLimit, isDailyLimit } from './errors.ts'
import { securityHeaders } from './headers.ts'
import type { AppEnv } from './http.ts'
import { createLimiter, type Limiter } from './limit.ts'
import type { HydraNode } from './payments/node.ts'
import type { Order, Orders } from './payments/orders.ts'
import { totalOf } from './payments/coins.ts'

export interface Services {
  config: Config
  version: string
  catalog: Catalog
  node: Pick<HydraNode, 'connected' | 'ready' | 'headStatus' | 'headOffline' | 'headId' | 'coinsOf'>
  grants: Grants
  runs: Runs
  shop: Shop
  sessions: Sessions
  orders: Pick<Orders, 'create' | 'submit' | 'get' | 'openOrder'>
  /** False where the runtime has no versus play: the catalog tells the UI. */
  versus: boolean
  /** More for the catalog, where a game has more to tell. */
  catalogExtra?: object
  /** The address of the connection a request came on, where the runtime knows it. */
  remoteAddress: (c: Context) => string | undefined
  /** Where the head is connected to on demand: true while that is still going on. */
  headConnecting?: () => boolean
  /** Likewise: true while there is no connection because nothing needs one. */
  headSleeping?: () => boolean
  /** Orders that may have been paid and cannot be decided, with sales on or off. */
  unresolved: () => number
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

/**
 * One player: the UI polls every 20 seconds, every 5 while an order is waiting, and every second
 * while a payment is confirming.
 */
const PLAYER_LIMIT = { burst: 60, perSecond: 5 }
/**
 * One address signing in. Generous, because behind a reverse proxy every player has the address of
 * the proxy, unless CLIENT_IP_HEADER names the header the proxy puts theirs in.
 */
const SIGN_IN_LIMIT = { burst: 200, perSecond: 20 }

function limit(c: { header(name: string, value: string): void }, limiter: Limiter, key: string): void {
  const wait = limiter.take(key)
  if (wait === 0) return
  c.header('Retry-After', String(wait))
  throw new ApiError(429, 'RATE_LIMITED', 'Too many requests. Wait a moment and try again.')
}

export function createApp(services: Services) {
  const { config, version, catalog, node, grants, runs, shop, sessions, orders, versus, remoteAddress } = services
  const { headConnecting, headSleeping, unresolved } = services
  const app = new Hono<AppEnv>()
  const headers = Object.entries(securityHeaders(config.hostOrigins, config.batcherUrl))
  /** The head of the game, told only where the page needs it: to check what it signs for the batcher. */
  const headOfGame = () => (config.batcherUrl ? { headId: node.headId } : {})

  // A forwarding header is read only when the configuration names one: anybody can write a header
  // that no proxy replaces.
  const clientAddress = (c: { env: unknown; req: { header(name: string): string | undefined } }) =>
    (config.clientIpHeader && c.req.header(config.clientIpHeader)) || remoteAddress(c as Context) || 'unknown'
  /** The web address in the sign-in message. Production always has PUBLIC_ORIGIN. */
  const webAddress = (c: { req: { header(name: string): string | undefined } }) =>
    config.publicOrigin ? new URL(config.publicOrigin).host : c.req.header('Host')

  app.use(async (c, next) => {
    await next()
    for (const [name, value] of headers) c.header(name, value)
  })
  const players = createLimiter(PLAYER_LIMIT.burst, PLAYER_LIMIT.perSecond)
  const signIns = createLimiter(SIGN_IN_LIMIT.burst, SIGN_IN_LIMIT.perSecond)
  app.use('/api/auth/*', async (c, next) => {
    limit(c, signIns, clientAddress(c))
    await next()
  })

  app.use(
    '/api/*',
    bodyLimit({
      maxSize: 64 * 1024,
      onError: () => {
        throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'The request is too large.')
      },
    }),
  )

  app.onError((error, c) => {
    if (error instanceof ApiError) {
      return c.json({ error: { code: error.code, message: error.message } }, error.status)
    }
    console.error(error)
    if (isDailyLimit(error)) {
      const { code, message, status } = dailyLimit()
      return c.json({ error: { code, message } }, status)
    }
    return c.json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Try again.' } }, 500)
  })

  app.get('/healthz', (c) =>
    c.json({
      version,
      payments: config.payments,
      node: {
        connected: node.connected,
        ...(headConnecting?.() ? { connecting: true } : {}),
        ...(headSleeping?.() ? { sleeping: true } : {}),
      },
      head: {
        status: node.headStatus,
        offline: node.headOffline,
        // For "npm run deploy" and "hydraone doctor", which compare it with the batcher's.
        ...(config.batcherUrl ? { id: node.headId } : {}),
      },
      // For the owner of the game: orders that may have been paid and have to be looked into by hand.
      orders: { unresolved: unresolved() },
    }),
  )

  app.get('/.well-known/hydraone-verify.txt', (c) =>
    config.verifyToken ? c.text(config.verifyToken) : c.notFound(),
  )

  app.post('/api/auth/challenge', async (c) => {
    const { address } = await body(c, 'address')
    return c.json(sessions.challenge(address, webAddress(c)))
  })

  app.post('/api/auth/verify', async (c) => {
    const { address, nonce, signature, key } = await body(c, 'address', 'nonce', 'signature', 'key')
    return c.json(await sessions.verify(address, nonce, { signature, key }, webAddress(c)))
  })

  app.get('/api/catalog', (c) =>
    c.json({
      ...catalogView(catalog, config.hostOrigins),
      versus,
      payments: config.payments,
      ...services.catalogExtra,
      // "game" is the slug of hydraone.json: the deposit service may serve a list of games.
      ...(config.batcherUrl ? { batcherUrl: config.batcherUrl, game: catalog.slug } : {}),
    }),
  )

  for (const path of ['/api/me', '/api/coins', '/api/orders/*', '/api/runs/*', '/api/shop/*']) {
    app.use(path, async (c, next) => {
      const player = await sessions.authenticate(c.req.header('Authorization'))
      limit(c, players, player)
      c.set('player', player)
      await next()
    })
  }

  app.get('/api/me', async (c) => {
    const player = c.get('player')
    // Polled by every open game, so a read of the head is shared for a moment.
    const coins = node.ready ? await node.coinsOf(player, { shared: true }).catch(() => null) : null
    const open = orders.openOrder(player)
    return c.json({
      address: player,
      balanceLovelace: coins ? String(totalOf(coins)) : null,
      // A balance that is still loading is not an unavailable one.
      ...(!coins && headConnecting?.() ? { headConnecting: true } : {}),
      turns: grants.turnsOf(player),
      freeTurns: grants.freeTurnsOf(player),
      coins: grants.coinsOf(player),
      items: shop.itemsOf(player),
      equippedSkin: shop.equippedSkinOf(player),
      openOrder: open ? orderStatus(open) : null,
      openRun: runs.openRunOf(player),
      // The state of the head, so that the UI does not ask /healthz beside every poll.
      nodeConnected: node.connected,
      headStatus: node.headStatus,
      headOffline: node.headOffline,
      ...headOfGame(),
    })
  })

  // What a withdrawal may spend. The page compares the batcher's transaction with it before signing.
  if (config.batcherUrl) {
    app.get('/api/coins', async (c) => {
      const { headId } = node
      if (!headId) {
        throw new ApiError(503, 'NODE_UNAVAILABLE', 'The game cannot reach the Hydra head right now. Try again shortly.')
      }
      const coins = node.ready ? await node.coinsOf(c.get('player')).catch(() => null) : null
      return c.json({
        headId,
        coins: coins && coins.map((coin) => ({ ref: `${coin.txHash}#${coin.index}`, lovelace: String(coin.lovelace) })),
      })
    })
  }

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

  return app
}
