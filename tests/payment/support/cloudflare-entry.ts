// The template's Worker as the payment tests run it: the same game, with a door into the database
// of its Durable Object and a way to hold its disk back. Only the tests run this file.
import { Game as ServerGame } from '../../../templates/payment/server/worker.ts'

export { default } from '../../../templates/payment/server/worker.ts'

export class Game extends ServerGame {
  override async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url)
    if (pathname === '/__test/sql') {
      const { query, params } = (await request.json()) as { query: string; params: unknown[] }
      return Response.json(this.ctx.storage.sql.exec(query, ...params).toArray())
    }
    // From now on no write counts as on disk, until the runtime is stopped.
    if (pathname === '/__test/hold-disk') {
      this.ctx.storage.sync = () => new Promise<void>(() => {})
      return Response.json({})
    }
    return super.fetch(request)
  }
}
