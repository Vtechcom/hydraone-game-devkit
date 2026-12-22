// The scenery: a flyover through a city at night. It only scrolls; nothing here can be hit.
import { drawGlow, FONT, picture, pixelRatio } from './art.ts';
import { LANES, TRACK_LENGTH } from './sim.ts';
import { gameText } from './text.ts';

/** Track units visible from the bottom to the top of the canvas. */
const VIEW_LENGTH = 100;
const PLAYER_HEIGHT = 0.8;
/** The road picture repeats after this many track units. */
const PERIOD = 88;
const CITY_CELL = 92;
const CITY_ROWS = 12;
const CITY_HEIGHT = CITY_CELL * CITY_ROWS;

/** Where the things of the race are on the canvas. */
export interface View {
  width: number;
  height: number;
  /** Pixels per track unit and per lane. */
  unit: number;
  lane: number;
  /** Left edge and width of the four lanes. */
  left: number;
  road: number;
  /** Distance driven by the own car. */
  z: number;
  x(lane: number): number;
  y(z: number): number;
}

export function viewOf(width: number, height: number, z: number): View {
  const unit = height / VIEW_LENGTH;
  // Narrow screens keep a strip of city on both sides; short ones keep a usable lane width.
  const lane = Math.min(width / (LANES + 1.1), Math.max(unit * 12, 40));
  const road = lane * LANES;
  const left = (width - road) / 2;
  return {
    width,
    height,
    unit,
    lane,
    left,
    road,
    z,
    x: (l) => left + (l + 0.5) * lane,
    y: (at) => height * PLAYER_HEIGHT - (at - z) * unit,
  };
}

/** A fixed pseudo-random number from 0 to 1 for each `n`, so that scenery does not flicker. */
export const noise = (n: number) => {
  const a = Math.imul(n | 0, 0x9e3779b1) >>> 0;
  return (Math.imul(a ^ (a >>> 15), 0x85ebca77) >>> 0) / 4294967296;
};

