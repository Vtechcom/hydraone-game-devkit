// The database of the server on Node.js: a better-sqlite3 file in DATA_DIR.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import Database from 'better-sqlite3'

import { SCHEMA, type Db } from './db.ts'

export function openDb(dataDir: string): Database.Database & Db {
  mkdirSync(dataDir, { recursive: true })
  const db = new Database(join(dataDir, 'game.db'))
  db.pragma('journal_mode = WAL')
  // A signed transaction must be on disk before it is sent to the head.
  db.pragma('synchronous = FULL')
  db.exec(SCHEMA)
  return Object.assign(db, {
    // With synchronous = FULL a commit is on disk when it returns.
    flush: () => undefined,
    withBusyTimeout<Result>(ms: number, write: () => Result): Result {
      const before = db.pragma('busy_timeout', { simple: true }) as number
      db.pragma(`busy_timeout = ${ms}`)
      try {
        return write()
      } finally {
        db.pragma(`busy_timeout = ${before}`)
      }
    },
  })
}
