// The game server on Cloudflare: a Worker that hands the server's paths to one Durable Object,
// which is the server. Workers Static Assets serves the built UI without either of them
// (wrangler.jsonc). The rest is game.ts, which Node.js runs as well (index.ts).
import { DurableObject } from 'cloudflare:workers'

import manifest from '../hydraone.json' with { type: 'json' }
import packageJson from '../package.json' with { type: 'json' }
import { SOCKET_PATH } from '../src/match/protocol.ts'
import { gameOnDemand } from './cloudflare/head.ts'
import { loadWorkerConfig } from './config.ts'
import { openStorage } from './db-cloudflare.ts'
import { dailyLimit, isDailyLimit } from './errors.ts'
import { parseCatalog } from './economy/catalog.ts'
import { createGame } from './game.ts'
import { securityHeaders } from './headers.ts'
import { sameOrigin } from './match/socket.ts'
import { attachMatches } from './match/socket-cloudflare.ts'
import { prizePerDriver } from './prize/rules.ts'
import { parsePrizeWalletKey, prizeWalletOf } from './prize/wallet.ts'

export interface Env {
  GAME: DurableObjectNamespace
}

/** A variable of the Worker that need not be set. */
const textOf = (value: unknown) => (typeof value === 'string' && value.trim()) || undefined

/** What the game starts from. Throws when a setting of the Worker or hydraone.json is wrong. */
function settingsOf(env: Env) {
  const config = loadWorkerConfig(env)
  const catalog = parseCatalog(manifest)
  // A game that sells pays prizes: there is no other switch.
  const prizes =
    config.payments === 'off'
      ? null
      : {
          perDriver: prizePerDriver(manifest, catalog),
          key: parsePrizeWalletKey((env as { PRIZE_WALLET_KEY?: unknown }).PRIZE_WALLET_KEY),
          acceptWallet: textOf((env as { PRIZE_WALLET_ADDRESS?: unknown }).PRIZE_WALLET_ADDRESS),
        }
  return { config, catalog, prizes }
}

const isUpgrade = (request: Request) => request.headers.get('Upgrade')?.toLowerCase() === 'websocket'

/**
 * Whether the page of the game asks for the socket. Behind Cloudflare that is compared with
 * PUBLIC_ORIGIN, not with a header the caller chooses; only NODE_ENV=development may leave it out.
 */
function fromOwnPage(request: Request, publicOrigin: string | undefined): boolean {
  const origin = request.headers.get('Origin')
  return publicOrigin ? origin === publicOrigin : sameOrigin(origin, new URL(request.url).host)
}

/**
 * The one object of the game. It holds the database, the races of versus play, and the connection
 * to the head while that is needed (cloudflare/head.ts).
 */
export class Game extends DurableObject<Env> {
  /** How long the connection to the head is kept after the last request. */
  protected idleMs = 2 * 60_000
  readonly #game: ReturnType<typeof gameOnDemand>
  readonly #matches: ReturnType<typeof attachMatches>
  readonly #hostOrigins: string[]

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Nothing is caught here: an object that could not start is thrown away, and the next request
    // gets a new one. The Worker has already answered for a wrong setting.
    const { config, catalog, prizes } = settingsOf(env)
    const wallet = prizes && prizeWalletOf(prizes.key)
    // The address only, never the key.
    if (wallet) console.log(`Turns are paid to the prize wallet ${wallet.address}.`)
    this.#hostOrigins = config.hostOrigins
    const db = openStorage(ctx.storage)
    this.#game = gameOnDemand(
      ctx,
      () => this.idleMs,
      (onDemand) =>
        createGame({
          config,
          db,
          catalog,
          version: packageJson.version,
          versus: true,
          // Cloudflare names the player's address in a header instead (CLIENT_IP_HEADER).
          remoteAddress: () => undefined,
          onDemand,
          prizes: prizes && { perDriver: prizes.perDriver, acceptWallet: prizes.acceptWallet, wallet: wallet! },
        }),
    )
    const { grants, shop, sessions, stakes } = this.#game.services
    // There is only ever one object of the game, so a race the database still calls running died
    // with an earlier one, stopped, put to sleep or replaced by a deploy. Its turns come back here.
    this.#matches = attachMatches({ db, grants, shop, sessions, catalog, stakes })
  }

  override fetch(request: Request): Response | Promise<Response> {
    // The only upgrade the Worker lets through is the versus socket. A race needs nothing of the
    // head, so the socket goes past what connects to it: its own timers keep the object awake.
    if (isUpgrade(request)) return this.#matches.upgrade()
    return this.#game.serve(request, () =>
      refusal(503, 'HEAD_CONNECTING', 'The game is still connecting to the Hydra head. Try again in a few seconds.', this.#hostOrigins),
    )
  }

  override alarm(): Promise<void> {
    return this.#game.alarm()
  }
}

/** An error of the server in the form the API uses, given before the app is asked. */
const refusal = (status: number, code: string, message: string, hostOrigins: string[]) =>
  Response.json({ error: { code, message } }, { status, headers: securityHeaders(hostOrigins) })

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // Checked before the object is asked: an object made with a wrong setting would be kept alive by
    // the polling of the game, and go on answering after the setting is put right.
    let settings: ReturnType<typeof settingsOf> | undefined
    try {
      settings = settingsOf(env)
    } catch (error) {
      console.error(`Cannot start: ${(error as Error).message}`)
    }
    // An answer of the Worker itself. Nothing may frame it while the setting that says who may is wrong.
    const refuse = (status: number, code: string, message: string) =>
      refusal(status, code, message, settings?.config.hostOrigins ?? ["'none'"])

    // The paths of run_worker_first in wrangler.jsonc. Anything else reaching the Worker is a file
    // that is not there: it must not cost a request of the object.
    const { pathname, search } = new URL(request.url)
    if (!pathname.startsWith('/api/') && pathname !== '/healthz' && !pathname.startsWith('/.well-known/')) {
      return refuse(404, 'NOT_FOUND', 'Not found.')
    }
    if (!settings) return refuse(500, 'NOT_CONFIGURED', 'The game server is not set up. Its log says why.')
    // What can never become the versus socket is answered here, as cheaply as a stray path.
    if (isUpgrade(request) || pathname === SOCKET_PATH) {
      if (!isUpgrade(request) || pathname + search !== SOCKET_PATH) return refuse(404, 'NOT_FOUND', 'Not found.')
      if (!fromOwnPage(request, settings.config.publicOrigin)) {
        return refuse(403, 'FORBIDDEN', 'Only the page of the game may open this socket.')
      }
    }
    try {
      return await env.GAME.get(env.GAME.idFromName('game')).fetch(request)
    } catch (error) {
      // The object could not be asked, or could not start, because the day's allowance is spent.
      // Anything else stays an error of the runtime, as before.
      if (!isDailyLimit(error)) throw error
      console.warn((error as Error).message)
      const { status, code, message } = dailyLimit()
      return refuse(status, code, message)
    }
  },
}
