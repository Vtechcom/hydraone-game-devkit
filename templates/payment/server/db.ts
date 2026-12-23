// The database of the server: the few synchronous calls it makes on SQLite. On Node.js this is
// better-sqlite3 (db-node.ts), on Cloudflare the storage of a Durable Object (db-cloudflare.ts).

export interface Statement<Params extends unknown[], Row> {
  get(...params: Params): Row | undefined
  all(...params: Params): Row[]
  /** `changes` is the number of rows the statement changed. Crediting once depends on it. */
  run(...params: Params): { changes: number }
}

export interface Db {
  prepare<Params extends unknown[] = unknown[], Row = unknown>(sql: string): Statement<Params, Row>
  /** Everything `work` writes is kept, or nothing of it. `work` must be synchronous. */
  transaction<Args extends unknown[], Result>(work: (...args: Args) => Result): (...args: Args) => Result
  /**
   * Returns once everything committed so far survives a crash: nothing when it does already,
   * otherwise a promise to wait for.
   */
  flush(): Promise<void> | undefined
  /** Runs `write`, waiting at most `ms` for a lock held by another process. */
  withBusyTimeout<Result>(ms: number, write: () => Result): Result
}

export const SCHEMA = `
-- Free turns used today, with PAYMENTS=off. Kept apart from the paid turns of players.
CREATE TABLE IF NOT EXISTS free_turns (
  player TEXT PRIMARY KEY,
  day    INTEGER NOT NULL,
  used   INTEGER NOT NULL CHECK (used >= 0)
);

-- The drivers of a race whose turn for it was a free one, so that it is given back as one.
CREATE TABLE IF NOT EXISTS free_match_turns (
  match_id TEXT NOT NULL,
  player   TEXT NOT NULL,
  day      INTEGER NOT NULL,
  PRIMARY KEY (match_id, player)
);

CREATE TABLE IF NOT EXISTS players (
  address       TEXT PRIMARY KEY,
  turns         INTEGER NOT NULL DEFAULT 0 CHECK (turns >= 0),
  coins         INTEGER NOT NULL DEFAULT 0 CHECK (coins >= 0),
  equipped_skin TEXT
);

CREATE TABLE IF NOT EXISTS player_items (
  player TEXT NOT NULL,
  item   TEXT NOT NULL,
  PRIMARY KEY (player, item)
);

CREATE TABLE IF NOT EXISTS orders (
  id             TEXT PRIMARY KEY,
  player         TEXT NOT NULL,
  product_id     TEXT NOT NULL,
  kind           TEXT NOT NULL CHECK (kind IN ('turns', 'coins')),
  amount         INTEGER NOT NULL CHECK (amount > 0),
  price_lovelace TEXT NOT NULL,
  tx_id          TEXT NOT NULL UNIQUE,
  unsigned_cbor  TEXT NOT NULL,
  signed_cbor    TEXT,
  status         TEXT NOT NULL CHECK (status IN ('created', 'submitted', 'confirmed', 'expired', 'rejected')),
  -- Head the order was submitted to.
  head_id        TEXT,
  -- A submitted order that no longer counts as the player's open order.
  released       INTEGER NOT NULL DEFAULT 0,
  created_at     INTEGER NOT NULL,
  expires_at     INTEGER NOT NULL,
  submitted_at   INTEGER,
  confirmed_at   INTEGER
);

-- At most one open order per player, so two orders never compete for the same UTxOs.
CREATE UNIQUE INDEX IF NOT EXISTS one_open_order_per_player
  ON orders (player) WHERE status IN ('created', 'submitted') AND released = 0;

-- For what runs on every poll of the UI, on a timer or after each connection to the node. Without
-- an index such a statement reads the whole table, and Cloudflare counts the rows read.
CREATE INDEX IF NOT EXISTS orders_created ON orders (player) WHERE status = 'created';
CREATE INDEX IF NOT EXISTS orders_submitted ON orders (submitted_at) WHERE status = 'submitted';
CREATE INDEX IF NOT EXISTS orders_unconfirmed ON orders (created_at) WHERE status <> 'confirmed';

CREATE TABLE IF NOT EXISTS runs (
  id          TEXT PRIMARY KEY,
  player      TEXT NOT NULL,
  score       INTEGER,
  created_at  INTEGER NOT NULL,
  finished_at INTEGER
);

-- Asked for by every poll of a signed-in game.
CREATE INDEX IF NOT EXISTS runs_unfinished ON runs (player, created_at) WHERE finished_at IS NULL;

-- A versus race, from the moment the turns are taken. Only a running one can be closed.
CREATE TABLE IF NOT EXISTS matches (
  id         TEXT PRIMARY KEY,
  status     TEXT NOT NULL CHECK (status IN ('running', 'finished', 'aborted')),
  seed       INTEGER NOT NULL,
  standings  TEXT,
  created_at INTEGER NOT NULL,
  closed_at  INTEGER
);

-- For what runs whenever a server starts, which on Cloudflare is after every quiet spell.
CREATE INDEX IF NOT EXISTS matches_running ON matches (created_at) WHERE status = 'running';

-- One row per driver who paid a turn for the race.
CREATE TABLE IF NOT EXISTS match_players (
  match_id      TEXT NOT NULL,
  player        TEXT NOT NULL,
  slot          INTEGER NOT NULL,
  left_at       INTEGER,
  coins_awarded INTEGER NOT NULL DEFAULT 0,
  rating_change INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (match_id, player)
);

CREATE TABLE IF NOT EXISTS ratings (
  player TEXT PRIMARY KEY,
  rating INTEGER NOT NULL
);

-- The name a player chose for versus play. The key keeps two players from passing for one another.
CREATE TABLE IF NOT EXISTS nicknames (
  player   TEXT PRIMARY KEY,
  name     TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE
);

-- The names a race was run under, by slot.
CREATE TABLE IF NOT EXISTS match_names (
  match_id TEXT NOT NULL,
  slot     INTEGER NOT NULL,
  name     TEXT NOT NULL,
  PRIMARY KEY (match_id, slot)
);

-- Challenge nonces that were already used to sign in.
CREATE TABLE IF NOT EXISTS auth_nonces (
  nonce      TEXT PRIMARY KEY,
  address    TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
`
