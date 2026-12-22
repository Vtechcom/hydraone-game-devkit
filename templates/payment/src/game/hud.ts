// What is written over the race: highway signs, the route to the finish, the race order of a
// versus race, name tags and the large banner.
import { drawCoin, FONT, ITEM_COLORS, paintItemIcon } from './art.ts';
import type { View } from './road.ts';
import { TRACK_LENGTH } from './sim.ts';
import { gameText } from './text.ts';
import type { Item } from './versus.ts';

const SIGN = '#0b6b47';
const SIGN_EDGE = '#eafff5';
const NIGHT = 'rgba(7, 10, 26, 0.82)';

/** One line of the race order. */
export interface BoardRow {
  place: number;
  name: string;
  color: string;
  you: boolean;
  /** Metres ahead of the own car, negative when behind; null once that car has finished. */
  gap: number | null;
}

export interface Status {
  place: number;
  cars: number;
  coins: number;
  /** The held item, or the shields left. */
  item: Item | null;
  text: string | null;
  /** Every car on the route to the finish; the own one last, so that it is drawn on top. */
  route: readonly { z: number; color: string; you: boolean }[];
  board: readonly BoardRow[] | undefined;
}

export interface Tag {
  lane: number;
  z: number;
  text: string;
  color: string;
  you: boolean;
}

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** A green highway sign with its white inner rim. */
function sign(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  box(ctx, x, y, w, h, 7, SIGN);
  ctx.strokeStyle = SIGN_EDGE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x + 2.5, y + 2.5, w - 5, h - 5, 5);
  ctx.stroke();
}

/** Cuts `text` so that it is at most `width` pixels wide in the current font. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  const letters = Array.from(text);
  while (letters.length > 1 && ctx.measureText(`${letters.join('')}…`).width > width) letters.pop();
  return `${letters.join('')}…`;
}

const sizeOf = ({ width, height }: View) => Math.round(Math.max(12, Math.min(26, width / 24, height / 18)));
/** A frame as short as 16:9 on a phone held upright: everything gets smaller. */
const compact = ({ height }: View) => height < 300;

/** Draws the top of the screen and returns how far down it reaches. */
export function drawStatus(ctx: CanvasRenderingContext2D, view: View, status: Status): number {
  const { width, height, left } = view;
  const s = sizeOf(view);
  const h = Math.round(s * 2.3);
  const sideWidth = Math.round(s * 4.8);
  const middle = 8 + h / 2;
  ctx.textBaseline = 'middle';

  sign(ctx, 8, 8, sideWidth, h);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.font = `italic 800 ${Math.round(s * 2)}px ${FONT}`;
  const rank = String(status.place);
  ctx.fillText(rank, 17, middle + 1);
  const after = 17 + ctx.measureText(rank).width + 4;
  ctx.font = `800 ${Math.round(s * 0.9)}px ${FONT}`;
  ctx.fillText(gameText.ordinalSuffix(status.place), after, middle - s * 0.4);
  ctx.font = `600 ${Math.round(s * 0.85)}px ${FONT}`;
  ctx.fillText(gameText.ofCars(status.cars), after, middle + s * 0.48);

  sign(ctx, width - 8 - sideWidth, 8, sideWidth, h);
  drawCoin(ctx, width - 8 - sideWidth + s * 1.3, middle, s * 0.6);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'right';
  ctx.font = `italic 800 ${Math.round(s * 1.8)}px ${FONT}`;
  ctx.fillText(String(status.coins), width - 18, middle + 1);

  if (status.text !== null) {
    ctx.font = `800 ${Math.round(s * 1.1)}px ${FONT}`;
    const color = status.item ? ITEM_COLORS[status.item] : '#fff';
    const textWidth = ctx.measureText(status.text).width;
    const w = textWidth + s * 2.6;
    box(ctx, width / 2 - w / 2, 8 + h * 0.15, w, h * 0.7, h * 0.35, NIGHT);
    ctx.save();
    ctx.translate(width / 2 - w / 2 + s * 1.1, middle);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    if (status.item) paintItemIcon(ctx, status.item, s * 0.62);
    ctx.restore();
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(status.text, width / 2 - w / 2 + s * 1.9, middle + 1);
  }

  let bottom = 8 + h;
  // The race order stands beside the road when there is room, else in one row under the signs.
  // A short frame cannot spare that row, but its road leaves wide margins.
  const beside = status.board !== undefined && left >= (compact(view) ? 90 : 190);
  if (status.board && beside) drawBoardColumn(ctx, view, status.board, bottom + 6);
  else if (status.board) bottom = drawBoardRow(ctx, view, status.board, bottom + 6);
  // The list already says who is where, and there is no room for both.
  if (beside && compact(view)) return bottom;

  const x = beside ? width - 17 : 9;
  const top = bottom + 12;
  const end = height * 0.58;
  if (end - top < 40) return bottom;
  box(ctx, x, top - 6, 8, end - top + 12, 4, NIGHT);
  ctx.strokeStyle = 'rgba(234, 255, 245, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // A chequered flag marks the far end.
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i === 1 || i === 2 ? '#10121c' : '#fff';
    ctx.fillRect(x + (i % 2) * 4, top - 6 + Math.floor(i / 2) * 4, 4, 4);
  }
  for (const car of status.route) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(x + 4, end - (end - top - 6) * Math.min(1, car.z / TRACK_LENGTH), car.you ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (!car.you) continue;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  return bottom;
}

const gapText = (row: BoardRow) =>
  row.gap === null ? gameText.done : row.you ? '' : gameText.metres(row.gap > 0 ? `+${row.gap}` : String(row.gap));

