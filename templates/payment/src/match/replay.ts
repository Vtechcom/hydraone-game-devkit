// The browser's prediction of a versus race: the same steps as the server, going back a little
// whenever an input turns out to belong to a tick that was already simulated.
import type { Point } from './drawing.ts';
import { allDone, createVersus, stepVersus, type CarInput, type VersusState } from '../game/versus.ts';

const SNAPSHOT_EVERY = 30;
const SNAPSHOTS = 6;
/** Ticks of which the places of the cars are kept, for the drawing. */
const HISTORY = 128;

export interface Replay {
  readonly state: VersusState;
  set(slot: number, tick: number, input: CarInput): void;
  /** Replaces every input of a driver; nothing before tick `from` has changed. */
  replace(slot: number, inputs: Map<number, CarInput>, from: number): void;
  advance(tick: number): void;
  /** Where the cars were on a recent tick, as the race stands now; undefined when it is not known. */
  places(tick: number): readonly Point[] | undefined;
}

export function createReplay(seed: number, drivers: readonly number[]): Replay {
  const inputs = new Map<number, Map<number, CarInput>>(drivers.map((slot) => [slot, new Map()]));
  let state = createVersus(seed, drivers);
  let snapshots: VersusState[] = [];
  const history = new Map<number, Point[]>();

  const note = () => {
    history.set(
      state.tick,
      state.cars.map(({ x, z }) => ({ x, z })),
    );
    history.delete(state.tick - HISTORY);
  };
  note();

  function rewind(tick: number): void {
    if (tick > state.tick) return;
    snapshots = snapshots.filter((snapshot) => snapshot.tick < tick);
    const base = snapshots.at(-1);
    state = base ? structuredClone(base) : createVersus(seed, drivers);
  }

  return {
    get state() {
      return state;
    },
    set(slot, tick, input) {
      inputs.get(slot)?.set(tick, input);
      rewind(tick);
    },
    places: (tick) => (tick <= state.tick ? history.get(tick) : undefined),
    replace(slot, next, from) {
      inputs.set(slot, next);
      rewind(from);
    },
    advance(tick) {
      while (state.tick < tick && !allDone(state)) {
        stepVersus(state, (slot, at) => inputs.get(slot)?.get(at));
        note();
        if (state.tick % SNAPSHOT_EVERY === 0) {
          snapshots.push(structuredClone(state));
          if (snapshots.length > SNAPSHOTS) snapshots.shift();
        }
      }
    },
  };
}
