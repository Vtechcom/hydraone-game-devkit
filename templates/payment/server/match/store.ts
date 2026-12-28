// What a versus race changes in the database. Turns are taken when the race starts, and the
// race is closed exactly once: either it pays the rewards, or it gives the turns back.
import { randomUUID } from 'node:crypto'

import { CARS, type Standing } from '../../src/game/versus.ts'
import type { Result } from '../../src/match/protocol.ts'
import type { Db } from '../db.ts'
import type { Grants } from '../economy/grants.ts'
import { callsign, cleanName, isReserved, nameKey } from './names.ts'

export const START_RATING = 1000
export const WINNER_RATING = 25

/**
 * How long a write of a race waits for a locked database. better-sqlite3 blocks the whole process
 * while it waits, payments and /healthz included, so a race gives up sooner than the default 5 s.
 */
const BUSY_MS = 500

export interface Entrant {
  address: string
  slot: number
  /** The name the race is run under, when it differs from the player's own. */
  name?: string
}

export type Outcome = { type: 'result'; result: Result } | { type: 'aborted' }

/** What the races of a game pay beside coins and rating. This template pays nothing else. */
export interface Stakes {
  /** A race starts only with this many drivers who pay a turn. */
  minDrivers: number
  /** Called inside the database transaction that closes a finished race. */
  record(
    matchId: string,
    drivers: { player: string; slot: number; left_at: number | null }[],
    standings: Standing[],
  ): void
  prizeOf(matchId: string, player: string): Result['prize']
  /** A race was just closed, finished or not. Called with no await after it; must not throw. */
  closed(): void
  /** Who to tell when a prize reaches a player's balance. */
  onPaid(listener: (player: string, matchId: string) => void): void
}

interface Row {
  player: string
  slot: number
  left_at: number | null
  coins_awarded: number
  rating_change: number
}

