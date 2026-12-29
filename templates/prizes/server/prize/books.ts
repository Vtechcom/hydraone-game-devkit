// The tables of the prizes, and the books of the prize wallet: the running totals the studio's part is
// worked out from, in one row, so that no look reads the history (a free plan counts the rows read).
// Triggers keep them, in the same transaction as what changes them.
//
// The books are those of one wallet and start at 0 when they are made: turns sold before, whose money
// went to the studio, never count as money in the wallet. Turns still unused are set aside all the same.
import { formatAda } from '../../src/platform/amounts.ts'
import { ConfigError } from '../config.ts'
import type { Db } from '../db.ts'

const TABLES = [
  // The id of a prize is that of its race, so a race cannot owe a second one. A released payout
  // cannot be decided: it is not sent again and holds nothing up, and is paid if the head confirms it.
  `CREATE TABLE IF NOT EXISTS payouts (
    id          TEXT PRIMARY KEY,
    kind        TEXT NOT NULL CHECK (kind IN ('prize', 'studio')),
    recipient   TEXT NOT NULL,
    lovelace    TEXT NOT NULL,
    status      TEXT NOT NULL CHECK (status IN ('pending', 'submitted', 'paid')),
    tx_id       TEXT UNIQUE,
    signed_cbor TEXT,
    head_id     TEXT,
    released    INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL,
    paid_at     INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS payouts_unpaid ON payouts (released, kind, created_at) WHERE status <> 'paid'`,
  `CREATE TABLE IF NOT EXISTS prize_books (
    id          INTEGER PRIMARY KEY CHECK (id = 1),
    wallet      TEXT NOT NULL,
    -- Turn packs sold and confirmed, every payout recorded, and what the studio was paid.
    sold        INTEGER NOT NULL DEFAULT 0,
    recorded    INTEGER NOT NULL DEFAULT 0,
    studio_paid INTEGER NOT NULL DEFAULT 0,
    -- The prize per driver of the last start.
    per_driver  TEXT NOT NULL
  )`,
  `CREATE TRIGGER IF NOT EXISTS books_sold AFTER UPDATE OF status ON orders
   WHEN NEW.status = 'confirmed' AND OLD.status <> 'confirmed' AND NEW.kind = 'turns'
   BEGIN UPDATE prize_books SET sold = sold + CAST(NEW.price_lovelace AS INTEGER); END`,
  `CREATE TRIGGER IF NOT EXISTS books_recorded AFTER INSERT ON payouts
   BEGIN UPDATE prize_books SET recorded = recorded + CAST(NEW.lovelace AS INTEGER); END`,
  `CREATE TRIGGER IF NOT EXISTS books_studio_paid AFTER UPDATE OF status ON payouts
   WHEN NEW.status = 'paid' AND OLD.status <> 'paid' AND NEW.kind = 'studio'
   BEGIN UPDATE prize_books SET studio_paid = studio_paid + CAST(NEW.lovelace AS INTEGER); END`,
  `CREATE INDEX IF NOT EXISTS players_with_turns ON players (turns) WHERE turns > 0`,
]

/** Turns that may still win a prize: those nobody has used, and the drivers of running races. */
const TURNS_OUT = `(SELECT COALESCE(SUM(turns), 0) FROM players WHERE turns > 0)
  + (SELECT COUNT(*) FROM match_players WHERE match_id IN (SELECT id FROM matches WHERE status = 'running'))`

export function createPrizeTables(db: Db): void {
  for (const statement of TABLES) db.prepare(statement).run()
}

/**
 * The payouts a person has to look into, for /healthz: the released ones, and with nothing on sale
 * every unpaid one, as nothing sends them then.
 */
export function unresolvedPayouts(db: Db, selling: boolean): () => number {
  const count = db.prepare<[], { count: number }>(
    `SELECT count(*) AS count FROM payouts WHERE status <> 'paid'${selling ? ' AND released = 1' : ''}`,
  )
  return () => count.get()!.count
}

export interface BooksOptions {
  /** The address of the prize wallet. */
  wallet: string
  /** economy.prizePerDriverLovelace. */
  perDriver: bigint
  /** PRIZE_WALLET_ADDRESS: the maker's word that the key of the recorded wallet is lost for good. */
  acceptWallet?: string | undefined
}

/** Makes the books, or checks that they are those of this wallet. Throws a ConfigError when not. */
export function openBooks(db: Db, { wallet, perDriver, acceptWallet }: BooksOptions) {
  createPrizeTables(db)
  const row = db.prepare<[], { wallet: string; per_driver: string }>('SELECT wallet, per_driver FROM prize_books')
  const insert = db.prepare<[string, string]>('INSERT INTO prize_books (id, wallet, per_driver) VALUES (1, ?, ?)')
  // Of the wallet before: a payment to the studio that was never signed is dropped, and worked out
  // anew. A prize that waits is paid by the new wallet, so it counts in its books.
  const dropShares = db.prepare("DELETE FROM payouts WHERE kind = 'studio' AND status = 'pending'")
  const startAgain = db.prepare<[string]>(
    `UPDATE prize_books SET wallet = ?, sold = 0, studio_paid = 0, recorded =
       (SELECT COALESCE(SUM(CAST(lovelace AS INTEGER)), 0) FROM payouts WHERE status = 'pending')`,
  )
  const remember = db.prepare<[string]>('UPDATE prize_books SET per_driver = ?')
  const turnsOut = db.prepare<[], { turns: number }>(`SELECT ${TURNS_OUT} AS turns`)

  db.transaction(() => {
    const books = row.get()
    if (!books) return void insert.run(wallet, String(perDriver))
    if (books.wallet !== wallet) {
      if (acceptWallet !== wallet) {
        throw new ConfigError(
          `The key is that of the prize wallet ${wallet}, but the database is that of ${books.wallet}. ` +
            'Put the old key back. Only if it is lost for good, set PRIZE_WALLET_ADDRESS to ' +
            `${wallet} to go on with the new wallet: what the old one holds is then left behind.`,
        )
      }
      dropShares.run()
      startAgain.run(wallet)
      console.warn(`The books of the prizes start again, with the wallet ${wallet} in place of ${books.wallet}.`)
    }
    const { turns } = turnsOut.get()!
    if (perDriver > BigInt(books.per_driver) && turns > 0) {
      console.warn(
        `The prize per driver went up from ${formatAda(books.per_driver)} to ${formatAda(perDriver)} test ADA while ` +
          `${turns} turn(s) sold before are unused: their prizes may have to wait for later sales.`,
      )
    }
    remember.run(String(perDriver))
  })()

  // One statement, so that the figures are of the same moment.
  const figures = db.prepare<[], { unspent: string; turns: number }>(
    `SELECT CAST(sold - recorded AS TEXT) AS unspent, ${TURNS_OUT} AS turns FROM prize_books`,
  )
  const studio = db.prepare<[], { total: string }>('SELECT CAST(studio_paid AS TEXT) AS total FROM prize_books')

  return {
    /** The money of turn sales that no payout is recorded against, and the turns still out. */
    read(): { unspent: bigint; turns: bigint } {
      const { unspent, turns } = figures.get()!
      return { unspent: BigInt(unspent), turns: BigInt(turns) }
    },
    /** What the studio has been paid. */
    studioPaid: (): bigint => BigInt(studio.get()!.total),
  }
}
