// The game server on Cloudflare: a Worker that hands every request to one Durable Object, which is
// the server. Workers Static Assets serves the built UI without either of them (wrangler.jsonc).
// The rest is game.ts, which Node.js runs as well (index.ts).
import { DurableObject } from 'cloudflare:workers'

import manifest from '../hydraone.json' with { type: 'json' }
import packageJson from '../package.json' with { type: 'json' }
import { loadWorkerConfig } from './config.ts'
import { openStorage } from './db-cloudflare.ts'
import { parseCatalog } from './economy/catalog.ts'
import { createGame } from './game.ts'

export interface Env {
  GAME: DurableObjectNamespace
}

/** The one object of the game. It holds the database and the connection to the head. */
export class Game extends DurableObject<Env> {
  /** Unset when the settings cannot be used. */
  #app: ReturnType<typeof createGame>['app'] | undefined

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    try {
      const game = createGame({
        config: loadWorkerConfig(env),
        db: openStorage(ctx.storage),
        catalog: parseCatalog(manifest),
        version: packageJson.version,
        // Rooms and their WebSocket exist on Node.js only, so far.
        versus: false,
        // Cloudflare names the player's address in a header instead (CLIENT_IP_HEADER).
        remoteAddress: () => undefined,
      })
      game.start()
      this.#app = game.app
    } catch (error) {
      console.error(`Cannot start: ${(error as Error).message}`)
    }
  }

  override fetch(request: Request): Response | Promise<Response> {
    if (this.#app) return this.#app.fetch(request)
    const error = { code: 'NOT_CONFIGURED', message: 'The game server is not set up. Its log says why.' }
    return Response.json({ error }, { status: 500 })
  }
}

export default {
  fetch: (request: Request, env: Env) => env.GAME.get(env.GAME.idFromName('game')).fetch(request),
}
