// Draws a SimState. Reads the state, never changes it.
import { CAR_LENGTH, COIN_LENGTH, LANES, OBSTACLE_LENGTH, TRACK_LENGTH, type Car, type SimState } from './sim.ts';
import { gameText } from './text.ts';
import { OIL_LENGTH, PICKUP_LENGTH, type Item, type Oil } from './versus.ts';

const BOT_COLORS = ['#ffb020', '#7cff6b', '#a98bff'];
/** Track units visible from the bottom to the top of the canvas. */
const VIEW_LENGTH = 100;
const PLAYER_HEIGHT = 0.8;
const FONT = 'system-ui, sans-serif';

export interface Frame {
  width: number;
  height: number;
  color: string;
  /** Large centred text such as the countdown, or null. */
  banner: string | null;
  /** The rest is for versus races. Name above the own car. */
  label?: string;
  /** Looks of the other cars, in the order of `bots`. */
  others?: readonly { color: string; label: string | null }[];
  pickups?: readonly { lane: number; z: number; kind: Item }[];
  oils?: readonly Oil[];
  /** Text in the middle of the status bar, such as the held item. */
  status?: string;
}

/** What is drawn: a whole SimState, or one driver's view of a versus race. */
export type Scene = Pick<SimState, 'car' | 'obstacles' | 'coins' | 'shields' | 'collected' | 'over' | 'place'> & {
  bots: readonly Car[];
};

const ITEM_COLORS: Record<Item, string> = { boost: '#7cff6b', shield: '#96e6ff', oil: '#c86bff' };

