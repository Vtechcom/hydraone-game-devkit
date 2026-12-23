// The only place that changes a player's turns, and where a paid order is turned into turns or
// coins. The payment code calls apply() once per order, when the transaction is confirmed.
//
// With PAYMENTS=off a player also has some free turns a day. They are counted on their own and are
// never stored with the paid ones, so turning payments on leaves nobody with a free turn.
import type { Db } from '../db.ts'
import type { ProductKind } from './catalog.ts'

/** The day free turns are counted in: from 00:00 to 24:00 UTC. */
const today = () => Math.floor(Date.now() / 86_400_000)

export interface Grants {
  /** The paid turns, and the free ones left today. */
  turnsOf(player: string): number
  /** Null where no turn is free, which is whenever payments are on. */
  freeTurnsOf(player: string): { left: number; perDay: number } | null
  coinsOf(player: string): number
  /** Must be called inside the database transaction that marks the order as confirmed. */
  apply(player: string, kind: ProductKind, amount: number): void
  addCoins(player: string, coins: number): void
  /** Takes coins only if the player has enough. */
  spendCoins(player: string, coins: number): boolean
  /**
   * Takes one turn, a free one before a paid one. Returns false when the player has none. Give
   * `matchId` where the turn may be given back. Must be called inside a database transaction.
   */
  spendTurn(player: string, matchId?: string): boolean
  /** Gives back the turn spent for this race, as what it was. Inside the transaction that closes it. */
  returnTurn(player: string, matchId: string): void
}

export function createGrants(db: Db, freePerDay = 0): Grants {
  const select = db.prepare<[string], { turns: number; coins: number }>(
    'SELECT turns, coins FROM players WHERE address = ?',
  )
  const credit = (column: ProductKind) =>
    db.prepare<[string, number]>(
      `INSERT INTO players (address, ${column}) VALUES (?, ?)
       ON CONFLICT (address) DO UPDATE SET ${column} = ${column} + excluded.${column}`,
    )
  const add = { turns: credit('turns'), coins: credit('coins') }
  const takeCoins = db.prepare<[number, string, number]>(
    'UPDATE players SET coins = coins - ? WHERE address = ? AND coins >= ?',
  )
  const takeTurn = db.prepare<[string]>('UPDATE players SET turns = turns - 1 WHERE address = ? AND turns > 0')
  const freeUsed = db.prepare<[string, number], { used: number }>(
    'SELECT used FROM free_turns WHERE player = ? AND day = ?',
  )
  // One row per player, which starts again on a new day. Changes nothing when today's are used up.
  const takeFree = db.prepare<[string, number, number]>(
    `INSERT INTO free_turns (player, day, used) VALUES (?, ?, 1)
     ON CONFLICT (player) DO UPDATE SET day = excluded.day, used = CASE WHEN day = excluded.day THEN used + 1 ELSE 1 END
     WHERE day <> excluded.day OR used < ?`,
  )
  const returnFree = db.prepare<[string, number]>(
    'UPDATE free_turns SET used = used - 1 WHERE player = ? AND day = ? AND used > 0',
  )
  const noteFree = db.prepare<[string, string, number]>(
    'INSERT INTO free_match_turns (match_id, player, day) VALUES (?, ?, ?)',
  )
  const takeNote = db.prepare<[string, string], { day: number }>(
    'DELETE FROM free_match_turns WHERE match_id = ? AND player = ? RETURNING day',
  )
  const freeTurnsOf = (player: string) =>
    freePerDay > 0
      ? { left: Math.max(0, freePerDay - (freeUsed.get(player, today())?.used ?? 0)), perDay: freePerDay }
      : null

  return {
    turnsOf: (player) => (select.get(player)?.turns ?? 0) + (freeTurnsOf(player)?.left ?? 0),
    freeTurnsOf,
    coinsOf: (player) => select.get(player)?.coins ?? 0,
    apply: (player, kind, amount) => void add[kind].run(player, amount),
    addCoins: (player, coins) => void add.coins.run(player, coins),
    spendCoins: (player, coins) => takeCoins.run(coins, player, coins).changes === 1,
    spendTurn(player, matchId) {
      const day = today()
      if (freePerDay > 0 && takeFree.run(player, day, freePerDay).changes === 1) {
        if (matchId !== undefined) noteFree.run(matchId, player, day)
        return true
      }
      return takeTurn.run(player).changes === 1
    },
    returnTurn(player, matchId) {
      // Asked even with payments on: a free turn must not come back as a paid one after they are
      // turned on. A free turn of an earlier day is gone with that day.
      const free = takeNote.get(matchId, player)
      if (free) returnFree.run(player, free.day)
      else add.turns.run(player, 1)
    },
  }
}
