import { describe, expect, it } from 'vitest'

import { createReplay } from '../../templates/payment/src/match/replay.ts'
import { CAR_LENGTH, random, TICK_RATE } from '../../templates/payment/src/game/sim.ts'
import {
  allDone,
  createVersus,
  holds,
  ITEM_WAIT_TICKS,
  itemsOf,
  OIL_DELAY_TICKS,
  standingsOf,
  stepVersus,
  type CarInput,
  type VersusCar,
  type VersusState,
} from '../../templates/payment/src/game/versus.ts'
import { autopilot } from './autopilot.ts'

/** Two drivers on an empty road: no bots, barriers, coins or items. */
function road(): VersusState {
  const state = createVersus(1, [0, 1])
  for (const car of state.cars) if (car.bot) car.out = true
  Object.assign(state, { obstacles: [], coins: [], pickups: [], oils: [] })
  return state
}

/** The same road with both in one lane, the second one `gap` behind. */
function duel(gap: number): VersusState {
  const state = road()
  const [leader, chaser] = state.cars
  chaser!.lane = chaser!.x = leader!.lane
  leader!.z = gap
  return state
}

function drive(state: VersusState, ticks: number, inputs: Record<number, CarInput> = {}): void {
  const first = state.tick + 1
  for (let i = 0; i < ticks; i++) stepVersus(state, (slot, tick) => (tick === first ? inputs[slot] : undefined))
}

const place = (car: VersusCar, x: number, lane: number, z: number) => Object.assign(car, { x, lane, z })
const nothing = () => undefined
const hit = (car: VersusCar) => car.slow > 0

/** Two cars still in the race that are in each other: it must never happen. */
function overlapping({ cars }: VersusState): boolean {
  const racing = cars.filter((car) => !car.out && car.finishTick === null)
  return racing.some((a, i) =>
    racing.slice(i + 1).some((b) => Math.abs(a.x - b.x) < 0.6 && Math.abs(a.z - b.z) < CAR_LENGTH),
  )
}

describe('cars that touch', () => {
  /** Where the two cars are before the step, and what it does to the first and the second. */
  const table: [string, [number, number, number], [number, number, number], [boolean, number], [boolean, number]][] = [
    ['the one behind is hit', [1, 1, 100], [1, 1, 104], [true, 1], [false, 1]],
    ['the one changing into another goes back', [0.4, 1, 100], [1, 1, 100], [true, 0], [false, 1]],
    ['also when it is ahead', [0.4, 1, 104], [1, 1, 100], [true, 0], [false, 1]],
    ['both changing into each other go back', [0.65, 1, 100], [1.35, 1, 100], [true, 0], [true, 2]],
    ['level in one lane, both are hit', [2, 2, 100], [2, 2, 100], [true, 2], [true, 2]],
    ['cars in neighbouring lanes pass', [1, 1, 100], [2, 2, 100], [false, 1], [false, 2]],
  ]

  it.each(table)('%s, whichever slot each has', (_, one, two, first, second) => {
    for (const [a, b] of [
      [0, 1],
      [1, 0],
    ] as const) {
      const state = road()
      place(state.cars[a]!, ...one)
      place(state.cars[b]!, ...two)
      stepVersus(state, nothing)
      expect([hit(state.cars[a]!), state.cars[a]!.lane]).toEqual(first)
      expect([hit(state.cars[b]!), state.cars[b]!.lane]).toEqual(second)
    }
  })

  it('lets an open shield take the hit, and still sends the car back', () => {
    const state = road()
    place(state.cars[0]!, 0.4, 1, 100)
    place(state.cars[1]!, 1, 1, 100)
    state.cars[0]!.held.shield = 0
    stepVersus(state, nothing)
    expect(state.cars[0]).toMatchObject({ slow: 0, lane: 0 })
    expect(holds(state.cars[0]!, 'shield')).toBe(false)
  })

  it('sends a safe car back from one beside it, and does no harm to either', () => {
    const state = road()
    place(state.cars[0]!, 1, 1, 100)
    place(state.cars[1]!, 2, 2, 100)
    state.cars[0]!.safe = 126
    for (let i = 0; i < 60; i++) {
      stepVersus(state, (slot) => (slot === 0 && i === 0 ? { direction: 1 } : undefined))
      expect(overlapping(state)).toBe(false)
    }
    expect(state.cars.slice(0, 2).map((car) => [car.lane, car.slow])).toEqual([
      [1, 0],
      [2, 0],
    ])
  })

  it('holds a safe car behind the one in its lane instead of letting it through', () => {
    const state = road()
    place(state.cars[0]!, 1, 1, 100)
    place(state.cars[1]!, 1, 1, 108.1)
    Object.assign(state.cars[0]!, { safe: 1000, pace: 1.3 })
    for (let i = 0; i < 200; i++) {
      stepVersus(state, nothing)
      expect(overlapping(state)).toBe(false)
    }
    const [behind, front] = state.cars
    expect(front!.z - behind!.z).toBeCloseTo(CAR_LENGTH, 4)
    expect([hit(behind!), hit(front!)]).toEqual([false, false])
  })

  it('stops a chain of cars from the front, whichever slot each has', () => {
    const seen = new Set<string>()
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]] as const) {
      const state = createVersus(1, [0, 1, 2])
      state.cars[3]!.out = true
      Object.assign(state, { obstacles: [], coins: [], pickups: [], oils: [] })
      // The front one has just crashed and crawls; the two behind are still fast.
      place(state.cars[a]!, 1, 1, 116.2)
      place(state.cars[b]!, 1, 1, 108.1)
      place(state.cars[c]!, 1, 1, 100)
      state.cars[a]!.slow = 96
      for (let i = 0; i < 30; i++) {
        stepVersus(state, nothing)
        expect(overlapping(state)).toBe(false)
      }
      seen.add(JSON.stringify([a, b, c].map((slot) => [state.cars[slot]!.z.toFixed(6), hit(state.cars[slot]!)])))
    }
    expect([...seen]).toHaveLength(1)
  })

  it('keeps a car that is sent back out of a lane that was taken meanwhile', () => {
    const state = createVersus(1, [0, 1, 2])
    state.cars[3]!.out = true
    Object.assign(state, { obstacles: [], coins: [], pickups: [], oils: [] })
    // Half way from lane 0 to lane 1, where a car is; and one comes up in lane 0 behind.
    place(state.cars[0]!, 0.4, 1, 100)
    place(state.cars[1]!, 1, 1, 100)
    place(state.cars[2]!, 0, 0, 91.9)
    state.cars[2]!.pace = 1.4
    for (let i = 0; i < 120; i++) {
      stepVersus(state, nothing)
      expect(overlapping(state)).toBe(false)
    }
  })

  it('are never in each other, however four drivers or bots steer, and all reach the finish', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const next = random(seed)
      const drivers = [0, 1, 2, 3].slice(0, 1 + (seed % 4))
      const state = createVersus(seed * 6151, drivers)
      let broken = 0
      while (!allDone(state)) {
        stepVersus(state, () => {
          const roll = next()
          return { direction: roll < 0.04 ? -1 : roll < 0.08 ? 1 : 0, use: next() < 0.02 }
        })
        if (!broken && overlapping(state)) broken = state.tick
      }
      expect({ seed, broken, finished: state.cars.filter((car) => car.finishTick !== null).length }).toEqual({
        seed,
        broken: 0,
        finished: 4,
      })
    }
  }, 60_000)
})

