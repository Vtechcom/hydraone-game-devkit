// Where the cars of a versus race are drawn. The simulation runs in whole ticks and is redone when
// news of another driver arrives; what is on screen moves evenly and takes a correction in over a
// few frames instead of jumping. No DOM here, and nothing of it is seen by the rules.
import { CAR_LENGTH } from '../game/sim.ts';

export interface Point {
  /** Lateral position in lane units. */
  x: number;
  /** Distance driven. */
  z: number;
}

/** Where the cars were on a tick, as the race stands now. */
export type Places = (tick: number) => readonly Point[] | undefined;

/** A correction is taken in within this long, in seconds. */
const BLEND = 0.18;
/** A correction across the road moves a car no faster than this, in lanes per second. */
const MAX_SIDEWAYS = 7;
/** Further off than this along the road, after a lost connection, a car is put where it is. */
const SNAP = 1.5 * CAR_LENGTH;

/** Between the two ticks around `at`. The nearest one known stands in for one that is not. */
function placesAt(places: Places, at: number): Point[] | undefined {
  const tick = Math.floor(at);
  const to = places(tick) ?? places(tick - 1);
  if (!to) return undefined;
  const from = places(tick - 1) ?? to;
  const part = at - tick;
  return to.map((point, i) => ({
    x: from[i]!.x + (point.x - from[i]!.x) * part,
    z: from[i]!.z + (point.z - from[i]!.z) * part,
  }));
}

export function createDrawing() {
  let shown: { at: number; places: Point[] } | undefined;
  /** How far each car is drawn from where it is, and how long it has to get there. */
  let offsets: (Point & { left: number })[] = [];

  /**
   * The cars `at` a time in ticks, `seconds` after the frame before. They are drawn one tick
   * behind, so that there is always a tick on both sides.
   */
  return function draw(places: Places, at: number, seconds: number): Point[] {
    const current = placesAt(places, at);
    if (!current) return shown?.places ?? [];
    // What the frame before showed, as it is known now: the difference is a correction.
    const again = shown && placesAt(places, shown.at);
    offsets = current.map((_, i) => {
      const offset = offsets[i] ?? { x: 0, z: 0, left: 0 };
      const was = shown?.places[i];
      const is = again?.[i];
      if (!was || !is || !shown) return offset;
      const x = was.x - is.x;
      const z = was.z - is.z;
      // Nothing changed about the past: what is left of an earlier correction goes on.
      if (Math.abs(x - offset.x) < 1e-9 && Math.abs(z - offset.z) < 1e-9) return offset;
      return { x, z, left: BLEND };
    });
    const drawn = current.map((point, i) => {
      const offset = offsets[i]!;
      if (Math.abs(offset.z) > SNAP) offsets[i] = { x: 0, z: 0, left: 0 };
      else if (offset.left > 0) {
        const part = Math.min(1, seconds / offset.left);
        const sideways = MAX_SIDEWAYS * seconds;
        const x = offset.x - Math.max(-sideways, Math.min(sideways, offset.x * part));
        const z = offset.z - offset.z * part;
        // What the speed limit held back takes a little longer.
        offsets[i] = { x, z, left: x === 0 ? offset.left - seconds : Math.max(offset.left - seconds, seconds) };
      }
      return { x: point.x + offsets[i]!.x, z: point.z + offsets[i]!.z };
    });
    shown = { at, places: drawn };
    return drawn;
  };
}
