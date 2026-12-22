// The versus race: up to four cars on one track, with items. Like sim.ts it has no DOM access
// and no clock, so the server and the browser get the same race from the same seed and inputs.
//
// Cars do not collide: drivers hold each other up with items only. Coins and obstacles count
// for each car on its own, so nobody can take them away from the others.
import {
  ACCELERATION,
  BOT_PACES,
  buildTrack,
  CAR_LENGTH,
  COIN_LENGTH,
  drive,
  LANE_RATE,
  LANES,
  MAX_TICKS,
  OBSTACLE_LENGTH,
  overlaps,
  random,
  RECOVERY_TICKS,
  START_SPEED,
  steerBot,
  TICK_RATE,
  TOP_SPEED,
  TRACK_LENGTH,
  type Car,
  type Coin,
  type Direction,
  type Obstacle,
} from './sim.ts';

export const CARS = 4;
export const ITEMS = ['boost', 'shield', 'oil'] as const;
export type Item = (typeof ITEMS)[number];

const BOOST_TICKS = 2 * TICK_RATE;
const BOOST_FACTOR = 1.35;
const FIRST_PICKUP = 200;
const PICKUP_GAP = 220;
export const PICKUP_LENGTH = 3;
export const OIL_LENGTH = 3;
/** A bot drops its oil when a car is this close behind it in the same lane. */
const BOT_OIL_RANGE = 40;
/** Starting lane of each slot. */
const LANE_OF_SLOT = [1, 2, 0, 3];

/** What one driver does on one tick. */
export interface CarInput {
  direction: Direction;
  /** Drop the oil the car holds. */
  use?: boolean;
  /** The driver gives up: the car is out from this tick on. */
  leave?: boolean;
}

export interface VersusCar extends Car {
  bot: boolean;
  pace: number;
  lookahead: number;
  /** At most one item: a shield until it is used up, a boost while it lasts, oil until dropped. */
  item: Item | null;
  /** Ticks of boost left. */
  boost: number;
  collected: number;
  /** Indexes of the obstacles this car ran into and of the coins it took. */
  hit: Set<number>;
  taken: Set<number>;
  finishTick: number | null;
  out: boolean;
}

export interface Pickup {
  lane: number;
  z: number;
  kind: Item;
  taken: boolean;
  /** Slot that wins when several cars reach it on the same tick. */
  first: number;
}

export interface Oil {
  lane: number;
  z: number;
}

export interface VersusState {
  tick: number;
  seed: number;
  /** Indexed by slot. */
  cars: VersusCar[];
  obstacles: Obstacle[];
  coins: Coin[];
  pickups: Pickup[];
  oils: Oil[];
}

export interface Standing {
  slot: number;
  bot: boolean;
  /** 1-based, shared by cars that tie. Null for a driver who gave up. */
  place: number | null;
  /** Null when the car did not reach the finish line. */
  finishTick: number | null;
  coins: number;
}

/** Items lie at fixed places of the track, halfway between two rows of obstacles. */
function placePickups(next: () => number, rows: number[]): Pickup[] {
  const pickups: Pickup[] = [];
  for (let z = FIRST_PICKUP; z < TRACK_LENGTH - 150; z += PICKUP_GAP) {
    const after = rows.findIndex((row) => row > z);
    if (after < 1) continue;
    pickups.push({
      lane: Math.floor(next() * LANES),
      z: (rows[after - 1]! + rows[after]!) / 2,
      kind: ITEMS[Math.floor(next() * ITEMS.length)]!,
      taken: false,
      first: Math.floor(next() * CARS),
    });
  }
  return pickups;
}

/** `drivers` are the slots of the people. Bots take the other slots, the fastest ones first. */
export function createVersus(seed: number, drivers: readonly number[]): VersusState {
  const track = buildTrack(random(seed));
  const paces = BOT_PACES.slice(BOT_PACES.length - (CARS - drivers.length));
  let bots = 0;
  const cars = Array.from({ length: CARS }, (_, slot): VersusCar => {
    const bot = !drivers.includes(slot);
    const pace = bot ? paces[bots]! : 1;
    const lookahead = bot ? 16 + bots++ * 4 : 0;
    const lane = LANE_OF_SLOT[slot]!;
    return {
      lane,
      x: lane,
      z: 0,
      speed: 0,
      slow: 0,
      safe: 0,
      bot,
      pace,
      lookahead,
      item: null,
      boost: 0,
      collected: 0,
      hit: new Set(),
      taken: new Set(),
      finishTick: null,
      out: false,
    };
  });
  const rows = [...new Set(track.obstacles.map((obstacle) => obstacle.z))];
  return {
    tick: 0,
    seed,
    cars,
    ...track,
    pickups: placePickups(random(seed ^ 0x5f3759df), rows),
    oils: [],
  };
}

const racing = (car: VersusCar) => !car.out && car.finishTick === null;

