// The database side of a race, with standings chosen by the test: who wins a real race is not
// up to the test, so the winner's rewards and the refunds are pinned down here.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { openDb } from '../../templates/payment/server/db-node.ts'
import { createGrants, type Grants } from '../../templates/payment/server/economy/grants.ts'
import { createMatchStore, type MatchStore } from '../../templates/payment/server/match/store.ts'
import type { Standing } from '../../templates/payment/src/game/versus.ts'

let dir: string
let db: ReturnType<typeof openDb>
let grants: Grants
let store: MatchStore

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'match-store-'))
  db = openDb(dir)
  grants = createGrants(db)
  store = createMatchStore(db, grants, { maxCoinsPerRun: 20, winnerCoins: 10 })
  for (const player of ['ann', 'bob']) grants.apply(player, 'turns', 1)
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

const car = (slot: number, place: number | null, coins = 0): Standing => ({
  slot,
  bot: slot > 1,
  place,
  finishTick: place === null ? null : 5000 + place,
  coins,
})
const both = [
  { address: 'ann', slot: 0 },
  { address: 'bob', slot: 1 },
]
const state = (player: string) => [grants.turnsOf(player), grants.coinsOf(player), store.rating(player)]

describe('match store', () => {
  it('pays a race once, with the bonus for the winner and capped track coins', () => {
    const { matchId } = store.start(1, both)!
    const standings = [car(0, 1, 33), car(1, 2, 3), car(2, 3), car(3, 4)]
    expect(store.finish(matchId, standings)!.get('ann')).toMatchObject({ coinsAwarded: 30, ratingChange: 25 })
    expect(store.finish(matchId, standings)).toBeNull()
    expect(store.abort(matchId)).toBe(false)
    expect(state('ann')).toEqual([0, 30, 1025])
    expect(state('bob')).toEqual([0, 3, 1000])
  })

  it('rewards every tied winner, and nobody when a bot wins', () => {
    const first = store.start(1, both)!.matchId
    store.finish(first, [car(0, 1), car(1, 1), car(2, 3), car(3, 4)])
    expect([state('ann'), state('bob')]).toEqual([
      [0, 10, 1025],
      [0, 10, 1025],
    ])
    for (const player of ['ann', 'bob']) grants.apply(player, 'turns', 1)
    store.finish(store.start(2, both)!.matchId, [car(2, 1), car(0, 2, 4), car(1, 3), car(3, 4)])
    expect([state('ann'), state('bob')]).toEqual([
      [0, 14, 1025],
      [0, 10, 1025],
    ])
  })

  it('leaves the rating alone when one person raced the bots', () => {
    const { matchId } = store.start(1, both.slice(0, 1))!
    store.finish(matchId, [car(0, 1, 2), car(2, 2), car(3, 3), car(1, 4)])
    expect(state('ann')).toEqual([0, 12, 1000])
  })

  it('pays nothing to a driver who gave up, whatever the standings say about their car', () => {
    const { matchId } = store.start(1, both)!
    store.leave(matchId, 'bob')
    const results = store.finish(matchId, [car(1, 1, 9), car(0, 2, 4), car(2, 3), car(3, 4)])!
    expect([...results.keys()]).toEqual(['ann'])
    expect(state('bob')).toEqual([0, 0, 1000])
    expect(state('ann')).toEqual([0, 4, 1000])
  })

  it('gives turns back once, and not to a driver who gave up', () => {
    const { matchId, charged } = store.start(1, [...both, { address: 'eve', slot: 2 }])!
    expect(charged).toHaveLength(2)
    store.leave(matchId, 'bob')
    expect(store.recover()).toBe(1)
    expect(store.recover()).toBe(0)
    expect(store.abort(matchId)).toBe(false)
    expect([grants.turnsOf('ann'), grants.turnsOf('bob'), grants.turnsOf('eve')]).toEqual([1, 0, 0])
  })
})
