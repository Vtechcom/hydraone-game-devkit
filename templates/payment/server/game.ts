// The services of a game, built the same way on Node.js (index.ts) and on Cloudflare (worker.ts).
import type { Context } from 'hono'

import { createApp } from './app.ts'
import { createSessions } from './auth/session.ts'
import type { Config } from './config.ts'
import type { Db } from './db.ts'
import type { Catalog } from './economy/catalog.ts'
import { createGrants } from './economy/grants.ts'
import { createRuns } from './economy/runs.ts'
import { createShop } from './economy/shop.ts'
import { HydraNode } from './payments/node.ts'
import { NO_PAYMENTS } from './payments/off.ts'
import { createOrders } from './payments/orders.ts'

export interface GameOptions {
  config: Config
  db: Db
  /** What hydraone.json declares. */
  catalog: Catalog
  /** The version of the game, from package.json. */
  version: string
  /** False where the runtime has no versus play. */
  versus: boolean
  /** The address of the connection a request came on, where the runtime knows it. */
  remoteAddress: (c: Context) => string | undefined
}

export function createGame({ config, db, catalog, version, versus, remoteAddress }: GameOptions) {
  // Runs are free only while nothing is sold.
  const grants = createGrants(db, config.payments === 'off' ? catalog.demoTurnsPerDay : 0)
  const payments = () => {
    if (config.payments === 'off') return NO_PAYMENTS
    const node = new HydraNode(config.nodeUrl, config.nodeToken)
    return { node, orders: createOrders(db, node, grants, config.studioAddress, catalog.products) }
  }
  const { node, orders } = payments()
  const sessions = createSessions(db, config.sessionSecret, catalog.slug)
  const shop = createShop(db, grants, catalog.shop)
  const runs = createRuns(db, grants, catalog.maxCoinsPerRun)
  const app = createApp({
    config,
    version,
    catalog,
    node,
    grants,
    runs,
    shop,
    sessions,
    orders,
    versus,
    remoteAddress,
  })

  return {
    app,
    grants,
    shop,
    sessions,
    /** Connects to the head and keeps checking the orders that are not decided. Not with PAYMENTS=off. */
    start(): void {
      orders.start()
      node.start()
    },
    async stop(): Promise<void> {
      await orders.stop()
      await node.stop()
    },
  }
}
