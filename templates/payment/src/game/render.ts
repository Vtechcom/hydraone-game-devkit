// Draws a SimState. Reads the state, never changes it.
import { calm, drawBarrier, drawCar, drawCoin, drawFlame, drawGlow, drawLights, drawOil, drawPickup, ITEM_COLORS } from './art.ts';
import { updateEffects } from './effects.ts';
import { drawBanner, drawStatus, drawTags, type BoardRow, type Tag } from './hud.ts';
import { drawMarkings, drawRoad, drawStreaks, viewOf, type View } from './road.ts';
import { CAR_LENGTH, COIN_LENGTH, OBSTACLE_LENGTH, TOP_SPEED, type Car, type SimState } from './sim.ts';
import { RIVAL_COLORS } from './skins.ts';
import { gameText } from './text.ts';
import { ITEMS, OIL_LENGTH, PICKUP_LENGTH, type HeldItem, type Item, type Oil } from './versus.ts';

export type { BoardRow };

export interface Frame {
  width: number;
  height: number;
  color: string;
  /** Large centred text such as the countdown, or null. */
  banner: string | null;
  /** The rest is for versus races. Name tag of the own car. */
  label?: string;
  /** Looks of the other cars, in the order of `bots`. */
  others?: readonly { color: string; label: string | null }[];
  /** The race order, best first. */
  board?: readonly BoardRow[];
  pickups?: readonly { lane: number; z: number; kind: Item; faded?: boolean }[];
  oils?: readonly Oil[];
  /** The items of the own car, open or on their way. Set in versus races only. */
  held?: readonly HeldItem[];
  /** A line to say over the own car, once. */
  notice?: string | null;
  /** The speed that counts as flat out. Unset: that of single runs. */
  topSpeed?: number;
  /** Own speed, to be written beside the road, or null. */
  speed?: number | null;
  /** The level of speed the race has reached. */
  level?: number;
  /** Height at the bottom that buttons over the race cover. */
  buttons?: number;
}

/** A car as drawn. `boost` is set in versus races only. */
export type SceneCar = Car & { boost?: number };

/** What is drawn: a whole SimState, or one driver's view of a versus race. */
export type Scene = Pick<SimState, 'obstacles' | 'coins' | 'shields' | 'collected' | 'over' | 'place'> & {
  car: SceneCar;
  bots: readonly SceneCar[];
};

/** Car art is narrower than a lane; the race rules decide what touches what. */
const CAR_WIDTH = 0.52;

export function draw(ctx: CanvasRenderingContext2D, state: Scene, frame: Frame): void {
  // The host page can fold the game away: there is then nothing to draw on.
  if (frame.width <= 0 || frame.height <= 0) return;
  const view = viewOf(frame.width, frame.height, state.car.z);
  const time = performance.now() / 1000;
  const speed = Math.min(1, state.car.speed / (frame.topSpeed ?? TOP_SPEED));

  const effects = updateEffects(ctx.canvas, {
    car: state.car,
    bots: state.bots,
    collected: state.collected,
    shields: state.shields,
    held: frame.held ?? [],
    banner: frame.banner,
    notice: frame.notice ?? null,
    level: frame.level ?? 0,
    speed,
  });

  // The road covers everything, except along the edges while the picture shakes.
  if (effects.shake.x !== 0 || effects.shake.y !== 0) {
    ctx.fillStyle = '#060918';
    ctx.fillRect(0, 0, frame.width, frame.height);
  }
  ctx.save();
  ctx.translate(effects.shake.x, effects.shake.y);
  drawRoad(ctx, view);
  drawStreaks(ctx, view, (state.car.boost ?? 0) > 0 ? 1.4 : speed);
  drawMarkings(ctx, view);
  drawThings(ctx, view, state, frame, time);
  drawCars(ctx, view, state, frame, speed, time);
  ctx.restore();
  effects.draw(ctx, view);
  drawHud(ctx, view, state, frame, time, effects.faster);
  effects.drawLines(ctx, view);
  if (frame.banner !== null) drawBanner(ctx, view, frame.banner);
}

