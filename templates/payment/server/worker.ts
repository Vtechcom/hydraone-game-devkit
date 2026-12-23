// The game server on Cloudflare: a Worker that hands the server's paths to one Durable Object,
// which is the server. Workers Static Assets serves the built UI without either of them
// (wrangler.jsonc). The rest is game.ts, which Node.js runs as well (index.ts).
import { DurableObject } from 'cloudflare:workers'

import manifest from '../hydraone.json' with { type: 'json' }
import packageJson from '../package.json' with { type: 'json' }
import { loadWorkerConfig } from './config.ts'
import { openStorage } from './db-cloudflare.ts'
import { dailyLimit, isDailyLimit } from './errors.ts'
import { parseCatalog } from './economy/catalog.ts'
import { createGame } from './game.ts'
import { securityHeaders } from './headers.ts'

export interface Env {
  GAME: DurableObjectNamespace
}

/** What the game starts from. Throws when a setting of the Worker or hydraone.json is wrong. */
const settingsOf = (env: Env) => ({ config: loadWorkerConfig(env), catalog: parseCatalog(manifest) })

/** The one object of the game. It holds the database and the connection to the head. */
export class Game extends DurableObject<Env> {
  readonly #app: ReturnType<typeof createGame>['app']

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Nothing is caught here: an object that could not start is thrown away, and the next request
    // gets a new one. The Worker has already answered for a wrong setting.
    const { config, catalog } = settingsOf(env)
    const game = createGame({
      config,
      db: openStorage(ctx.storage),
      catalog,
      version: packageJson.version,
      // Rooms and their WebSocket exist on Node.js only, so far.
      versus: false,
      // Cloudflare names the player's address in a header instead (CLIENT_IP_HEADER).
      remoteAddress: () => undefined,
    })
    game.start()
    this.#app = game.app
  }

  override fetch(request: Request): Response | Promise<Response> {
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
    const { pathname } = new URL(request.url)
    if (!pathname.startsWith('/api/') && pathname !== '/healthz' && !pathname.startsWith('/.well-known/')) {
      return refuse(404, 'NOT_FOUND', 'Not found.')
    }
    if (!settings) return refuse(500, 'NOT_CONFIGURED', 'The game server is not set up. Its log says why.')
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
