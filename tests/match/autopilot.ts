// A driver good enough to finish ahead of the bots: it dodges obstacles, oil and cars, picks up
// boosts and drops its oil as soon as it has some.
import { CAR_LENGTH, LANES } from '../../templates/payment/src/game/sim.ts'
import { holds, type CarInput, type VersusState } from '../../templates/payment/src/game/versus.ts'

/** How far ahead it looks. */
const SIGHT = 30

export function autopilot(state: VersusState, slot: number): CarInput | undefined {
  const car = state.cars[slot]!
  if (holds(car, 'oil')) return { direction: 0, use: true }
  // Wait until the last lane change is over.
  if (Math.abs(car.x - car.lane) > 0.05) return undefined

  const others = state.cars.filter((other) => other !== car && !other.out && other.finishTick === null)
  const distanceToDanger = (lane: number) =>
    Math.min(
      SIGHT,
      ...[...state.obstacles, ...state.oils, ...others.filter((other) => other.z > car.z && other.speed <= car.speed)]
        .filter((thing) => thing.lane === lane && thing.z > car.z - 6)
        .map((thing) => thing.z - car.z),
    )
  // Changing into a car that is beside would be a crash.
  const taken = (lane: number) => others.some((other) => other.lane === lane && Math.abs(other.z - car.z) < CAR_LENGTH + 2)
  const boost = state.pickups.find((pickup) => pickup.owner === null && pickup.kind === 'boost' && pickup.z > car.z)
  const lanes = [car.lane, car.lane - 1, car.lane + 1].filter(
    (lane) => lane >= 0 && lane < LANES && (lane === car.lane || !taken(lane)),
  )
  const score = (lane: number) =>
    distanceToDanger(lane) * 10 +
    (boost && boost.z - car.z < 60 ? -Math.abs(boost.lane - lane) : 0) -
    (lane === car.lane ? 0 : 0.5)
  const best = lanes.reduce((a, b) => (score(b) > score(a) ? b : a))
  return best === car.lane ? undefined : { direction: best > car.lane ? 1 : -1 }
}