describe('items', () => {
  it('go to one car only, the first there, and wait before they open', () => {
    for (const [near, far] of [
      [0, 1],
      [1, 0],
    ] as const) {
      const state = road()
      state.pickups = [{ lane: 1, z: 104, kind: 'oil', owner: null, at: 0, first: far }]
      place(state.cars[near]!, 1, 1, 100)
      place(state.cars[far]!, 2, 2, 100)
      stepVersus(state, nothing)
      expect(state.pickups[0]!.owner).toBe(near)
      expect(itemsOf(state.cars[far]!)).toEqual([])

      const use = (slot: number): CarInput | undefined => (slot === near ? { direction: 0, use: true } : undefined)
      for (let i = 1; i < ITEM_WAIT_TICKS; i++) stepVersus(state, use)
      expect(state.oils).toHaveLength(0)
      stepVersus(state, use)
      expect(state.oils).toHaveLength(1)
    }
  })

  it('are held one of each kind, all at once', () => {
    const state = road()
    const kinds = ['shield', 'boost', 'oil', 'shield', 'boost'] as const
    state.pickups = kinds.map((kind, i) => ({ lane: 1, z: 104 + i * 40, kind, owner: null, at: 0, first: 1 }))
    const car = state.cars[0]!
    place(car, 1, 1, 100)
    place(state.cars[1]!, 3, 3, 0)
    const until = (done: () => boolean) => {
      while (!done()) stepVersus(state, nothing)
    }
    until(() => state.pickups[2]!.owner !== null && car.spins.length === 0)
    expect(itemsOf(car).map(({ kind, open }) => [kind, open])).toEqual([
      ['shield', true],
      ['boost', true],
      ['oil', true],
    ])
    // A second one of a kind is taken from the road: the boost runs its full time again.
    until(() => state.pickups[4]!.owner !== null)
    expect(state.pickups.map((pickup) => pickup.owner)).toEqual([0, 0, 0, 0, 0])
    until(() => car.spins.length === 0)
    expect(car.boost).toBeGreaterThan(110)
    expect(itemsOf(car)).toHaveLength(3)
  })

  it('breaks a tie of the same tick by the order of the item', () => {
    for (const first of [0, 1]) {
      const state = road()
      state.pickups = [{ lane: 1, z: 104, kind: 'boost', owner: null, at: 0, first }]
      place(state.cars[0]!, 0.6, 0, 100)
      place(state.cars[1]!, 1.4, 2, 100)
      stepVersus(state, nothing)
      expect(state.pickups[0]!.owner).toBe(first)
    }
  })
})

