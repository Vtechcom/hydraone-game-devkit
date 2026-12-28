// Who wins the prize of a race, and how much. Pure: no database, no node.
import { LANE_OF_SLOT, type Standing } from '../../src/game/versus.ts'
import { MIN_DRIVERS } from '../../src/match/prize.ts'

/** One driver who paid a turn for the race. */
export interface PrizeDriver {
  player: string
  slot: number
  left_at: number | null
}

/**
 * The prize counts every driver who paid, also those who gave up, and goes to the best placed one
 * who stayed, even when a bot finished ahead. Of two who tie, the one who started in the lower lane
 * wins. Null when nobody who paid stayed.
 */
export function prizeFor(
  drivers: readonly PrizeDriver[],
  standings: readonly Standing[],
  perDriver: bigint,
): { player: string; lovelace: bigint } | null {
  if (drivers.length < MIN_DRIVERS) return null
  const placed = drivers.flatMap((driver) => {
    const place = standings.find((standing) => standing.slot === driver.slot)?.place
    return driver.left_at === null && place != null ? [{ driver, place }] : []
  })
  placed.sort((a, b) => a.place - b.place || LANE_OF_SLOT[a.driver.slot]! - LANE_OF_SLOT[b.driver.slot]!)
  const best = placed[0]
  return best ? { player: best.driver.player, lovelace: perDriver * BigInt(drivers.length) } : null
}
