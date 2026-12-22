// The race simulation. It has no DOM access and no clock: the same seed, upgrades
// and inputs always give the same result, in a browser or in Node.js. Keep it that
// way (no Math.random, Date, or Math functions whose precision varies by engine).

export const TICK_RATE = 60;
export const LANES = 4;
export const TRACK_LENGTH = 3600;
/** A run that has not reached the finish line ends here. */
export const MAX_TICKS = 170 * TICK_RATE;

export const CAR_LENGTH = 8;
export const OBSTACLE_LENGTH = 3;
export const COIN_LENGTH = 2;

/** Pace of each bot relative to the player, slowest first. */
export const BOT_PACES = [0.945, 0.975, 1.003];

const PLAYER_LANE = 1;
export const START_SPEED = 28;
export const TOP_SPEED = 50;
export const ACCELERATION = 0.25;
const SPEED_UPGRADE = 1.08;
export const LANE_RATE = 6;
const GRIP_LANE_RATE = 9;
export const RECOVERY_TICKS = 96;
const GRIP_RECOVERY_TICKS = 54;
const CRASH_SLOWDOWN = 0.65;
const SHIELD_CHARGES = 2;
const PLACE_BONUS = [1500, 900, 500, 200];
const COIN_SCORE = 25;

export type Direction = -1 | 0 | 1;

export interface SimConfig {
  seed: number;
  /** Shop item ids. Ids the game does not know are ignored. */
  upgrades: readonly string[];
}

export interface Obstacle {
  lane: number;
  z: number;
  hit: boolean;
}

export interface Coin {
  lane: number;
  z: number;
  taken: boolean;
}

export interface Car {
  /** Lane the car is heading to. */
  lane: number;
  /** Lateral position in lane units. */
  x: number;
  /** Distance driven. */
  z: number;
  speed: number;
  /** Ticks of crash slowdown left. */
  slow: number;
  /** Ticks during which the car cannot crash again. */
  safe: number;
}

export interface Bot extends Car {
  pace: number;
  lookahead: number;
  finishTick: number | null;
}

export interface SimState {
  tick: number;
  car: Car;
  bots: Bot[];
  obstacles: Obstacle[];
  coins: Coin[];
  shields: number;
  collected: number;
  crashes: number;
  over: boolean;
  /** 1-based finishing position, set when the run is over. */
  place: number;
  readonly laneRate: number;
  readonly recoveryTicks: number;
  readonly speedFactor: number;
}

/** A small seeded generator (mulberry32). */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTrack(next: () => number): { obstacles: Obstacle[]; coins: Coin[] } {
  const obstacles: Obstacle[] = [];
  const coins: Coin[] = [];
  let z = 120;
  while (z < TRACK_LENGTH - 80) {
    const difficulty = z / TRACK_LENGTH;
    const free = [0, 1, 2, 3];
    const blocked = next() < 0.15 + difficulty * 0.65 ? 2 : 1;
    for (let i = 0; i < blocked; i++) {
      const [lane] = free.splice(Math.floor(next() * free.length), 1);
      obstacles.push({ lane: lane!, z, hit: false });
    }
    const gap = 62 - difficulty * 20 + next() * 14;
    if (next() < 0.3) {
      const lane = free[Math.floor(next() * free.length)]!;
      for (let i = 0; i < 3; i++) coins.push({ lane, z: z + 8 + i * 8, taken: false });
    }
    z += gap;
  }
  return { obstacles, coins };
}

const newCar = (lane: number): Car => ({ lane, x: lane, z: 0, speed: 0, slow: 0, safe: 0 });

export function createSim({ seed, upgrades }: SimConfig): SimState {
  const next = random(seed);
  const track = buildTrack(next);
  const grip = upgrades.includes('grip-1');
  const lanes = [0, 2, 3];
  const bots = BOT_PACES.map((pace, i): Bot => {
    const [lane] = lanes.splice(Math.floor(next() * lanes.length), 1);
    return { ...newCar(lane!), pace, lookahead: 16 + i * 4, finishTick: null };
  });
  return {
    tick: 0,
    car: newCar(PLAYER_LANE),
    bots,
    ...track,
    shields: upgrades.includes('shield-1') ? SHIELD_CHARGES : 0,
    collected: 0,
    crashes: 0,
    over: false,
    place: 0,
    laneRate: grip ? GRIP_LANE_RATE : LANE_RATE,
    recoveryTicks: grip ? GRIP_RECOVERY_TICKS : RECOVERY_TICKS,
    speedFactor: upgrades.includes('speed-1') ? SPEED_UPGRADE : 1,
  };
}

