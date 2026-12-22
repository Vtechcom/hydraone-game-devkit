// The browser's prediction of a versus race: the same steps as the server, going back a little
// whenever an input turns out to belong to a tick that was already simulated.
import { allDone, createVersus, stepVersus, type CarInput, type VersusState } from '../game/versus.ts';

const SNAPSHOT_EVERY = 30;
const SNAPSHOTS = 6;

export interface Replay {
  readonly state: VersusState;
  set(slot: number, tick: number, input: CarInput): void;
  /** Replaces every input of a driver; nothing before tick `from` has changed. */
  replace(slot: number, inputs: Map<number, CarInput>, from: number): void;
  advance(tick: number): void;
}

export function createReplay(seed: number, drivers: readonly number[]): Replay {
  const inputs = new Map<number, Map<number, CarInput>>(drivers.map((slot) => [slot, new Map()]));
  let state = createVersus(seed, drivers);
  let snapshots: VersusState[] = [];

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
    replace(slot, next, from) {
      inputs.set(slot, next);
      rewind(from);
    },
    advance(tick) {
      while (state.tick < tick && !allDone(state)) {
        stepVersus(state, (slot, at) => inputs.get(slot)?.get(at));
        if (state.tick % SNAPSHOT_EVERY === 0) {
          snapshots.push(structuredClone(state));
          if (snapshots.length > SNAPSHOTS) snapshots.shift();
        }
      }
    },
  };
}
