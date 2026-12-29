// The versus race: up to four cars on one track, with items. Like sim.ts it has no DOM access
// and no clock, so the server and the browser get the same race from the same seed and inputs.
//
// Cars are solid and crash into each other, and an item goes to one car only. Coins and obstacles
// count for each car on its own, so nobody can take them away from the others.
import { LATE_TICKS } from '../match/protocol.ts';
import {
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
  TICK_RATE,
  TRACK_LENGTH,
  type Car,
  type Coin,
  type Direction,
  type Obstacle,
} from './sim.ts';

/** The speed of a versus race, in track units per second: its own, not that of single runs. */
export const VERSUS_START_SPEED = 30;
export const VERSUS_TOP_SPEED = 70;
export const VERSUS_ACCELERATION = 0.6;

/**
 * How long a car waits for an item it has taken. Longer than the server still takes a late input, so
 * that whose it is has been settled on every screen before it opens.
 */
export const ITEM_WAIT_TICKS = LATE_TICKS + 6;
/** Oil works this long after it was dropped, so that the car behind sees it first. */
export const OIL_DELAY_TICKS = TICK_RATE / 2;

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
export const LANE_OF_SLOT = [1, 2, 0, 3];
/** Two cars touch when they are closer than this across the road, in lanes, and overlap along it. */
const CAR_REACH = 0.6;
/** A car this far from the lane it is heading to is still changing lanes. */
const SETTLED = 0.05;
/** A car that is held back stands this much more than bumper to bumper, against rounding. */
const GAP = 1e-6;
/** Closing in by less than this in one tick is following the car in front, not running into it. */
const TOUCH = 1e-3;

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
  /**
   * The open items, one of each kind at most: a shield until it is used up, a boost while it lasts,
   * oil until dropped. The value is the index of the pickup it came from, null when there is none.
   */
  held: Record<Item, number | null>;
  /** Items the car has taken that have not opened yet. */
  spins: Spin[];
  /** Ticks of boost left. */
  boost: number;
  collected: number;
  /** Indexes of the obstacles this car ran into and of the coins it took. */
  hit: Set<number>;
  taken: Set<number>;
  finishTick: number | null;
  out: boolean;
}

/** An item on its way: it does nothing until `wait` ticks have passed. */
export interface Spin {
  kind: Item;
  wait: number;
  /** Index of the pickup. */
  pick: number;
}

export interface Pickup {
  lane: number;
  z: number;
  kind: Item;
  /** Slot of the car that took it, null while it lies on the road. */
  owner: number | null;
  /** The tick it was taken on. */
  at: number;
  /** Slot that wins when several cars reach it on the same tick. */
  first: number;
}

