// The clock of a running race on a driver's side, set by the server's. It starts from the tick the
// race came with, asks how far the race is, and takes the answer with the shortest round trip. It
// only runs a little faster or slower to get there: it never jumps and never goes back.
import { TICK_RATE } from '../game/sim.ts';

/** The first questions come quickly, later ones only keep the clock in step. */
const FIRST_ASKS = 5;
const FIRST_EVERY_MS = 200;
const EVERY_MS = 3_000;
/** Answers that are looked at to find the quickest one. */
const SAMPLES = 8;
/** How much faster or slower than real time the clock may run while it is corrected. */
const DRIFT = 0.25;

export function createRaceClock(tick: number, now: () => number) {
  const startedAt = now() - (tick * 1000) / TICK_RATE;
  /** Ticks since the start by this page alone. */
  const own = () => ((now() - startedAt) * TICK_RATE) / 1000;
  let offset = 0;
  let target = 0;
  let last = own();
  let samples: { trip: number; offset: number }[] = [];
  const asked = new Map<number, number>();
  let asks = 0;
  let nextAsk = now();

  return {
    /** Ticks and parts of one since the start of the race. */
    read(): number {
      const at = own();
      const most = (at - last) * DRIFT;
      last = at;
      offset += Math.max(-most, Math.min(most, target - offset));
      return at + offset;
    },
    /** The number of the next question, when one is due. */
    due(): number | undefined {
      if (now() < nextAsk) return undefined;
      asks++;
      nextAsk = now() + (asks < FIRST_ASKS ? FIRST_EVERY_MS : EVERY_MS);
      asked.set(asks, now());
      asked.delete(asks - SAMPLES);
      return asks;
    },
    /** `tick` is how far the race was when the server read question `id`. */
    answer(id: number, tick: number): void {
      const sentAt = asked.get(id);
      if (sentAt === undefined) return;
      asked.delete(id);
      const trip = now() - sentAt;
      samples = [...samples, { trip, offset: tick + (trip / 2) * (TICK_RATE / 1000) - own() }].slice(-SAMPLES);
      target = samples.reduce((best, sample) => (sample.trip < best.trip ? sample : best)).offset;
    },
  };
}