/** One block of the city: a building, some with a neon rim, or a small park. */
function block(ctx: CanvasRenderingContext2D, k: number, x: number, y: number): void {
  const w = CITY_CELL * (0.55 + noise(k) * 0.36);
  const h = CITY_CELL * (0.45 + noise(k + 1) * 0.45);
  const kind = noise(k + 3);
  if (kind < 0.12) {
    ctx.fillStyle = '#0a1a1f';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#10302c';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(x + 9 + noise(k + i) * (w - 18), y + 9 + noise(k + i + 40) * (h - 18), 5 + noise(k + i + 80) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  ctx.fillStyle = '#02040c';
  ctx.fillRect(x + 7, y + 9, w, h);
  ctx.fillStyle = ['#0f1532', '#141a3c', '#0c112a', '#181c40'][Math.floor(noise(k + 2) * 4)]!;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(140, 160, 255, 0.16)';
  ctx.fillRect(x, y, w, 2);
  if (kind > 0.88) {
    ctx.strokeStyle = noise(k + 4) > 0.5 ? 'rgba(255, 79, 216, 0.65)' : 'rgba(63, 242, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
    return;
  }
  // A plant room on the roof, and the windows that are still lit.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(x + w * 0.15, y + h * 0.18, w * 0.34, h * 0.3);
  for (let i = 0; i < 12; i++) {
    if (noise(k + 10 + i) > 0.24) continue;
    const hue = noise(k + 30 + i);
    ctx.fillStyle = hue > 0.82 ? 'rgba(255, 95, 210, 0.75)' : hue > 0.4 ? 'rgba(255, 213, 138, 0.75)' : 'rgba(111, 214, 255, 0.7)';
    ctx.fillRect(x + 7 + (i % 4) * (w / 4.3), y + 9 + Math.floor(i / 4) * (h / 3.3), 3, 5);
  }
}

/** Rooftops and streets far below the flyover, seen from above. */
function city(view: View): HTMLCanvasElement {
  const { width, left, road, lane } = view;
  return picture(`city:${Math.round(left)}`, width, CITY_HEIGHT, (ctx) => {
    ctx.fillStyle = '#060918';
    ctx.fillRect(0, 0, width, CITY_HEIGHT);
    for (let row = 0; row < CITY_ROWS; row++) {
      const y = row * CITY_CELL;
      // Every fourth row is a street, with the lights of the traffic on it.
      if (row % 4 === 2) {
        ctx.fillStyle = '#0d1129';
        ctx.fillRect(0, y + 22, width, 44);
        for (let i = 0; i < width / 34; i++) {
          ctx.fillStyle = 'rgba(150, 170, 230, 0.22)';
          ctx.fillRect(i * 34, y + 43, 14, 2);
          if (noise(row * 97 + i) > 0.22) continue;
          ctx.fillStyle = noise(row * 53 + i) > 0.5 ? '#ff5470' : '#dbe9ff';
          ctx.fillRect(i * 34 + 6, y + (noise(row * 53 + i) > 0.5 ? 30 : 54), 5, 3);
        }
        continue;
      }
      // Blocks are counted outwards from the road, so that each side starts with one.
      for (const side of [-1, 1]) {
        const edge = side < 0 ? left - lane * 0.34 : left + road + lane * 0.34;
        for (let column = 0; column * CITY_CELL < width / 2; column++) {
          const k = row * 131 + column * 17 + (side + 1) * 7;
          const shift = (noise(k + 7) - 0.5) * 16;
          const x = side < 0 ? edge - (column + 1) * CITY_CELL + 4 : edge + column * CITY_CELL + 4;
          block(ctx, k, x + (column > 0 ? shift : 0), y + 5 + shift * 0.4);
        }
      }
    }
  });
}

/** One stretch of road with its lane marks, rails and lamps. It joins onto itself. */
function asphalt(view: View, width: number, height: number): HTMLCanvasElement {
  const { lane, road } = view;
  const edge = (width - road) / 2;
  const shoulder = lane * 0.2;
  return picture('road', width, height, (ctx) => {
    ctx.fillStyle = '#2a3154';
    ctx.fillRect(edge - shoulder, 0, road + shoulder * 2, height);
    const surface = ctx.createLinearGradient(edge, 0, edge + road, 0);
    surface.addColorStop(0, '#171d35');
    surface.addColorStop(0.5, '#232b4a');
    surface.addColorStop(1, '#171d35');
    ctx.fillStyle = surface;
    ctx.fillRect(edge, 0, road, height);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.3)';
      ctx.fillRect(edge + noise(i + 500) * road, noise(i) * height, 2, 2 + noise(i + 900) * 6);
    }
    ctx.fillStyle = '#ffb12e';
    ctx.fillRect(edge + 3, 0, 3, height);
    ctx.fillRect(edge + road - 6, 0, 3, height);
    ctx.fillStyle = 'rgba(232, 240, 255, 0.75)';
    const dash = height / 8;
    for (let l = 1; l < LANES; l++) {
      for (let y = 0; y < height; y += dash) ctx.fillRect(edge + l * lane - 1.5, y, 3, dash * 0.42);
    }
    // Sodium lamps light the road in turns, left and right.
    for (const [at, side] of [[0.25, -1], [0.75, 1]] as const) {
      const lampX = side < 0 ? edge - shoulder : edge + road + shoulder;
      const lampY = height * at;
      ctx.globalCompositeOperation = 'lighter';
      const pool = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, height * 0.25);
      pool.addColorStop(0, 'rgba(255, 158, 46, 0.3)');
      pool.addColorStop(1, 'rgba(255, 158, 46, 0)');
      ctx.fillStyle = pool;
      ctx.fillRect(0, lampY - height * 0.25, width, height * 0.5);
      ctx.globalCompositeOperation = 'source-over';
    }
    // Guard rails and their posts.
    for (const rail of [edge - shoulder, edge + road + shoulder]) {
      ctx.fillStyle = '#7d87ad';
      ctx.fillRect(rail - 2, 0, 4, height);
      ctx.fillStyle = '#d6ddf5';
      for (let y = 0; y < height; y += height / 16) ctx.fillRect(rail - 4, y, 8, 3);
    }
    for (const [at, side] of [[0.25, -1], [0.75, 1]] as const) {
      const rail = side < 0 ? edge - shoulder : edge + road + shoulder;
      const y = height * at;
      ctx.fillStyle = '#525c85';
      ctx.fillRect(Math.min(rail, rail - side * 14), y - 2, 14, 4);
      ctx.fillStyle = '#ffd08a';
      ctx.beginPath();
      ctx.roundRect(rail - side * 14 - 5, y - 4, 10, 8, 3);
      ctx.fill();
      drawGlow(ctx, rail - side * 14, y, 16, '255, 176, 60');
    }
  });
}

