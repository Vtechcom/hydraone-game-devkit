// The database of the server on Cloudflare: the SQLite storage of its Durable Object.
import { SCHEMA, type Db, type Statement } from './db.ts'

export function openStorage(storage: DurableObjectStorage): Db {
  const { sql } = storage
  sql.exec(SCHEMA)
  return {
    prepare<Params extends unknown[], Row>(query: string): Statement<Params, Row> {
      const rows = (params: Params) => sql.exec(query, ...params).toArray() as Row[]
      return {
        get: (...params) => rows(params)[0],
        all: (...params) => rows(params),
        run(...params) {
          rows(params)
          // Not rowsWritten of the cursor, which counts the rows written to indexes as well.
          return { changes: sql.exec('SELECT changes() AS changes').one()['changes'] as number }
        },
      }
    },
    transaction:
      (work) =>
      (...args) =>
        storage.transactionSync(() => work(...args)),
    // A write is not on disk when the statement returns, and nothing promises that it is before
    // a message leaves on a WebSocket.
    flush: () => storage.sync(),
    // Only this object writes to its database.
    withBusyTimeout: (_ms, write) => write(),
  }
}
