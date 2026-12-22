// The only place that changes a player's turns, and where a paid order is turned into turns or
// coins. The payment code calls apply() once per order, when the transaction is confirmed.
import type { Db } from '../db.ts'
import type { ProductKind } from './catalog.ts'

export interface Grants {
  turnsOf(player: string): number
  coinsOf(player: string): number
  /** Must be called inside the database transaction that marks the order as confirmed. */
  apply(player: string, kind: ProductKind, amount: number): void
  addCoins(player: string, coins: number): void
  /** Takes coins only if the player has enough. */
  spendCoins(player: string, coins: number): boolean
  /** Takes one turn. Returns false when the player has none. */
  spendTurn(player: string): boolean
}

export function createGrants(db: Db): Grants {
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

  return {
    turnsOf: (player) => select.get(player)?.turns ?? 0,
    coinsOf: (player) => select.get(player)?.coins ?? 0,
    apply: (player, kind, amount) => void add[kind].run(player, amount),
    addCoins: (player, coins) => void add.coins.run(player, coins),
    spendCoins: (player, coins) => takeCoins.run(coins, player, coins).changes === 1,
    spendTurn: (player) => takeTurn.run(player).changes === 1,
  }
}
