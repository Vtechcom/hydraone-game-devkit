// The template's Worker as the integration tests run it: the same game, with a door into the database
// and the alarm of its Durable Object, ways to hold its disk back, to make it fail and to make it
// throw what the Free plan throws, one to replace it, and a shorter time to keep its connection to
// the head. Only the tests run this file, so that no setting of a game reaches any of this.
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
  /** Another one after the runtime has dropped the object and made it again. */
  readonly #instance = crypto.randomUUID()
  /** Alarm runs this object has finished, whether they failed or not. */
  #alarmRuns = 0

  constructor(ctx: DurableObjectState, env: Env & { TEST_FAIL_STARTS?: string; TEST_IDLE_MS?: string }) {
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
    if (env.TEST_IDLE_MS) this.idleMs = Number(env.TEST_IDLE_MS)
  }

  override async alarm(): Promise<void> {
    try {
      await super.alarm()
    } finally {
      this.#alarmRuns++
    }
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
    if (pathname === '/api/__test/state') {
      const alarm = await this.ctx.storage.getAlarm()
      return Response.json({ instance: this.#instance, alarm, alarmRuns: this.#alarmRuns })
    }
    // From now on every statement with this text fails, as on a database that does not answer.
    if (pathname === '/api/__test/break') {
      const text = new URL(request.url).searchParams.get('sql')!
      const { sql } = this.ctx.storage
      const exec = sql.exec.bind(sql)
      sql.exec = (query, ...params) => {
        if (query.includes(text)) throw new Error('test: the database does not answer')
        return exec(query, ...params)
      }
      return Response.json({})
    }
    if (pathname === '/api/__test/delete-alarm') {
      await this.ctx.storage.deleteAlarm()
      return Response.json({})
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
