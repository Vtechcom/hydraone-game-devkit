// A driver good enough to finish ahead of the bots: it dodges obstacles and oil, picks up
// boosts and drops its oil as soon as it has some.
import { LANES } from '../../templates/payment/src/game/sim.ts'
import type { CarInput, VersusState } from '../../templates/payment/src/game/versus.ts'

/** How far ahead it looks. */
const SIGHT = 30

export function autopilot(state: VersusState, slot: number): CarInput | undefined {
  const car = state.cars[slot]!
  if (car.item === 'oil') return { direction: 0, use: true }
  // Wait until the last lane change is over.
  if (Math.abs(car.x - car.lane) > 0.05) return undefined

  const distanceToDanger = (lane: number) =>
    Math.min(
      SIGHT,
      ...[...state.obstacles, ...state.oils]
        .filter((thing) => thing.lane === lane && thing.z > car.z - 6)
        .map((thing) => thing.z - car.z),
    )
  const boost = state.pickups.find((pickup) => !pickup.taken && pickup.kind === 'boost' && pickup.z > car.z)
  const lanes = [car.lane, car.lane - 1, car.lane + 1].filter((lane) => lane >= 0 && lane < LANES)
  const score = (lane: number) =>
    distanceToDanger(lane) * 10 +
    (boost && boost.z - car.z < 60 ? -Math.abs(boost.lane - lane) : 0) -
    (lane === car.lane ? 0 : 0.5)
  const best = lanes.reduce((a, b) => (score(b) > score(a) ? b : a))
  return best === car.lane ? undefined : { direction: best > car.lane ? 1 : -1 }
}
