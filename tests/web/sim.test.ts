import { describe, expect, it } from 'vitest';

import {
  createSim,
  simulate,
  stepSim,
  TICK_RATE,
  TRACK_LENGTH,
  type SimState,
  type TimedInput,
} from '../../templates/payment/src/game/sim.ts';

const inputs: TimedInput[] = Array.from({ length: 80 }, (_, i) => ({
  tick: 30 + i * 67,
  direction: i % 3 === 0 ? -1 : 1,
}));

/** A track with only what the test puts on it, and no bots. */
function emptyRoad(upgrades: string[] = []): SimState {
  const state = createSim({ seed: 1, upgrades });
  state.obstacles = [];
  state.coins = [];
  state.bots = [];
  return state;
}

const driveFor = (state: SimState, seconds: number) => {
  for (let i = 0; i < seconds * TICK_RATE; i++) stepSim(state);
};

describe('race simulation', () => {
  it('gives the same result for the same seed and inputs', () => {
    const config = { seed: 42, upgrades: ['grip-1', 'shield-1'] };
    const first = simulate(config, inputs);
    expect(simulate(config, inputs)).toEqual(first);
    expect(simulate({ ...config, seed: 43 }, inputs)).not.toEqual(first);
  });

  it('ends every run between one and three minutes, with and without input', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const run of [simulate({ seed, upgrades: [] }, []), simulate({ seed, upgrades: ['speed-1'] }, inputs)]) {
        expect(run.car.z).toBeGreaterThanOrEqual(TRACK_LENGTH);
        expect(run.tick / TICK_RATE).toBeGreaterThan(60);
        expect(run.tick / TICK_RATE).toBeLessThan(180);
      }
    }
  });

  it('slows the car once per obstacle hit, and ignores obstacles in other lanes', () => {
    const state = emptyRoad();
    state.obstacles = [
      { lane: state.car.lane, z: 40, hit: false },
      { lane: state.car.lane + 1, z: 80, hit: false },
    ];
    driveFor(state, 1.6);
    expect(state.crashes).toBe(1);
    expect(state.car.speed).toBeLessThan(25);
    driveFor(state, 4);
    expect(state.crashes).toBe(1);
  });

  it('spends a shield charge instead of slowing down', () => {
    const state = emptyRoad(['shield-1']);
    state.obstacles = [{ lane: state.car.lane, z: 40, hit: false }];
    driveFor(state, 1.6);
    expect(state).toMatchObject({ crashes: 0, shields: 1 });
    expect(state.car.slow).toBe(0);
  });

  it('counts each coin once, only in the lane the car is in', () => {
    const state = emptyRoad();
    const { lane } = state.car;
    state.coins = [
      { lane, z: 30, taken: false },
      { lane, z: 38, taken: false },
      { lane: lane + 1, z: 46, taken: false },
      { lane: lane + 1, z: 90, taken: false },
    ];
    driveFor(state, 2);
    expect(state.collected).toBe(2);
    stepSim(state, 1);
    driveFor(state, 2);
    expect(state.collected).toBe(3);
  });
});
