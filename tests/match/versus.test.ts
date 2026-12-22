import { describe, expect, it } from 'vitest'

import { createReplay } from '../../templates/payment/src/match/replay.ts'
import { TICK_RATE } from '../../templates/payment/src/game/sim.ts'
import {
  allDone,
  createVersus,
  standingsOf,
  stepVersus,
  type CarInput,
  type VersusState,
} from '../../templates/payment/src/game/versus.ts'
import { autopilot } from './autopilot.ts'

/** Two drivers in the same lane of an empty road, the second one `gap` behind. */
function duel(gap: number): VersusState {
  const state = createVersus(1, [0, 1])
  state.obstacles = []
  state.coins = []
  state.pickups = []
  for (const car of state.cars.slice(2)) car.out = true
  const [leader, chaser] = state.cars
  chaser!.lane = chaser!.x = leader!.lane
  leader!.z = gap
  return state
}

function drive(state: VersusState, ticks: number, inputs: Record<number, CarInput> = {}): void {
  const first = state.tick + 1
  for (let i = 0; i < ticks; i++) stepVersus(state, (slot, tick) => (tick === first ? inputs[slot] : undefined))
}

describe('versus rules', () => {
  it('slows the car that drives over the oil, once', () => {
    const state = duel(30)
    const [leader, chaser] = state.cars
    leader!.item = 'oil'
    drive(state, 1, { 0: { direction: 0, use: true } })
    expect(state.oils).toHaveLength(1)
    expect(leader!.item).toBeNull()

    drive(state, 2 * TICK_RATE)
    expect(state.oils).toHaveLength(0)
    expect(chaser!.slow).toBeGreaterThan(0)
    expect(leader!.slow).toBe(0)
  })

  it('lets a shield absorb the oil', () => {
    const state = duel(30)
    state.cars[0]!.item = 'oil'
    state.cars[1]!.item = 'shield'
    drive(state, 2 * TICK_RATE, { 0: { direction: 0, use: true } })
    expect(state.oils).toHaveLength(0)
    expect(state.cars[1]!.slow).toBe(0)
    expect(state.cars[1]!.item).toBeNull()
  })

  it('ignores "use" of a driver who holds no oil', () => {
    for (const item of [null, 'shield'] as const) {
      const forged = duel(30)
      const honest = duel(30)
      forged.cars[0]!.item = honest.cars[0]!.item = item
      drive(forged, 120, { 0: { direction: 0, use: true } })
      drive(honest, 120)
      expect(forged).toEqual(honest)
    }
  })

  it('gives the same race from the same inputs, also when some arrive late', () => {
    const drivers = [0, 1]
    // Record what two autopilots press during a whole race.
    const inputs: [number, number, CarInput][] = []
    const live = createVersus(7, drivers)
    while (!allDone(live)) {
      const chosen = new Map(drivers.map((slot) => [slot, autopilot(live, slot)]))
      stepVersus(live, (slot, tick) => {
        const input = chosen.get(slot)
        if (input) inputs.push([slot, tick, input])
        return input
      })
    }
    expect(inputs.some(([, , input]) => input.use)).toBe(true)

    // The same inputs reach a browser only half a second after their tick.
    const replay = createReplay(7, drivers)
    let next = 0
    for (let tick = 30; tick <= live.tick; tick += 6) {
      replay.advance(Math.min(tick, live.tick))
      for (; next < inputs.length && inputs[next]![1] <= tick - 30; next++) replay.set(...inputs[next]!)
    }
    for (; next < inputs.length; next++) replay.set(...inputs[next]!)
    replay.advance(live.tick)

    expect(replay.state).toEqual(live)
    expect(standingsOf(replay.state)).toEqual(standingsOf(live))
  })
})