/** Every person has finished or given up, or time is up. */
export const driversDone = (state: VersusState) =>
  state.tick >= MAX_TICKS || state.cars.every((car) => car.bot || !racing(car));

export const allDone = (state: VersusState) => state.tick >= MAX_TICKS || state.cars.every((car) => !racing(car));

function crash(car: VersusCar): void {
  if (car.item === 'shield') {
    car.item = null;
    car.safe = TICK_RATE;
    return;
  }
  car.slow = RECOVERY_TICKS;
  car.safe = RECOVERY_TICKS + TICK_RATE / 2;
}

/** Of the cars that can take something on this tick, the one next in turn after `first`. */
function winner(state: VersusState, first: number, can: (car: VersusCar) => boolean): VersusCar | undefined {
  for (let i = 0; i < CARS; i++) {
    const car = state.cars[(first + i) % CARS]!;
    if (racing(car) && can(car)) return car;
  }
  return undefined;
}

const botWantsToDrop = (state: VersusState, bot: VersusCar) =>
  state.cars.some(
    (other) =>
      other !== bot &&
      racing(other) &&
      Math.abs(other.x - bot.x) < 0.6 &&
      bot.z - other.z > CAR_LENGTH &&
      bot.z - other.z < BOT_OIL_RANGE,
  );

/** Advances the race by one tick. `input` gives what the driver of a slot does on the new tick. */
export function stepVersus(state: VersusState, input: (slot: number, tick: number) => CarInput | undefined): void {
  if (allDone(state)) return;
  state.tick++;
  const cruise = Math.min(TOP_SPEED, START_SPEED + (ACCELERATION * state.tick) / TICK_RATE);

  state.cars.forEach((car, slot) => {
    if (!racing(car)) return;
    const action = car.bot ? undefined : input(slot, state.tick);
    if (action?.leave) {
      car.out = true;
      return;
    }
    car.lane = Math.max(0, Math.min(LANES - 1, car.lane + (action?.direction ?? 0)));
    if (car.bot) steerBot(state, car);
    if (car.item === 'oil' && (car.bot ? botWantsToDrop(state, car) : action?.use)) {
      state.oils.push({ lane: Math.round(car.x), z: car.z - CAR_LENGTH });
      car.item = null;
    }
    drive(car, cruise * car.pace * (car.boost > 0 ? BOOST_FACTOR : 1), LANE_RATE, RECOVERY_TICKS);
    if (car.boost > 0 && --car.boost === 0) car.item = null;
  });

  for (const car of state.cars) {
    if (!racing(car)) continue;
    state.obstacles.forEach((obstacle, i) => {
      if (car.safe > 0 || car.hit.has(i) || !overlaps(car, obstacle.lane, obstacle.z, OBSTACLE_LENGTH, 0.6)) return;
      car.hit.add(i);
      crash(car);
    });
    state.coins.forEach((coin, i) => {
      if (car.taken.has(i) || !overlaps(car, coin.lane, coin.z, COIN_LENGTH, 0.55)) return;
      car.taken.add(i);
      car.collected++;
    });
  }

  // Oil slows the next car that drives over it, and is gone.
  state.oils = state.oils.filter((oil) => {
    const car = winner(
      state,
      (state.seed + state.tick) % CARS,
      (candidate) => candidate.safe === 0 && overlaps(candidate, oil.lane, oil.z, OIL_LENGTH, 0.6),
    );
    if (car) crash(car);
    return !car;
  });

  for (const pickup of state.pickups) {
    if (pickup.taken) continue;
    const car = winner(
      state,
      pickup.first,
      (candidate) => candidate.item === null && overlaps(candidate, pickup.lane, pickup.z, PICKUP_LENGTH, 0.55),
    );
    if (!car) continue;
    pickup.taken = true;
    car.item = pickup.kind;
    if (pickup.kind === 'boost') car.boost = BOOST_TICKS;
  }

  for (const car of state.cars) {
    if (racing(car) && car.z >= TRACK_LENGTH) car.finishTick = state.tick;
  }
}

/** Positive when `a` did better than `b`: finishing first, then distance, then coins. */
function compare(a: VersusCar, b: VersusCar): number {
  const finish = (car: VersusCar) => car.finishTick ?? Infinity;
  if (finish(a) !== finish(b)) return finish(b) > finish(a) ? 1 : -1;
  if (a.finishTick === null && a.z !== b.z) return a.z - b.z;
  return a.collected - b.collected;
}

/** The order of the race, best first; cars that gave up come last. */
export function standingsOf(state: VersusState): Standing[] {
  const ranked = state.cars.filter((car) => !car.out);
  return state.cars
    .map((car, slot): Standing => ({
      slot,
      bot: car.bot,
      place: car.out ? null : 1 + ranked.filter((other) => compare(other, car) > 0).length,
      finishTick: car.finishTick,
      coins: car.collected,
    }))
    .sort((a, b) => (a.place ?? CARS + 1) - (b.place ?? CARS + 1) || a.slot - b.slot);
}