export function drive(car: Car, cruise: number, laneRate: number, recovery: number): void {
  car.speed = cruise * (1 - (CRASH_SLOWDOWN * car.slow) / recovery);
  car.z += car.speed / TICK_RATE;
  const step = laneRate / TICK_RATE;
  car.x += Math.max(-step, Math.min(step, car.lane - car.x));
  if (car.slow > 0) car.slow--;
  if (car.safe > 0) car.safe--;
}

export const overlaps = (car: Car, lane: number, z: number, length: number, width: number) =>
  Math.abs(car.x - lane) < width && Math.abs(car.z - z) < (CAR_LENGTH + length) / 2;

function crashPlayer(state: SimState): void {
  const { car } = state;
  if (car.safe > 0) return;
  if (state.shields > 0) {
    state.shields--;
    car.safe = TICK_RATE;
    return;
  }
  state.crashes++;
  car.slow = state.recoveryTicks;
  car.safe = state.recoveryTicks + TICK_RATE / 2;
}

function crashBot(bot: Bot): void {
  if (bot.safe > 0) return;
  bot.slow = RECOVERY_TICKS;
  bot.safe = RECOVERY_TICKS + TICK_RATE / 2;
}

/** A bot leaves its lane when an obstacle is near and a neighbouring lane is clear. */
export function steerBot(state: Pick<SimState, 'obstacles'>, bot: Car & { lookahead: number }): void {
  const blocked = (lane: number) =>
    state.obstacles.some((o) => o.lane === lane && o.z > bot.z - CAR_LENGTH && o.z < bot.z + bot.lookahead);
  if (Math.abs(bot.x - bot.lane) > 0.05 || !blocked(bot.lane)) return;
  const free = [bot.lane - 1, bot.lane + 1].find((lane) => lane >= 0 && lane < LANES && !blocked(lane));
  if (free !== undefined) bot.lane = free;
}

/** Advances the race by one tick. `input` moves the player one lane left or right. */
export function stepSim(state: SimState, input: Direction = 0): void {
  if (state.over) return;
  state.tick++;
  const { car } = state;
  const cruise = Math.min(TOP_SPEED, START_SPEED + (ACCELERATION * state.tick) / TICK_RATE);

  car.lane = Math.max(0, Math.min(LANES - 1, car.lane + input));
  drive(car, cruise * state.speedFactor, state.laneRate, state.recoveryTicks);

  for (const bot of state.bots) {
    steerBot(state, bot);
    drive(bot, cruise * bot.pace, LANE_RATE, RECOVERY_TICKS);
    if (state.obstacles.some((o) => overlaps(bot, o.lane, o.z, OBSTACLE_LENGTH, 0.6))) crashBot(bot);
    if (bot.finishTick === null && bot.z >= TRACK_LENGTH) bot.finishTick = state.tick;
    // Whoever is behind ran into the other car.
    if (overlaps(car, bot.x, bot.z, CAR_LENGTH, 0.6)) {
      if (bot.z >= car.z) crashPlayer(state);
      else crashBot(bot);
    }
  }

  for (const obstacle of state.obstacles) {
    if (obstacle.hit || !overlaps(car, obstacle.lane, obstacle.z, OBSTACLE_LENGTH, 0.6)) continue;
    if (car.safe > 0) continue;
    obstacle.hit = true;
    crashPlayer(state);
  }

  for (const coin of state.coins) {
    if (coin.taken || !overlaps(car, coin.lane, coin.z, COIN_LENGTH, 0.55)) continue;
    coin.taken = true;
    state.collected++;
  }

  const finished = car.z >= TRACK_LENGTH;
  if (finished || state.tick >= MAX_TICKS) {
    state.over = true;
    const ahead = state.bots.filter((bot) => (finished ? bot.finishTick !== null : bot.z > car.z));
    state.place = 1 + ahead.length;
  }
}

export function scoreOf(state: SimState): number {
  const distance = Math.floor(Math.min(state.car.z, TRACK_LENGTH));
  const bonus = state.over && state.car.z >= TRACK_LENGTH ? (PLACE_BONUS[state.place - 1] ?? 0) : 0;
  return distance + state.collected * COIN_SCORE + bonus;
}

export interface TimedInput {
  tick: number;
  direction: Direction;
}

/** Replays a whole run: `inputs` are applied on the tick they name. */
export function simulate(config: SimConfig, inputs: readonly TimedInput[]): SimState {
  const state = createSim(config);
  const byTick = new Map(inputs.map((input) => [input.tick, input.direction]));
  while (!state.over) stepSim(state, byTick.get(state.tick + 1) ?? 0);
  return state;
}
