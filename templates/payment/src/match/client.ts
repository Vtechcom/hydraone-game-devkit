// One driver's side of a running versus race: the prediction, the presses on their way to the
// server, the clock and where to draw the cars. No DOM here: play.ts puts it on screen.
import { ITEM_WAIT_TICKS, type CarInput, type Pickup } from '../game/versus.ts';
import { createRaceClock } from './clock.ts';
import { createDrawing, type Point } from './drawing.ts';
import type { Command, Race } from './protocol.ts';
import { createReplay } from './replay.ts';

/** A press takes effect this many ticks later, so that it reaches the other drivers in better time. */
export const INPUT_DELAY = 3;
/** How many presses may wait for their tick. */
const MAX_QUEUED = 3;

/** A pickup that is still to be seen on the road. */
export type ShownPickup = Pickup & {
  /** A rival seems to have taken it, and that may still turn out otherwise. */
  faded: boolean;
};

export interface RaceFrame {
  /** Where to draw the car of each slot. */
  places: Point[];
  pickups: ShownPickup[];
  /** The slot that turns out to have been first to an item this driver thought to be theirs. */
  lostTo: number | null;
}

export function createRaceClient(race: Race, send: (command: Command) => void, now: () => number) {
  const me = race.you;
  const drivers = race.cars.filter((car) => !car.bot).map((car) => car.slot);
  const replay = createReplay(race.seed, drivers);
  const clock = createRaceClock(race.tick, now);
  const drawing = createDrawing();
  /** Own inputs that were sent from this screen or confirmed before it, in order. */
  const sent = new Map<number, { tick: number; input: CarInput }>();
  let seq = 0;
  let lastTick = 0;
  /** When each input that still waits for its answer was sent. */
  const waiting = new Map<number, number>();
  /** Pickups that were this driver's on the screen before. */
  const mine = new Set<number>();
  /** Pickups this driver was told another one was first to. */
  const told = new Set<number>();
  let drawnAt = now();

  const ownInputs = (): Map<number, CarInput> => new Map([...sent.values()].map(({ tick, input }) => [tick, input]));
  /** Brings the race up to the clock, also after news has set it back. */
  const catchUp = (): number => {
    const at = clock.read();
    replay.advance(Math.floor(at));
    return at;
  };

  for (const [slot, tick, direction, use] of race.inputs) {
    if (slot !== me) replay.set(slot, tick, { direction, use });
    else {
      sent.set(--seq, { tick, input: { direction, use } });
      lastTick = Math.max(lastTick, tick);
    }
  }
  replay.replace(me, ownInputs(), 0);
  seq = 0;
  for (const [slot, tick] of race.left) replay.set(slot, tick, { direction: 0, leave: true });
  catchUp();

  return {
    get state() {
      return replay.state;
    },
    clock: () => clock.read(),
    /** When the oldest press without an answer was sent. */
    unanswered: (): number | undefined => waiting.values().next().value,

    press(input: CarInput): void {
      const at = Math.floor(catchUp());
      const car = replay.state.cars[me]!;
      if (car.finishTick !== null || car.out) return;
      const tick = Math.max(at + INPUT_DELAY, lastTick + 1);
      if (tick >= at + INPUT_DELAY + MAX_QUEUED) return;
      lastTick = tick;
      sent.set(++seq, { tick, input });
      replay.set(me, tick, input);
      waiting.set(seq, now());
      send({ type: 'input', seq, tick, direction: input.direction, use: input.use === true });
    },

    /** The tick the server applies a press on, or null when it ignores it. */
    ack(number: number, tick: number | null): void {
      waiting.delete(number);
      const entry = sent.get(number);
      if (!entry || tick === entry.tick) return;
      const from = Math.min(entry.tick, tick ?? entry.tick);
      if (tick === null) sent.delete(number);
      else {
        entry.tick = tick;
        lastTick = Math.max(lastTick, tick);
      }
      replay.replace(me, ownInputs(), from);
    },

    /** An input of another driver. */
    input: (slot: number, tick: number, input: CarInput): void => replay.set(slot, tick, input),

    time: (id: number, tick: number): void => clock.answer(id, tick),

    /** Call once per frame of the screen. */
    frame(): RaceFrame {
      const id = clock.due();
      if (id !== undefined) send({ type: 'time', id });
      const at = catchUp();
      const state = replay.state;
      const seconds = Math.min(0.05, (now() - drawnAt) / 1000);
      drawnAt = now();

      let lostTo: number | null = null;
      const pickups: ShownPickup[] = [];
      state.pickups.forEach((pickup, i) => {
        if (mine.has(i) && pickup.owner !== me) {
          mine.delete(i);
          if (pickup.owner !== null && !told.has(i)) {
            told.add(i);
            lostTo = pickup.owner;
          }
        }
        if (pickup.owner === me) mine.add(i);
        else if (pickup.owner === null) pickups.push({ ...pickup, faded: false });
        else if (state.tick < pickup.at + ITEM_WAIT_TICKS) pickups.push({ ...pickup, faded: true });
      });
      return { places: drawing((tick) => replay.places(tick), at, seconds), pickups, lostTo };
    },
  };
}

export type RaceClient = ReturnType<typeof createRaceClient>;