export interface Oil {
  lane: number;
  z: number;
  /** The tick it was dropped on. */
  at: number;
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
      owner: null,
      at: 0,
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
      held: { boost: null, shield: null, oil: null },
      spins: [],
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

/** The speed every car of the race is driven at on this tick, before pace, boost and crashes. */
export const cruiseAt = (tick: number) =>
  Math.min(VERSUS_TOP_SPEED, VERSUS_START_SPEED + (VERSUS_ACCELERATION * tick) / TICK_RATE);

/** Whether the car can use an item of this kind now. */
export const holds = (car: VersusCar, kind: Item): boolean => car.held[kind] !== null;

/** The kinds in the order they are shown in, each in its own place. */
const SLOTS: readonly Item[] = ['shield', 'boost', 'oil'];

/** An item of a car: the pickup it came from, and whether it has opened. */
export interface HeldItem {
  id: number;
  kind: Item;
  open: boolean;
}

/** What a car holds, open or on its way, kind by kind. */
export const itemsOf = (car: VersusCar): HeldItem[] =>
  SLOTS.flatMap((kind) => [
    ...(car.held[kind] === null ? [] : [{ id: car.held[kind], kind, open: true }]),
    ...car.spins.filter((spin) => spin.kind === kind).map((spin) => ({ id: spin.pick, kind, open: false })),
  ]);

function crash(car: VersusCar): void {
  if (holds(car, 'shield')) {
    car.held.shield = null;
    car.safe = TICK_RATE;
    return;
  }
  car.slow = RECOVERY_TICKS;
  car.safe = RECOVERY_TICKS + TICK_RATE / 2;
}

/** Of the cars that can take something on this tick, the one next in turn after `first`. */
function winner(state: VersusState, first: number, can: (car: VersusCar) => boolean): number | undefined {
  for (let i = 0; i < CARS; i++) {
    const slot = (first + i) % CARS;
    const car = state.cars[slot]!;
    if (racing(car) && can(car)) return slot;
  }
  return undefined;
}

/** Changing lanes towards the other car. */
const closesIn = (car: VersusCar, other: VersusCar) =>
  Math.abs(car.x - car.lane) > SETTLED && (car.lane - car.x) * (other.x - car.x) > 0;

/**
 * Cars are solid: after this no two are in each other. `cars` have just been driven, each as if the
 * road were its own, and `from` is where they were before. Sideways, a car does not move into one
 * beside it. Lengthwise, from the front car back, a car stops behind the one in its way. Who is
 * hit: whoever changes lanes into another car, and goes back; when neither does, the one behind, or
 * both when they are level. A car that is still safe from the last hit is only stopped or sent back.
 * Every car is judged before anything is taken from it, so that no slot goes first.
 */
function collide(cars: readonly VersusCar[], from: readonly { x: number; z: number }[]): void {
  /** The cars that touched another, and whether they go back to the lane they came from. */
  const hits = new Map<VersusCar, boolean>();
  const hit = (car: VersusCar, back: boolean) => hits.set(car, back || hits.get(car) === true);
  const wanted = cars.map((car) => car.z);

  // Sideways. Taking a move back can put the car into the way of another one, so look again.
  for (;;) {
    const refused = cars.flatMap((car, i) => {
      if (car.x === from[i]!.x) return [];
      const into = cars.some(
        (other, j) =>
          other !== car &&
          // In one column already: that is settled lengthwise.
          Math.abs(from[i]!.x - from[j]!.x) >= CAR_REACH &&
          Math.abs(car.x - other.x) < CAR_REACH &&
          Math.abs(car.x - other.x) < Math.abs(from[i]!.x - other.x) &&
          (Math.abs(from[i]!.z - from[j]!.z) < CAR_LENGTH || Math.abs(wanted[i]! - wanted[j]!) < CAR_LENGTH),
      );
      return into ? [i] : [];
    });
    if (refused.length === 0) break;
    for (const i of refused) {
      cars[i]!.x = from[i]!.x;
      hit(cars[i]!, true);
    }
  }

  // Lengthwise, the front car first: where it ends up is where the next one has to stop.
  const order = cars.map((_, i) => i).sort((a, b) => from[b]!.z - from[a]!.z);
  for (const i of order) {
    const car = cars[i]!;
    const inColumn = cars.flatMap((other, j) => (j !== i && Math.abs(car.x - other.x) < CAR_REACH ? [j] : []));
    // Level and in one column is not a place two cars can get to; should they be there, both are hit.
    for (const j of inColumn) if (from[j]!.z === from[i]!.z) hit(car, closesIn(car, cars[j]!));
    const ahead = inColumn.filter((j) => from[j]!.z > from[i]!.z);
    const stop = Math.min(Infinity, ...ahead.map((j) => cars[j]!.z - CAR_LENGTH - GAP));
    if (car.z <= stop) continue;
    if (car.z > stop + TOUCH) {
      for (const j of ahead) {
        const other = cars[j]!;
        if (other.z - CAR_LENGTH - GAP > stop + TOUCH) continue;
        const own = closesIn(car, other);
        const theirs = closesIn(other, car);
        if (own || !theirs) hit(car, own);
        if (theirs) hit(other, true);
      }
    }
    car.z = stop;
    car.speed = Math.max(0, (stop - from[i]!.z) * TICK_RATE);
  }

  for (const [car, back] of hits) {
    if (back) car.lane = car.lane > car.x ? Math.floor(car.x) : Math.ceil(car.x);
    if (car.safe === 0) crash(car);
  }
}

/** How far a bot sees down a lane: to a barrier it has not hit, or to a slower car close ahead. */
function clearAhead(state: VersusState, bot: VersusCar, lane: number): number {
  let clear = Infinity;
  state.obstacles.forEach((obstacle, i) => {
    if (obstacle.lane !== lane || bot.hit.has(i) || obstacle.z <= bot.z - (CAR_LENGTH + OBSTACLE_LENGTH) / 2) return;
    clear = Math.min(clear, obstacle.z - bot.z);
  });
  for (const other of state.cars) {
    const distance = other.z - bot.z;
    if (other === bot || !racing(other) || Math.abs(other.x - lane) >= CAR_REACH) continue;
    if (distance > 0 && distance < 2 * CAR_LENGTH && other.speed <= bot.speed) clear = Math.min(clear, distance);
  }
  return clear;
}

/** A car is beside the bot in this lane, or on its way there: changing into it would be a crash. */
const alongside = (state: VersusState, bot: VersusCar, lane: number) =>
  state.cars.some(
    (other) =>
      other !== bot &&
      racing(other) &&
      (Math.abs(other.x - lane) < CAR_REACH || other.lane === lane) &&
      Math.abs(other.z - bot.z) < CAR_LENGTH + 2,
  );

/**
 * The lane a bot heads for. It leaves its own when something comes near in it, for the neighbour
 * with the most room. Unlike the bots of single runs, it looks further the faster it goes, and two
 * lanes over when the one between can still be crossed.
 */
function botLane(state: VersusState, bot: VersusCar, cruise: number): number {
  if (Math.abs(bot.x - bot.lane) > SETTLED) return bot.lane;
  const sight = (bot.lookahead * cruise) / VERSUS_START_SPEED;
  let room = clearAhead(state, bot, bot.lane);
  if (room >= sight) return bot.lane;
  /** What it takes to be out of a lane again. */
  const crossing = CAR_LENGTH + cruise / 6;
  let best = bot.lane;
  for (const step of [-1, 1]) {
    const next = bot.lane + step;
    if (next < 0 || next >= LANES || alongside(state, bot, next)) continue;
    let value = clearAhead(state, bot, next);
    const beyond = next + step;
    if (value > crossing && beyond >= 0 && beyond < LANES) value = Math.max(value, clearAhead(state, bot, beyond));
    if (value > room) {
      best = next;
      room = value;
    }
  }
  return best;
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
  const cruise = cruiseAt(state.tick);

  const actions = state.cars.map((car, slot) => (car.bot || !racing(car) ? undefined : input(slot, state.tick)));
  state.cars.forEach((car, slot) => {
    if (!racing(car)) return;
    for (const spin of car.spins) {
      if (--spin.wait > 0) continue;
      car.held[spin.kind] = spin.pick;
      if (spin.kind === 'boost') car.boost = BOOST_TICKS;
    }
    car.spins = car.spins.filter((spin) => spin.wait > 0);
    const action = actions[slot];
    if (action?.leave) car.out = true;
    else car.lane = Math.max(0, Math.min(LANES - 1, car.lane + (action?.direction ?? 0)));
  });
  // Every bot decides from the same picture of the road, so that no slot is served first.
  const lanes = state.cars.map((car) => (car.bot && racing(car) ? botLane(state, car, cruise * car.pace) : car.lane));
  state.cars.forEach((car, slot) => (car.lane = lanes[slot]!));
  state.cars.forEach((car, slot) => {
    if (!racing(car) || !holds(car, 'oil')) return;
    if (!(car.bot ? botWantsToDrop(state, car) : actions[slot]?.use)) return;
    state.oils.push({ lane: Math.round(car.x), z: car.z - CAR_LENGTH, at: state.tick });
    car.held.oil = null;
  });
  const driven = state.cars.filter(racing);
  const from = driven.map(({ x, z }) => ({ x, z }));
  for (const car of driven) {
    drive(car, cruise * car.pace * (car.boost > 0 ? BOOST_FACTOR : 1), LANE_RATE, RECOVERY_TICKS);
    if (car.boost > 0 && --car.boost === 0) car.held.boost = null;
  }
  collide(driven, from);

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
    if (state.tick - oil.at < OIL_DELAY_TICKS) return true;
    const slot = winner(
      state,
      (state.seed + state.tick) % CARS,
      (candidate) => candidate.safe === 0 && overlaps(candidate, oil.lane, oil.z, OIL_LENGTH, 0.6),
    );
    if (slot === undefined) return true;
    crash(state.cars[slot]!);
    return false;
  });

  state.pickups.forEach((pickup, index) => {
    if (pickup.owner !== null) return;
    const slot = winner(
      state,
      pickup.first,
      (candidate) => overlaps(candidate, pickup.lane, pickup.z, PICKUP_LENGTH, 0.55),
    );
    if (slot === undefined) return;
    pickup.owner = slot;
    pickup.at = state.tick;
    state.cars[slot]!.spins.push({ kind: pickup.kind, wait: ITEM_WAIT_TICKS, pick: index });
  });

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