/**
 * Draws the city and the road as they are when the own car is at `view.z`. This covers the whole
 * canvas, and is most of what a frame costs: pictures are kept on whole device pixels, so that a
 * phone without a graphics chip only has to copy them.
 */
export function drawRoad(ctx: CanvasRenderingContext2D, view: View): void {
  const { width, height, unit, lane, road, left, z } = view;
  const ratio = pixelRatio();
  const snap = (value: number) => Math.round(value * ratio) / ratio;

  const tile = city(view);
  // Only the strips beside the rails show the city; a little more, for the shake of a crash.
  const strip = snap(left - lane * 0.2 + 12);
  const other = snap(left + road + lane * 0.2 - 12);
  // It is far below, so it passes more slowly than the road.
  for (let y = snap(((z * unit * 0.6) % CITY_HEIGHT) - CITY_HEIGHT); y < height; y += CITY_HEIGHT) {
    for (const [x, w] of [[0, strip], [other, snap(width - other)]] as const) {
      if (w > 0) ctx.drawImage(tile, x * ratio, 0, w * ratio, CITY_HEIGHT * ratio, x, y, w, CITY_HEIGHT);
    }
  }

  const period = snap(PERIOD * unit);
  const margin = snap(lane * 0.2 + 24);
  const full = snap(road + margin * 2);
  const surface = asphalt(view, full, period);
  const x = snap(left - margin);
  for (let y = snap(((z * unit) % period) - period); y < height; y += period) {
    ctx.drawImage(surface, x, y, full, period);
  }
}

/** Distances painted on the road, and the chequered finish line. */
export function drawMarkings(ctx: CanvasRenderingContext2D, view: View): void {
  const { height, lane, road, left, unit } = view;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(232, 240, 255, 0.4)';
  for (let remaining = 600; remaining < TRACK_LENGTH; remaining += 600) {
    const y = view.y(TRACK_LENGTH - remaining);
    if (y < -height * 0.2 || y > height * 1.2) continue;
    ctx.save();
    ctx.translate(left + road / 2, y);
    // Tall letters, as road paint has them.
    ctx.scale(1, 2.2);
    ctx.font = `600 ${Math.round(lane * 0.42)}px ${FONT}`;
    ctx.fillText(gameText.metres(remaining), 0, 0);
    ctx.restore();
  }

  const finish = view.y(TRACK_LENGTH);
  if (finish < -height * 0.5 || finish > height * 1.2) return;
  const size = road / 16;
  for (let i = 0; i < 32; i++) {
    const column = i % 16;
    const row = Math.floor(i / 16);
    ctx.fillStyle = (column + row) % 2 ? '#10121c' : '#f4f6ff';
    ctx.fillRect(left + column * size, finish - size + row * size, size, size);
  }
  ctx.save();
  ctx.translate(left + road / 2, finish - size - unit * 6);
  ctx.scale(1, 1.8);
  ctx.fillStyle = '#f4f6ff';
  ctx.font = `italic 800 ${Math.round(lane * 0.62)}px ${FONT}`;
  ctx.fillText(gameText.finishLine, 0, 0);
  ctx.restore();
}

/** Lines of light rushing past beside the road. `speed` runs from 0 to 1. */
export function drawStreaks(ctx: CanvasRenderingContext2D, view: View, speed: number): void {
  const { height, width, lane, road, left, unit, z } = view;
  if (speed <= 0.35) return;
  ctx.fillStyle = `rgba(160, 205, 255, ${0.2 * speed})`;
  for (let i = 0; i < 22; i++) {
    const reach = lane * 0.4 + noise(i) * lane * 1.6;
    const x = i % 2 ? left - reach : left + road + reach;
    if (x < 0 || x > width) continue;
    const y = ((noise(i + 9) * height + z * unit * 1.5) % (height + 120)) - 120;
    ctx.fillRect(x, y, 2, 100 * speed * speed);
  }
}