/** Coins, oil, items and barriers: everything that lies on the road. */
function drawThings(ctx: CanvasRenderingContext2D, view: View, state: Scene, frame: Frame, time: number): void {
  const { lane, unit, height } = view;
  const onScreen = (y: number) => y > -height * 0.1 && y < height * 1.1;

  const coinRadius = Math.min(lane * 0.17, COIN_LENGTH * unit);
  for (const coin of state.coins) {
    const y = view.y(coin.z);
    if (coin.taken || !onScreen(y)) continue;
    drawGlow(ctx, view.x(coin.lane), y, coinRadius * 2.2, '255, 190, 50');
    drawCoin(ctx, view.x(coin.lane), y, coinRadius, Math.abs(Math.cos(time * 3.5 + coin.z * 0.2)));
  }
  for (const oil of frame.oils ?? []) {
    const y = view.y(oil.z);
    if (onScreen(y)) drawOil(ctx, view.x(oil.lane), y, lane * 0.7, Math.max(6, OIL_LENGTH * unit));
  }
  for (const pickup of frame.pickups ?? []) {
    const y = view.y(pickup.z);
    const radius = Math.max(10, Math.min(lane * 0.26, PICKUP_LENGTH * unit));
    if (!onScreen(y)) continue;
    ctx.globalAlpha = pickup.faded ? 0.3 : 1;
    drawPickup(ctx, view.x(pickup.lane), y, radius, pickup.kind);
    ctx.globalAlpha = 1;
  }
  for (const obstacle of state.obstacles) {
    const y = view.y(obstacle.z);
    if (!onScreen(y)) continue;
    ctx.save();
    ctx.translate(view.x(obstacle.lane), y);
    // A barrier that was run into stays, knocked aside and unlit.
    ctx.globalAlpha = obstacle.hit ? 0.4 : 1;
    if (obstacle.hit) ctx.rotate(0.3);
    const lit = !obstacle.hit && (calm() || Math.floor(time * 2.5 + obstacle.z) % 2 === 0);
    drawBarrier(ctx, 0, 0, lane * 0.76, OBSTACLE_LENGTH * unit, lit);
    ctx.restore();
  }
}

function drawCars(
  ctx: CanvasRenderingContext2D,
  view: View,
  state: Scene,
  frame: Frame,
  speed: number,
  time: number,
): void {
  const { lane, unit, height } = view;
  const h = CAR_LENGTH * unit;
  // Never so wide that the car stops looking like one, as happens on wide screens.
  const w = Math.min(lane * CAR_WIDTH, h * 0.66);

  state.bots.forEach((bot, i) => {
    const y = view.y(bot.z);
    if (y < -h * 2 || y > height + h * 2) return;
    if ((bot.boost ?? 0) > 0) drawFlame(ctx, view.x(bot.x), y, w, h, time);
    drawLights(ctx, view.x(bot.x), y, w, h, Math.min(1, bot.speed / (frame.topSpeed ?? TOP_SPEED)));
    drawCar(ctx, view.x(bot.x), y, w, h, rivalColor(frame, i));
  });

  const { car } = state;
  const x = view.x(car.x);
  const y = view.y(car.z);
  if ((car.boost ?? 0) > 0) drawFlame(ctx, x, y, w, h, time);
  drawLights(ctx, x, y, w, h, speed);
  // A ring on the road marks the own car.
  ctx.strokeStyle = frame.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + h * 0.04, w * 0.84, h * 0.66, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Just crashed: the car blinks, or only fades when less motion was asked for.
  ctx.globalAlpha = car.slow > 0 && (calm() || Math.floor(car.slow / 6) % 2 === 0) ? 0.45 : 1;
  drawCar(ctx, x, y, w, h, frame.color);
  ctx.globalAlpha = 1;
  if (state.shields > 0) {
    ctx.strokeStyle = ITEM_COLORS.shield;
    ctx.fillStyle = 'rgba(127, 220, 255, 0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.95, h * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

const rivalColor = (frame: Frame, i: number) => frame.others?.[i]?.color ?? RIVAL_COLORS[i % RIVAL_COLORS.length]!;

function drawHud(
  ctx: CanvasRenderingContext2D,
  view: View,
  state: Scene,
  frame: Frame,
  time: number,
  faster: boolean,
): void {
  const ahead = state.bots.filter((bot) => bot.z > state.car.z).length;
  // A versus race shows a place per kind of item; a single run only counts its shields.
  const item = frame.held === undefined && state.shields > 0 ? 'shield' : null;
  const itemText = item === null ? null : gameText.shields(state.shields);
  // One place per kind: a second item of a kind spins on top of the one already open.
  const slots = frame.held && [...new Set(frame.held.map((held) => held.kind))].map((kind) => ({
    kind,
    open: frame.held!.some((held) => held.kind === kind && held.open),
    spinning: frame.held!.some((held) => held.kind === kind && !held.open),
  }));
  const bottom = drawStatus(ctx, view, {
    place: frame.board?.find((row) => row.you)?.place ?? (state.over ? state.place : ahead + 1),
    cars: frame.board?.length ?? state.bots.length + 1,
    coins: state.collected,
    item,
    text: itemText,
    slots,
    // The reel of a taken item: it shows every item in turn and says nothing of which one it is.
    reel: { item: ITEMS[Math.floor(time * 9) % ITEMS.length]!, turned: (time * 9) % 1 },
    speed: frame.speed == null ? null : { value: frame.speed, faster },
    board: frame.board,
    route: [
      ...state.bots.map((bot, i) => ({ z: bot.z, color: rivalColor(frame, i), you: false })),
      { z: state.car.z, color: frame.color, you: true },
    ],
  });

  if (frame.label === undefined) return;
  const tags: Tag[] = [{ lane: state.car.x, z: state.car.z, text: frame.label, color: frame.color, you: true }];
  state.bots.forEach((bot, i) => {
    const label = frame.others?.[i]?.label;
    if (label) tags.push({ lane: bot.x, z: bot.z, text: label, color: rivalColor(frame, i), you: false });
  });
  drawTags(ctx, view, tags, CAR_LENGTH * view.unit, bottom, view.height - (frame.buttons ?? 0));
}