export function createMatchStore(
  db: Db,
  grants: Grants,
  rewards: { maxCoinsPerRun: number; winnerCoins: number },
  stakes?: Stakes,
) {
  const insertMatch = db.prepare<[string, number, number]>(
    "INSERT INTO matches (id, status, seed, created_at) VALUES (?, 'running', ?, ?)",
  )
  const insertDriver = db.prepare<[string, string, number]>(
    'INSERT INTO match_players (match_id, player, slot) VALUES (?, ?, ?)',
  )
  const leaveOnce = db.prepare<[number, string, string]>(
    'UPDATE match_players SET left_at = ? WHERE match_id = ? AND player = ? AND left_at IS NULL',
  )
  // Changing the status is what makes a race close only once: only one call gets changes === 1.
  const close = db.prepare<['finished' | 'aborted', string | null, number, string]>(
    "UPDATE matches SET status = ?, standings = ?, closed_at = ? WHERE id = ? AND status = 'running'",
  )
  const drivers = db.prepare<[string], Row>(
    'SELECT player, slot, left_at, coins_awarded, rating_change FROM match_players WHERE match_id = ?',
  )
  const reward = db.prepare<[number, number, string, string]>(
    'UPDATE match_players SET coins_awarded = ?, rating_change = ? WHERE match_id = ? AND player = ?',
  )
  const running = db.prepare<[], { id: string }>("SELECT id FROM matches WHERE status = 'running'")
  const find = db.prepare<[string], { status: string; standings: string | null }>(
    'SELECT status, standings FROM matches WHERE id = ?',
  )
  const ratingRow = db.prepare<[string], { rating: number }>('SELECT rating FROM ratings WHERE player = ?')
  const addRating = db.prepare<[string, number, number]>(
    `INSERT INTO ratings (player, rating) VALUES (?, ?)
     ON CONFLICT (player) DO UPDATE SET rating = rating + ?`,
  )

  const nameRow = db.prepare<[string], { name: string }>('SELECT name FROM nicknames WHERE player = ?')
  const nameOwner = db.prepare<[string], { player: string }>('SELECT player FROM nicknames WHERE name_key = ?')
  const insertRaceName = db.prepare<[string, number, string]>(
    'INSERT INTO match_names (match_id, slot, name) VALUES (?, ?, ?)',
  )
  const raceNames = db.prepare<[string], { slot: number; name: string }>(
    'SELECT slot, name FROM match_names WHERE match_id = ?',
  )
  const writeName = db.prepare<[string, string, string]>(
    `INSERT INTO nicknames (player, name, name_key) VALUES (?, ?, ?)
     ON CONFLICT (player) DO UPDATE SET name = excluded.name, name_key = excluded.name_key`,
  )

  const rating = (player: string) => ratingRow.get(player)?.rating ?? START_RATING
  const nameOf = (player: string) => nameRow.get(player)?.name ?? callsign(player)

  const setName = db.transaction((player: string, input: string): 'ok' | 'BAD_NAME' | 'NAME_TAKEN' => {
    const name = cleanName(input)
    if (name === null) return 'BAD_NAME'
    const key = nameKey(name)
    // Keeping one's own callsign is fine; taking anybody else's is not.
    const reserved = isReserved(key) && key !== nameKey(callsign(player))
    const owner = nameOwner.get(key)?.player
    if (reserved || (owner !== undefined && owner !== player)) return 'NAME_TAKEN'
    writeName.run(player, name, key)
    return 'ok'
  })

  let busyMs = BUSY_MS

  /** Runs `write` with a short wait for locks. Nothing else runs meanwhile: it is synchronous. */
  const briefly = <T>(write: () => T): T => db.withBusyTimeout(busyMs, write)

  function resultFor(matchId: string, row: Row, standings: Standing[]): Result {
    // The names of the race, not the ones the drivers have now.
    const used = raceNames.all(matchId)
    const names = Array.from({ length: CARS }, (_, slot) => used.find((driver) => driver.slot === slot)?.name ?? null)
    const prize = stakes?.prizeOf(matchId, row.player)
    return {
      ...(prize ? { prize } : {}),
      matchId,
      you: row.slot,
      standings,
      names,
      coinsAwarded: row.coins_awarded,
      coins: grants.coinsOf(row.player),
      rating: rating(row.player),
      ratingChange: row.rating_change,
    }
  }

  /** Takes one turn from every entrant who has one. Null when none of them has. */
  const start = db.transaction((seed: number, entrants: Entrant[]) => {
    const matchId = randomUUID()
    const charged = entrants.filter((entrant) => grants.spendTurn(entrant.address, matchId))
    if (charged.length === 0) return null
    insertMatch.run(matchId, seed, Date.now())
    for (const { address, slot, name } of charged) {
      insertDriver.run(matchId, address, slot)
      insertRaceName.run(matchId, slot, name ?? nameOf(address))
    }
    return { matchId, charged }
  })

  /** Pays the rewards and returns what to tell each driver. Null when the race was closed before. */
  const finish = db.transaction((matchId: string, standings: Standing[]) => {
    if (close.run('finished', JSON.stringify(standings), Date.now(), matchId).changes !== 1) return null
    const rows = drivers.all(matchId)
    stakes?.record(matchId, rows, standings)
    // Alone against bots there is no rating to win.
    const rated = rows.length >= 2
    const results = new Map<string, Result>()
    for (const row of rows) {
      if (row.left_at !== null) continue
      const standing = standings.find((candidate) => candidate.slot === row.slot)!
      const won = standing.place === 1
      const coins = Math.min(standing.coins, rewards.maxCoinsPerRun) + (won ? rewards.winnerCoins : 0)
      const change = won && rated ? WINNER_RATING : 0
      if (coins > 0) grants.addCoins(row.player, coins)
      if (change !== 0) addRating.run(row.player, START_RATING + change, change)
      reward.run(coins, change, matchId, row.player)
      results.set(row.player, resultFor(matchId, { ...row, coins_awarded: coins, rating_change: change }, standings))
    }
    return results
  })

  /** For a race the server could not finish: gives the turn back to everyone who did not leave. */
  const abort = db.transaction((matchId: string) => {
    if (close.run('aborted', null, Date.now(), matchId).changes !== 1) return false
    for (const row of drivers.all(matchId)) {
      if (row.left_at === null) grants.returnTurn(row.player, matchId)
    }
    return true
  })

  return {
    rating,
    nameOf,
    setName: (player: string, name: string) => briefly(() => setName(player, name)),
    /** Whether a write of a race waits for a locked database at all. */
    waitForLocks(wait: boolean): void {
      busyMs = wait ? BUSY_MS : 0
    },
    start: (seed: number, entrants: Entrant[]) => briefly(() => start(seed, entrants)),
    finish: (matchId: string, standings: Standing[]) =>
      briefly(() => {
        const results = finish(matchId, standings)
        stakes?.closed()
        return results
      }),
    abort: (matchId: string) =>
      briefly(() => {
        const aborted = abort(matchId)
        stakes?.closed()
        return aborted
      }),
    leave: (matchId: string, player: string) =>
      briefly(() => void leaveOnce.run(Date.now(), matchId, player)),
    /** Run at startup: a race that is still "running" belonged to a server that stopped. */
    recover(): number {
      return running.all().filter(({ id }) => abort(id)).length
    },
    /** How a race ended, for a driver who was not connected then. */
    outcome(matchId: string, player: string): Outcome | null {
      const match = find.get(matchId)
      const row = drivers.all(matchId).find((candidate) => candidate.player === player)
      if (!match || !row || row.left_at !== null) return null
      if (match.status === 'aborted') return { type: 'aborted' }
      if (match.status !== 'finished') return null
      return { type: 'result', result: resultFor(matchId, row, JSON.parse(match.standings!) as Standing[]) }
    },
  }
}

export type MatchStore = ReturnType<typeof createMatchStore>
