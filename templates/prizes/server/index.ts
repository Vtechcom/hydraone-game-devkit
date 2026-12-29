// The game server on Node.js: the port, the built UI, the signals and the SQLite file. The rest is
// game.ts, which Cloudflare runs as well (worker.ts).
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { serve } from '@hono/node-server'
import { getConnInfo } from '@hono/node-server/conninfo'
import { serveStatic } from '@hono/node-server/serve-static'

import { ConfigError, loadConfig } from './config.ts'
import { openDb } from './db-node.ts'
import { parseCatalog } from './economy/catalog.ts'
import { createGame } from './game.ts'
import { attachMatches, type Matches } from './match/socket-node.ts'
import { prizePerDriver } from './prize/rules.ts'
import { KEY_FILE, loadPrizeWallet } from './prize/wallet-file.ts'

// The server runs from the game's root directory.
const root = process.cwd()
const readJson = (file: string) => JSON.parse(readFileSync(resolve(root, file), 'utf8')) as unknown

function setup() {
  // better-sqlite3 needs Node-API 10 and crashes without any message on older releases.
  if (Number(process.versions.napi) < 10) throw new ConfigError('Node.js 22.14 or newer is required.')
  const config = loadConfig(process.env)
  const port = Number(process.env['PORT']?.trim() || '3000')
  if (!Number.isInteger(port) || port < 0 || port > 65_535) throw new ConfigError('PORT must be a port number.')
  const manifest = readJson('hydraone.json')
  const catalog = parseCatalog(manifest)
  const dataDir = resolve(process.env['DATA_DIR']?.trim() || 'data')
  // A game that sells pays prizes: there is no other switch.
  const prizes =
    config.payments === 'off'
      ? null
      : {
          perDriver: prizePerDriver(manifest, catalog),
          wallet: loadPrizeWallet(dataDir),
          acceptWallet: process.env['PRIZE_WALLET_ADDRESS']?.trim() || undefined,
        }
  const { version } = readJson('package.json') as { version: string }
  return {
    config,
    catalog,
    version,
    port,
    /** The address to listen on (HOST). Unset: every interface, which a container needs. */
    host: process.env['HOST']?.trim() || undefined,
    dataDir,
    prizes,
  }
}

let settings: ReturnType<typeof setup>
try {
  settings = setup()
} catch (error) {
  console.error(`Cannot start: ${(error as Error).message}`)
  process.exit(1)
}
const { config, catalog, version, port, host, dataDir, prizes } = settings
if (prizes) {
  // Its path, never what is in it.
  console.log(`Turns are paid to the prize wallet ${prizes.wallet.address}; its key is in ${resolve(dataDir, KEY_FILE)}.`)
}

const db = openDb(dataDir)
const build = () =>
  createGame({
    config,
    db,
    catalog,
    version,
    versus: true,
    remoteAddress: (c) => getConnInfo(c).remote.address,
    prizes,
  })
let game: ReturnType<typeof createGame>
try {
  game = build()
} catch (error) {
  // Such as a database that belongs to another prize wallet.
  if (!(error instanceof ConfigError)) throw error
  console.error(`Cannot start: ${error.message}`)
  process.exit(1)
}

const webRoot = resolve(root, 'dist/web')
if (existsSync(webRoot)) game.app.use('*', serveStatic({ root: webRoot }))

game.start()

let matches: Matches | undefined
const address = { port, ...(host ? { hostname: host } : {}) }
const server = serve({ fetch: game.app.fetch, ...address }, (listening) => {
  // Only once the port is ours: this gives back the turns of races a dead server left behind,
  // which must not happen while another instance is still running them.
  const { grants, shop, sessions, stakes } = game
  matches = attachMatches(server, { db, grants, shop, sessions, catalog, stakes })
  console.log(`Game server listening on port ${listening.port}.`)
})

async function shutdown() {
  matches?.close()
  server.close()
  await game.stop()
  db.close()
  process.exit(0)
}
process.once('SIGINT', () => void shutdown())
process.once('SIGTERM', () => void shutdown())