/** A copy of the race that can be driven on: what never changes is shared. */
const copyOf = (state: VersusState): VersusState => ({
  ...state,
  cars: state.cars.map((car) => ({
    ...car,
    hit: new Set(car.hit),
    taken: new Set(car.taken),
    held: { ...car.held },
    spins: car.spins.map((spin) => ({ ...spin })),
  })),
  pickups: state.pickups.map((pickup) => ({ ...pickup })),
  oils: [...state.oils],
})

/** Presses of a driver who makes no mistakes it can see coming: it tries a few ways a little ahead. */
function careful(state: VersusState, slot: number): CarInput | undefined {
  const own = state.cars[slot]!
  const near = (lane: number, z: number) => Math.abs(lane - own.x) < 1.5 && z > own.z - 10 && z < own.z + 60
  if (![...state.obstacles, ...state.cars.filter((car) => car !== own)].some((thing) => near(thing.lane, thing.z))) return
  const ways: [number, -1 | 1][][] = [[], [[0, -1]], [[0, 1]], [[0, -1], [11, -1]], [[0, 1], [11, 1]], [[12, -1]], [[12, 1]]]
  const worth = ways.map((way) => {
    const copy = copyOf(state)
    const car = copy.cars[slot]!
    for (let i = 0; i < 45; i++) {
      const press = way.find(([at]) => at === i)
      const slow = car.slow
      stepVersus(copy, (who) => (who === slot && press ? { direction: press[1] } : undefined))
      // The later a hit, the better: there is time left to find a way round it.
      if (car.slow > slow) return i - 1000
    }
    return car.z - way.length * 0.01
  })
  const [at, direction] = ways[worth.indexOf(Math.max(...worth))]![0] ?? []
  return at === 0 ? { direction: direction!, use: true } : { direction: 0, use: true }
}

describe('bots', () => {
  it('reach the finish on every seed tried', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const state = createVersus(seed * 7919, [0])
      while (!allDone(state)) stepVersus(state, nothing)
      expect(state.cars.every((car) => car.finishTick !== null)).toBe(true)
    }
  })

  it('can be beaten by a driver who makes no mistakes', () => {
    let wins = 0
    for (let seed = 1; seed <= 6; seed++) {
      const state = createVersus(seed * 104729, [0])
      while (!allDone(state)) {
        const press = state.tick % 4 === 0 ? careful(state, 0) : undefined
        stepVersus(state, () => press)
      }
      if (standingsOf(state)[0]!.slot === 0) wins++
    }
    // It does not look for items, and the bots take theirs: half the races is what is asked of it.
    expect(wins).toBeGreaterThanOrEqual(3)
  }, 60_000)
})

describe('versus rules', () => {
  it('slows the car that drives over the oil, once', () => {
    const state = duel(30)
    const [leader, chaser] = state.cars
    leader!.held.oil = 0
    drive(state, 1, { 0: { direction: 0, use: true } })
    expect(state.oils).toHaveLength(1)
    expect(holds(leader!, 'oil')).toBe(false)

    drive(state, 2 * TICK_RATE)
    expect(state.oils).toHaveLength(0)
    expect(chaser!.slow).toBeGreaterThan(0)
    expect(leader!.slow).toBe(0)
  })

  it('arms oil only after a moment', () => {
    const state = road()
    state.oils = [{ lane: 1, z: 110, at: 0 }]
    for (let tick = 1; tick < OIL_DELAY_TICKS; tick++) {
      place(state.cars[0]!, 1, 1, 109)
      stepVersus(state, nothing)
    }
    expect(hit(state.cars[0]!)).toBe(false)
    place(state.cars[0]!, 1, 1, 109)
    stepVersus(state, nothing)
    expect(hit(state.cars[0]!)).toBe(true)
    expect(state.oils).toHaveLength(0)
  })

  it('lets a shield absorb the oil', () => {
    const state = duel(30)
    state.cars[0]!.held.oil = 0
    state.cars[1]!.held.shield = 1
    drive(state, 2 * TICK_RATE, { 0: { direction: 0, use: true } })
    expect(state.oils).toHaveLength(0)
    expect(state.cars[1]!.slow).toBe(0)
    expect(holds(state.cars[1]!, 'shield')).toBe(false)
  })

  it('ignores "use" of a driver who holds no oil', () => {
    for (const shield of [null, 0]) {
      const forged = duel(30)
      const honest = duel(30)
      forged.cars[0]!.held.shield = honest.cars[0]!.held.shield = shield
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
