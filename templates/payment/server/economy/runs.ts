// PVE runs: one turn each, and at most one coin reward, capped by the server. A run that was
// started and not finished is resumed rather than paid for again.
import { randomUUID } from 'node:crypto'

import type { Db } from '../db.ts'
import { ApiError } from '../errors.ts'
import type { Grants } from './grants.ts'

export function createRuns(db: Db, grants: Grants, maxCoinsPerRun: number) {
  const insert = db.prepare<[string, string, number]>('INSERT INTO runs (id, player, created_at) VALUES (?, ?, ?)')
  const owned = db.prepare<[string, string], { finished_at: number | null }>(
    'SELECT finished_at FROM runs WHERE id = ? AND player = ?',
  )
  const finishOnce = db.prepare<[number, number, string, string]>(
    'UPDATE runs SET score = ?, finished_at = ? WHERE id = ? AND player = ? AND finished_at IS NULL',
  )

  const unfinished = db.prepare<[string], { id: string }>(
    'SELECT id FROM runs WHERE player = ? AND finished_at IS NULL ORDER BY created_at DESC, rowid DESC LIMIT 1',
  )
  const openRunOf = (player: string) => {
    const run = unfinished.get(player)
    return run ? { runId: run.id } : null
  }

  // Looking for an open run and taking a turn are one transaction: two requests cannot take two.
  const start = db.transaction((player: string) => {
    const open = openRunOf(player)
    if (open) return { ...open, resumed: true, turns: grants.turnsOf(player) }
    if (!grants.spendTurn(player)) throw new ApiError(409, 'NO_TURNS', 'You have no turns left.')
    const runId = randomUUID()
    insert.run(runId, player, Date.now())
    return { runId, resumed: false, turns: grants.turnsOf(player) }
  })

  // The reward is paid only by the call that marks the run as finished.
  const finish = db.transaction((player: string, runId: string, score: number, coins: number) => {
    if (finishOnce.run(score, Date.now(), runId, player).changes !== 1) {
      if (owned.get(runId, player)) throw new ApiError(409, 'RUN_ALREADY_FINISHED', 'This run is already finished.')
      throw new ApiError(404, 'RUN_NOT_FOUND', 'Run not found.')
    }
    const coinsAwarded = Math.min(coins, maxCoinsPerRun)
    if (coinsAwarded > 0) grants.addCoins(player, coinsAwarded)
    return { runId, score, coinsAwarded, coins: grants.coinsOf(player) }
  })

  return { start, finish, openRunOf }
}

export type Runs = ReturnType<typeof createRuns>
