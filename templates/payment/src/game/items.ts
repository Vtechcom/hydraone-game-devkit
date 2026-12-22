// The pictures of the shop, the garage and the packs, one per id of hydraone.json.
import { drawCar, drawCoin, drawGlow, pixelRatio } from './art.ts';
import { DEFAULT_SKIN_COLOR, SKIN_COLORS } from './skins.ts';

/** Size of a picture in CSS pixels. */
const WIDTH = 64;
const HEIGHT = 80;

/** A turbo dial with the needle near the end. */
function speed(ctx: CanvasRenderingContext2D): void {
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  for (const [from, to, color] of [[0.75, 1.75, '#3a457c'], [1.75, 2.25, '#ff4d6d']] as const) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(32, 44, 22, from * Math.PI, to * Math.PI);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffb12e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(32, 44);
  ctx.lineTo(46, 34);
  ctx.stroke();
  ctx.fillStyle = '#f2f5ff';
  ctx.beginPath();
  ctx.arc(32, 44, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function tyre(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#05060b';
  ctx.strokeStyle = '#8791b5';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(32, 40, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Tread.
  ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(32 + Math.cos(angle) * 19, 40 + Math.sin(angle) * 19);
    ctx.lineTo(32 + Math.cos(angle + 0.2) * 24, 40 + Math.sin(angle + 0.2) * 24);
    ctx.stroke();
  }
  ctx.fillStyle = '#d6ddf5';
  ctx.beginPath();
  ctx.arc(32, 40, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#05060b';
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(32 + Math.cos(angle) * 7.5, 40 + Math.sin(angle) * 7.5, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function shield(ctx: CanvasRenderingContext2D): void {
  drawGlow(ctx, 32, 40, 30, '127, 220, 255');
  ctx.beginPath();
  ctx.moveTo(32, 14);
  ctx.lineTo(54, 23);
  ctx.quadraticCurveTo(53, 55, 32, 68);
  ctx.quadraticCurveTo(11, 55, 10, 23);
  ctx.closePath();
  ctx.fillStyle = '#11315a';
  ctx.fill();
  ctx.strokeStyle = '#7fdcff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(22, 39);
  ctx.lineTo(29, 47);
  ctx.lineTo(43, 31);
  ctx.stroke();
}

/** A chequered flag, for a pack of runs. */
function flag(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#d6ddf5';
  ctx.fillRect(11, 14, 4, 56);
  for (let column = 0; column < 5; column++) {
    for (let row = 0; row < 4; row++) {
      ctx.fillStyle = (column + row) % 2 ? '#05060b' : '#f2f5ff';
      // Each column hangs a little lower or higher, so that the cloth waves.
      ctx.fillRect(15 + column * 8, 16 + row * 8 + Math.round(Math.sin(column * 1.3) * 3), 8, 8);
    }
  }
}

function coins(ctx: CanvasRenderingContext2D): void {
  for (const [x, y, r] of [[22, 52, 13], [42, 54, 13], [33, 33, 17]] as const) {
    drawGlow(ctx, x, y, r * 1.6, '255, 190, 50');
    drawCoin(ctx, x, y, r);
  }
}

/** Anything the game has no picture for yet. */
function crate(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#3a457c';
  ctx.beginPath();
  ctx.roundRect(12, 20, 40, 40, 6);
  ctx.fill();
  ctx.strokeStyle = '#d6ddf5';
  ctx.lineWidth = 3;
  ctx.strokeRect(19, 27, 26, 26);
}

const PICTURES: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  'speed-1': speed,
  'grip-1': tyre,
  'shield-1': shield,
  turns: flag,
  coins,
};

export function itemArt(id: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const ratio = pixelRatio();
  canvas.width = WIDTH * ratio;
  canvas.height = HEIGHT * ratio;
  canvas.style.width = `${WIDTH}px`;
  canvas.style.height = `${HEIGHT}px`;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(ratio, ratio);
  const color = id === 'default' ? DEFAULT_SKIN_COLOR : SKIN_COLORS[id];
  if (color !== undefined) drawCar(ctx, WIDTH / 2, HEIGHT / 2, 34, 62, color);
  else (PICTURES[id] ?? crate)(ctx);
  return canvas;
}
