// The game server on Cloudflare: a Worker that hands the server's paths to one Durable Object,
// which is the server. Workers Static Assets serves the built UI without either of them
// (wrangler.jsonc). The rest is game.ts, which Node.js runs as well (index.ts).
import { DurableObject } from 'cloudflare:workers'

import manifest from '../hydraone.json' with { type: 'json' }
import packageJson from '../package.json' with { type: 'json' }
import { SOCKET_PATH } from '../src/match/protocol.ts'
import { loadWorkerConfig } from './config.ts'
import { openStorage } from './db-cloudflare.ts'
import { dailyLimit, isDailyLimit } from './errors.ts'
import { parseCatalog } from './economy/catalog.ts'
import { createGame } from './game.ts'
import { securityHeaders } from './headers.ts'
import { sameOrigin } from './match/socket.ts'
import { attachMatches } from './match/socket-cloudflare.ts'

export interface Env {
  GAME: DurableObjectNamespace
}

/** What the game starts from. Throws when a setting of the Worker or hydraone.json is wrong. */
const settingsOf = (env: Env) => ({ config: loadWorkerConfig(env), catalog: parseCatalog(manifest) })

const isUpgrade = (request: Request) => request.headers.get('Upgrade')?.toLowerCase() === 'websocket'

/**
 * Whether the page of the game asks for the socket. Behind Cloudflare that is compared with
 * PUBLIC_ORIGIN, not with a header the caller chooses; only NODE_ENV=development may leave it out.
 */
function fromOwnPage(request: Request, publicOrigin: string | undefined): boolean {
  const origin = request.headers.get('Origin')
  return publicOrigin ? origin === publicOrigin : sameOrigin(origin, new URL(request.url).host)
}

/** The one object of the game. It holds the database and the connection to the head. */
export class Game extends DurableObject<Env> {
  readonly #app: ReturnType<typeof createGame>['app']
  readonly #matches: ReturnType<typeof attachMatches>

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Nothing is caught here: an object that could not start is thrown away, and the next request
    // gets a new one. The Worker has already answered for a wrong setting.
    const { config, catalog } = settingsOf(env)
    const db = openStorage(ctx.storage)
    const game = createGame({
      config,
      db,
      catalog,
      version: packageJson.version,
      versus: true,
      // Cloudflare names the player's address in a header instead (CLIENT_IP_HEADER).
      remoteAddress: () => undefined,
    })
    game.start()
    this.#app = game.app
    // There is only ever one object of the game, so a race the database still calls running died
    // with an earlier one, stopped or replaced by a deploy. Its turns come back here.
    this.#matches = attachMatches({ db, grants: game.grants, shop: game.shop, sessions: game.sessions, catalog })
  }

  override fetch(request: Request): Response | Promise<Response> {
    // The only upgrade the Worker lets through is the versus socket.
    if (isUpgrade(request)) return this.#matches.upgrade()
    return this.#app.fetch(request)
  }
}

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
      Response.json(
        { error: { code, message } },
        { status, headers: securityHeaders(settings?.config.hostOrigins ?? ["'none'"]) },
      )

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