/** The race order as a list, for screens with room beside the road. */
function drawBoardColumn(ctx: CanvasRenderingContext2D, view: View, board: readonly BoardRow[], top: number): void {
  const small = compact(view);
  const width = Math.min(230, view.left - (small ? 16 : 36));
  const row = small ? 19 : 28;
  const height = row - (small ? 2 : 4);
  board.forEach((entry, i) => {
    const y = top + i * row;
    const middle = y + height / 2 + 1;
    box(ctx, 8, y, width, height, 6, entry.you ? '#f4f6ff' : NIGHT);
    box(ctx, 11, middle - 8, 15, 15, 4, entry.color);
    ctx.fillStyle = '#070a1a';
    ctx.textAlign = 'center';
    ctx.font = `800 13px ${FONT}`;
    ctx.fillText(String(entry.place), 18.5, middle);
    ctx.fillStyle = entry.you ? '#070a1a' : '#fff';
    ctx.textAlign = 'right';
    ctx.font = `600 ${small ? 13 : 15}px ${FONT}`;
    // A narrow list keeps the names.
    const gap = width < 130 ? '' : gapText(entry);
    ctx.fillText(gap, width, middle);
    ctx.textAlign = 'left';
    ctx.font = `800 ${small ? 13 : 16}px ${FONT}`;
    ctx.fillText(fit(ctx, entry.name, width - 30 - (gap ? 48 : 0)), 31, middle);
  });
}

/** The race order in one row, for narrow screens. */
function drawBoardRow(ctx: CanvasRenderingContext2D, view: View, board: readonly BoardRow[], top: number): number {
  const gap = 4;
  const width = (view.width - 16 - gap * (board.length - 1)) / board.length;
  const height = 22;
  board.forEach((entry, i) => {
    const x = 8 + i * (width + gap);
    box(ctx, x, top, width, height, 6, entry.you ? '#f4f6ff' : NIGHT);
    box(ctx, x + 3, top + 3, 16, 16, 4, entry.color);
    ctx.fillStyle = '#070a1a';
    ctx.textAlign = 'center';
    ctx.font = `800 14px ${FONT}`;
    ctx.fillText(String(entry.place), x + 11, top + 12);
    ctx.fillStyle = entry.you ? '#070a1a' : '#fff';
    ctx.textAlign = 'left';
    ctx.font = `800 14px ${FONT}`;
    ctx.fillText(fit(ctx, entry.name, width - 26), x + 23, top + 12);
  });
  return top + height;
}

/**
 * Name tags over the cars of a versus race. A car that is off the screen keeps its tag at the
 * edge of its lane, with how far away it is.
 */
export function drawTags(
  ctx: CanvasRenderingContext2D,
  view: View,
  tags: readonly Tag[],
  carHeight: number,
  top: number,
  bottom: number,
): void {
  const height = 18;
  const placed: { x: number; y: number; w: number }[] = [];
  const free = (x: number, y: number, w: number) =>
    !placed.some((other) => Math.abs(other.x - x) < (other.w + w) / 2 && Math.abs(other.y - y) < height);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  // The own tag first, then the nearest cars: they keep their place when tags would cover each other.
  const ordered = [...tags].sort((a, b) => Number(b.you) - Number(a.you) || Math.abs(a.z - view.z) - Math.abs(b.z - view.z));
  for (const tag of ordered) {
    const carY = view.y(tag.z);
    const ahead = carY + carHeight / 2 < top;
    const behind = carY - carHeight / 2 > bottom;
    ctx.font = `800 14px ${FONT}`;
    const distance = ahead || behind ? `  ${gameText.metres(String(Math.round(Math.abs(tag.z - view.z))))}` : '';
    // Wide enough for a name of full length and its distance, but not on a tiny frame.
    const room = compact(view) ? view.lane * 1.3 : Math.max(view.lane * 1.8, 150);
    const label = fit(ctx, tag.text, room - 16 - ctx.measureText(distance).width) + distance;
    const w = ctx.measureText(label).width + (ahead || behind ? 26 : 12);
    const x = Math.max(w / 2 + 2, Math.min(view.width - w / 2 - 2, view.x(tag.lane)));
    let y = ahead ? top + 14 : behind ? bottom - 12 : Math.max(top + 14, carY - carHeight / 2 - 11);
    const step = ahead ? height + 2 : -(height + 2);
    for (let tries = 0; tries < 4 && !free(x, y, w); tries++) y += step;
    placed.push({ x, y, w });

    box(ctx, x - w / 2, y - height / 2, w, height, 5, tag.you ? '#f4f6ff' : NIGHT);
    ctx.fillStyle = tag.color;
    if (ahead || behind) {
      const tip = ahead ? -5 : 5;
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + 11, y + tip);
      ctx.lineTo(x - w / 2 + 6, y - tip);
      ctx.lineTo(x - w / 2 + 16, y - tip);
      ctx.fill();
    } else {
      ctx.fillRect(x - w / 2 + 2, y + height / 2 - 3, w - 4, 2);
    }
    ctx.fillStyle = tag.you ? '#070a1a' : '#fff';
    ctx.fillText(label, x - w / 2 + (ahead || behind ? 20 : 6), y + 0.5);
  }
}

/** The countdown, "Finish!" and the like. */
export function drawBanner(ctx: CanvasRenderingContext2D, view: View, banner: string): void {
  const { width, height } = view;
  const short = banner.length <= 3;
  const size = Math.round(Math.min(width, height) * (short ? 0.3 : 0.13));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `italic 800 ${size}px ${FONT}`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(6, size * 0.14);
  ctx.strokeStyle = '#070a1a';
  ctx.strokeText(banner, width / 2, height * 0.38, width * 0.94);
  ctx.fillStyle = banner === gameText.go ? '#5dff9b' : short ? '#ffb12e' : '#fff';
  ctx.fillText(banner, width / 2, height * 0.38, width * 0.94);
}