export function draw(ctx: CanvasRenderingContext2D, state: Scene, frame: Frame): void {
  const { width, height } = frame;
  const unit = height / VIEW_LENGTH;
  // Lanes keep a usable width on short screens, such as a 16:9 frame on a phone.
  const laneWidth = Math.min(width / (LANES + 0.6), Math.max(unit * 12, 40));
  const roadWidth = laneWidth * LANES;
  const left = (width - roadWidth) / 2;
  const laneCentre = (x: number) => left + (x + 0.5) * laneWidth;
  const screenY = (z: number) => height * PLAYER_HEIGHT - (z - state.car.z) * unit;
  const onScreen = (y: number) => y > -height * 0.1 && y < height * 1.1;

  ctx.fillStyle = '#070714';
  ctx.fillRect(0, 0, width, height);
  drawScenery(ctx, width, height, left, roadWidth, (state.car.z * unit) % 80);

  ctx.fillStyle = '#101028';
  ctx.fillRect(left, 0, roadWidth, height);
  ctx.fillStyle = '#ff2fd0';
  ctx.fillRect(left - 3, 0, 3, height);
  ctx.fillRect(left + roadWidth, 0, 3, height);

  ctx.strokeStyle = 'rgba(120, 190, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([unit * 5, unit * 5]);
  ctx.lineDashOffset = -((state.car.z * unit) % (unit * 10));
  ctx.beginPath();
  for (let lane = 1; lane < LANES; lane++) {
    ctx.moveTo(left + lane * laneWidth, 0);
    ctx.lineTo(left + lane * laneWidth, height);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  const finish = screenY(TRACK_LENGTH);
  if (onScreen(finish)) drawFinishLine(ctx, left, finish, roadWidth);

  for (const coin of state.coins) {
    const y = screenY(coin.z);
    if (coin.taken || !onScreen(y)) continue;
    ctx.fillStyle = '#ffd84a';
    ctx.strokeStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(laneCentre(coin.lane), y, Math.min(laneWidth * 0.18, COIN_LENGTH * unit), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  for (const oil of frame.oils ?? []) {
    const y = screenY(oil.z);
    if (!onScreen(y)) continue;
    ctx.fillStyle = '#2b1248';
    ctx.strokeStyle = ITEM_COLORS.oil;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(laneCentre(oil.lane), y, laneWidth * 0.34, Math.max(5, OIL_LENGTH * unit), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  for (const pickup of frame.pickups ?? []) {
    const y = screenY(pickup.z);
    if (onScreen(y)) drawPickup(ctx, laneCentre(pickup.lane), y, Math.min(laneWidth * 0.26, PICKUP_LENGTH * unit), pickup.kind);
  }

  for (const obstacle of state.obstacles) {
    const y = screenY(obstacle.z);
    if (!onScreen(y)) continue;
    const w = laneWidth * 0.76;
    const h = OBSTACLE_LENGTH * unit;
    const x = laneCentre(obstacle.lane) - w / 2;
    ctx.globalAlpha = obstacle.hit ? 0.3 : 1;
    ctx.fillStyle = '#ff3b5c';
    ctx.fillRect(x, y - h / 2, w, h);
    ctx.fillStyle = '#fff';
    for (let stripe = 0; stripe < 3; stripe++) ctx.fillRect(x + w * (0.1 + stripe * 0.32), y - h / 2, w * 0.14, h);
    ctx.globalAlpha = 1;
  }

  const carWidth = laneWidth * 0.56;
  const carHeight = CAR_LENGTH * unit;
  state.bots.forEach((bot, i) => {
    const y = screenY(bot.z);
    if (!onScreen(y)) return;
    const look = frame.others?.[i];
    drawCar(ctx, laneCentre(bot.x), y, carWidth, carHeight, look?.color ?? BOT_COLORS[i % BOT_COLORS.length]!);
    if (look?.label) drawLabel(ctx, look.label, laneCentre(bot.x), y - carHeight / 2);
  });

  const x = laneCentre(state.car.x);
  const y = screenY(state.car.z);
  const blinking = state.car.slow > 0 && Math.floor(state.car.slow / 6) % 2 === 0;
  ctx.globalAlpha = blinking ? 0.35 : 1;
  drawCar(ctx, x, y, carWidth, carHeight, frame.color);
  ctx.globalAlpha = 1;
  if (frame.label) drawLabel(ctx, frame.label, x, y - carHeight / 2);
  if (state.shields > 0) {
    ctx.strokeStyle = 'rgba(150, 230, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, carWidth * 0.82, carHeight * 0.68, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawHud(ctx, state, width, frame.status);
  if (frame.banner !== null) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(Math.min(width, height) * 0.14)}px ${FONT}`;
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#070714';
    ctx.strokeText(frame.banner, width / 2, height * 0.4, width * 0.94);
    ctx.fillStyle = '#fff';
    ctx.fillText(frame.banner, width / 2, height * 0.4, width * 0.94);
  }
}

function drawScenery(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  left: number,
  roadWidth: number,
  offset: number,
): void {
  ctx.strokeStyle = 'rgba(80, 110, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = offset - 80; y < height; y += 80) {
    ctx.moveTo(0, y);
    ctx.lineTo(left, y);
    ctx.moveTo(left + roadWidth, y);
    ctx.lineTo(width, y);
  }
  for (let x = left - 60; x > 0; x -= 60) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.moveTo(width - x, 0);
    ctx.lineTo(width - x, height);
  }
  ctx.stroke();
}

function drawFinishLine(ctx: CanvasRenderingContext2D, left: number, y: number, width: number): void {
  const size = width / 16;
  for (let column = 0; column < 16; column++) {
    for (let row = 0; row < 2; row++) {
      ctx.fillStyle = (column + row) % 2 === 0 ? '#fff' : '#222';
      ctx.fillRect(left + column * size, y - size + row * size, size, size);
    }
  }
}

function drawCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
): void {
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height / 2, width, height, [width * 0.4, width * 0.4, width * 0.2, width * 0.2]);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(7, 7, 20, 0.75)';
  ctx.fillRect(x - width * 0.32, y - height * 0.18, width * 0.64, height * 0.2);
  ctx.fillRect(x - width * 0.32, y + height * 0.2, width * 0.64, height * 0.12);
}

function drawLabel(ctx: CanvasRenderingContext2D, label: string, x: number, bottom: number): void {
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#070714';
  ctx.strokeText(label, x, bottom - 3);
  ctx.fillStyle = '#fff';
  ctx.fillText(label, x, bottom - 3);
}

function drawPickup(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, kind: Item): void {
  const radius = Math.max(9, size);
  ctx.shadowColor = ITEM_COLORS[kind];
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#070714';
  ctx.strokeStyle = ITEM_COLORS[kind];
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x - radius, y - radius, radius * 2, radius * 2, radius * 0.35);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = ITEM_COLORS[kind];
  ctx.font = `800 ${Math.round(radius * 1.3)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(gameText.items[kind].charAt(0), x, y + 1);
}

function drawHud(ctx: CanvasRenderingContext2D, state: Scene, width: number, status: string | undefined): void {
  const size = Math.round(Math.max(13, Math.min(18, width / 26)));
  const ahead = state.bots.filter((bot) => bot.z > state.car.z).length;
  const place = state.over ? state.place : ahead + 1;
  ctx.fillStyle = 'rgba(7, 7, 20, 0.7)';
  ctx.fillRect(0, 0, width, size * 2.6);
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText(gameText.place(place, state.bots.length + 1), 12, size);
  ctx.textAlign = 'right';
  ctx.fillText(gameText.coins(state.collected), width - 12, size);
  if (status !== undefined || state.shields > 0) {
    ctx.textAlign = 'center';
    ctx.fillText(status ?? gameText.shields(state.shields), width / 2, size);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(12, size * 2, width - 24, 4);
  ctx.fillStyle = '#22e6ff';
  ctx.fillRect(12, size * 2, (width - 24) * Math.min(1, state.car.z / TRACK_LENGTH), 4);
}
