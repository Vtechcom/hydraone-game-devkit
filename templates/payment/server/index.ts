import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { serve } from '@hono/node-server'

import { createApp } from './app.ts'
import { createSessions } from './auth/session.ts'
import { loadConfig } from './config.ts'
import { openDb } from './db-node.ts'
import { loadCatalog } from './economy/catalog.ts'
import { createGrants } from './economy/grants.ts'
import { createRuns } from './economy/runs.ts'
import { createShop } from './economy/shop.ts'
import { attachMatches, type Matches } from './match/index.ts'
import { HydraNode } from './payments/node.ts'
import { createOrders } from './payments/orders.ts'

// The server runs from the game's root directory.
const root = process.cwd()

function setup() {
  const config = loadConfig(process.env)
  const catalog = loadCatalog(resolve(root, 'hydraone.json'))
  const { version } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as { version: string }
  return { config, catalog, version }
}

let settings: ReturnType<typeof setup>
try {
  settings = setup()
} catch (error) {
  console.error(`Cannot start: ${(error as Error).message}`)
  process.exit(1)
}
const { config, catalog, version } = settings

const db = openDb(config.dataDir)
const node = new HydraNode(config.nodeUrl, config.nodeToken)
const grants = createGrants(db)
const orders = createOrders(db, node, grants, config.studioAddress, catalog.products)
const sessions = createSessions(db, config.sessionSecret, catalog.slug)
const shop = createShop(db, grants, catalog.shop)
const app = createApp({
  config,
  version,
  catalog,
  node,
  grants,
  runs: createRuns(db, grants, catalog.maxCoinsPerRun),
  shop,
  sessions,
  orders,
  webRoot: resolve(root, 'dist/web'),
})

orders.start()
node.start()

let matches: Matches | undefined
const address = { port: config.port, ...(config.host ? { hostname: config.host } : {}) }
const server = serve({ fetch: app.fetch, ...address }, ({ port }) => {
  // Only once the port is ours: this gives back the turns of races a dead server left behind,
  // which must not happen while another instance is still running them.
  matches = attachMatches(server, { db, grants, shop, sessions, catalog })
  console.log(`Game server listening on port ${port}.`)
})

async function shutdown() {
  matches?.close()
  server.close()
  await orders.stop()
  await node.stop()
  db.close()
  process.exit(0)
}
process.once('SIGINT', () => void shutdown())
process.once('SIGTERM', () => void shutdown())
