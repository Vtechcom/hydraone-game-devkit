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
import { createOrders, type OnDemand } from './payments/orders.ts'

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
  /** Set where the runtime connects to the head only while it is needed. */
  onDemand?: OnDemand
}

export function createGame({ config, db, catalog, version, versus, remoteAddress, onDemand }: GameOptions) {
  const node = new HydraNode(config.nodeUrl, config.nodeToken)
  const grants = createGrants(db)
  const orders = createOrders(db, node, grants, config.studioAddress, catalog.products, onDemand)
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
    // Where the connection is made on demand, the API says when it is not there yet, or not at all.
    ...(onDemand ? { headConnecting: () => node.connecting, headSleeping: () => !node.running } : {}),
  })

  return {
    app,
    node,
    orders,
    grants,
    shop,
    sessions,
    /** Connects to the head and keeps checking the orders that are not decided. */
    start(): void {
      orders.start()
      node.start()
    },
    async stop(): Promise<void> {
      await orders.stop()
      node.stop()
    },
  }
}
