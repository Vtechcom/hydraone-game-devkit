// The template's Worker as the integration tests run it: the same game, with a door into the
// database of its Durable Object, a way to hold its disk back, one to make it fail while it starts,
// one to make it throw what the Free plan throws and one to replace it. Only the tests run this file.
import { Game as ServerGame, type Env } from '../../../templates/payment/server/worker.ts'

export { default } from '../../../templates/payment/server/worker.ts'

declare global {
  interface DurableObjectState {
    /** Throws the object away; the next request is answered by a new one. */
    abort(reason?: string): void
  }
}

/** Objects started so far. */
let starts = 0

export class Game extends ServerGame {
  constructor(ctx: DurableObjectState, env: Env & { TEST_FAIL_STARTS?: string }) {
    if (starts++ < Number(env.TEST_FAIL_STARTS ?? 0)) {
      // Only the server's schema fails: "wrangler dev" runs statements of its own on this database.
      const { sql } = ctx.storage
      const exec = sql.exec.bind(sql)
      sql.exec = (query, ...params) => {
        if (query.includes('CREATE TABLE IF NOT EXISTS players')) throw new Error('test: the database does not answer')
        return exec(query, ...params)
      }
    }
    super(ctx, env)
  }

  override async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url)
    // What Cloudflare throws once a daily allowance is used up. "wrangler dev" enforces none.
    if (pathname === '/api/__test/used-up') {
      throw new Error('Exceeded allowed duration in Durable Objects free tier.')
    }
    // Any other error stays one of the runtime.
    if (pathname === '/api/__test/broken') throw new Error('test: something else')
    if (pathname === '/api/__test/sql') {
      const { query, params } = (await request.json()) as { query: string; params: unknown[] }
      return Response.json(this.ctx.storage.sql.exec(query, ...params).toArray())
    }
    // From now on no write counts as on disk, until the runtime is stopped.
    if (pathname === '/api/__test/hold-disk') {
      this.ctx.storage.sync = () => new Promise<void>(() => {})
      return Response.json({})
    }
    if (pathname === '/api/__test/replace') this.ctx.abort('test: replaced')
    return super.fetch(request)
  }
}
