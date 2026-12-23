// The things of the game, drawn in code: change a paint function to change how something looks.
// Sizes come from the caller, and the race rules do not depend on anything here.
import type { Item } from './versus.ts';

export const FONT = '"Barlow Condensed", "Roboto Condensed", "Arial Narrow", system-ui, sans-serif';
export const ITEM_COLORS: Record<Item, string> = { boost: '#5dff9b', shield: '#7fdcff', oil: '#c58bff' };

// Text on a canvas does not always make the browser fetch a web font by itself.
void document.fonts?.load(`600 16px ${FONT}`);
void document.fonts?.load(`italic 800 16px ${FONT}`);

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
/** The player asked for less motion: no shake, no flashing. */
export const calm = () => reducedMotion?.matches === true;

/** Above 2 device pixels per CSS pixel a phone only draws more slowly. */
export const pixelRatio = () => Math.min(2, window.devicePixelRatio || 1);

const cache = new Map<string, HTMLCanvasElement>();

/** A picture of `width` × `height` CSS pixels, painted once and then reused on every frame. */
export function picture(
  key: string,
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
  const ratio = pixelRatio();
  const id = `${key}:${Math.round(width)}x${Math.round(height)}@${ratio}`;
  let canvas = cache.get(id);
  if (!canvas) {
    // Sizes only change with the window: start over rather than keep the old ones.
    if (cache.size > 120) cache.clear();
    canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    const ctx = canvas.getContext('2d')!;
    ctx.scale(ratio, ratio);
    paint(ctx);
    cache.set(id, canvas);
  }
  return canvas;
}

/** A soft round light of `color` (as `r, g, b`). */
export function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string): void {
  const image = picture(`glow:${color}`, radius * 2, radius * 2, (paint) => {
    const light = paint.createRadialGradient(radius, radius, 0, radius, radius, radius);
    light.addColorStop(0, `rgba(${color}, 0.75)`);
    light.addColorStop(1, `rgba(${color}, 0)`);
    paint.fillStyle = light;
    paint.fillRect(0, 0, radius * 2, radius * 2);
  });
  ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
}

/** A sports car seen from above, nose up, `w` × `h` around (0, 0). */
function paintCar(ctx: CanvasRenderingContext2D, w: number, h: number, color: string): void {
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = w * 0.18;
  ctx.shadowOffsetY = h * 0.05;
  ctx.fillStyle = '#05060b';
  ctx.beginPath();
  ctx.roundRect(-w * 0.46, -h * 0.44, w * 0.92, h * 0.9, w * 0.3);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  for (const [side, at] of [[-1, -0.29], [1, -0.29], [-1, 0.25], [1, 0.25]] as const) {
    ctx.beginPath();
    ctx.roundRect(side * w * 0.48 - w * 0.09, at * h - h * 0.11, w * 0.18, h * 0.22, w * 0.06);
    ctx.fill();
  }

  const body = new Path2D();
  body.moveTo(-w * 0.24, -h * 0.5);
  body.lineTo(w * 0.24, -h * 0.5);
  body.bezierCurveTo(w * 0.46, -h * 0.47, w * 0.49, -h * 0.36, w * 0.47, -h * 0.2);
  body.bezierCurveTo(w * 0.4, -h * 0.03, w * 0.4, h * 0.07, w * 0.5, h * 0.23);
  body.lineTo(w * 0.47, h * 0.46);
  body.quadraticCurveTo(0, h * 0.53, -w * 0.47, h * 0.46);
  body.lineTo(-w * 0.5, h * 0.23);
  body.bezierCurveTo(-w * 0.4, h * 0.07, -w * 0.4, -h * 0.03, -w * 0.47, -h * 0.2);
  body.bezierCurveTo(-w * 0.49, -h * 0.36, -w * 0.46, -h * 0.47, -w * 0.24, -h * 0.5);
  ctx.fillStyle = color;
  ctx.fill(body);
  const shade = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  shade.addColorStop(0, 'rgba(0, 0, 20, 0.5)');
  shade.addColorStop(0.3, 'rgba(255, 255, 255, 0.35)');
  shade.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 20, 0.6)');
  ctx.fillStyle = shade;
  ctx.fill(body);
  // Creases of the bonnet.
  ctx.strokeStyle = 'rgba(0, 0, 20, 0.35)';
  ctx.lineWidth = Math.max(0.75, w * 0.025);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.16, -h * 0.47);
    ctx.quadraticCurveTo(side * w * 0.22, -h * 0.34, side * w * 0.27, -h * 0.17);
    ctx.stroke();
  }
  // Mirrors.
  ctx.fillStyle = color;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * w * 0.47, -h * 0.11, w * 0.11, h * 0.028, side * -0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  // Glasshouse and roof.
  ctx.fillStyle = '#0b1330';
  ctx.beginPath();
  ctx.moveTo(-w * 0.31, -h * 0.13);
  ctx.quadraticCurveTo(0, -h * 0.23, w * 0.31, -h * 0.13);
  ctx.lineTo(w * 0.27, h * 0.26);
  ctx.quadraticCurveTo(0, h * 0.31, -w * 0.27, h * 0.26);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-w * 0.24, -h * 0.025, w * 0.48, h * 0.19, w * 0.1);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 20, 0.22)';
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.24, -h * 0.14);
  ctx.lineTo(-w * 0.04, -h * 0.17);
  ctx.lineTo(-w * 0.17, -h * 0.045);
  ctx.lineTo(-w * 0.24, -h * 0.045);
  ctx.fill();
  // Wing and lamps.
  ctx.fillStyle = '#05060b';
  ctx.fillRect(-w * 0.46, h * 0.375, w * 0.92, h * 0.06);
  ctx.fillStyle = '#f2fbff';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * w * 0.27, -h * 0.445, w * 0.09, h * 0.022, side * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ff2f55';
  ctx.fillRect(-w * 0.42, h * 0.45, w * 0.25, h * 0.04);
  ctx.fillRect(w * 0.17, h * 0.45, w * 0.25, h * 0.04);
}

/** The car of `color`, `w` × `h`, centred on (x, y). */
export function drawCar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  const width = w * 1.4;
  const height = h * 1.2;
  const image = picture(`car:${color}`, width, height, (paint) => {
    paint.translate(width / 2, height / 2);
    paintCar(paint, w, h, color);
  });
  ctx.drawImage(image, x - width / 2, y - height / 2, width, height);
}

/** Head lamp beams ahead of the car and tail lamp trails behind it, which grow with speed. */
export function drawLights(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  speed: number,
): void {
  const reach = h * 1.5;
  const beams = picture('beams', w * 1.5, reach, (paint) => {
    const fade = paint.createLinearGradient(0, reach, 0, 0);
    fade.addColorStop(0, 'rgba(200, 225, 255, 0.28)');
    fade.addColorStop(1, 'rgba(200, 225, 255, 0)');
    paint.fillStyle = fade;
    for (const centre of [w * 0.48, w * 1.02]) {
      paint.beginPath();
      paint.moveTo(centre - w * 0.08, reach);
      paint.lineTo(centre - w * 0.4, 0);
      paint.lineTo(centre + w * 0.4, 0);
      paint.lineTo(centre + w * 0.08, reach);
      paint.fill();
    }
  });
  ctx.drawImage(beams, x - w * 0.75, y - h * 0.45 - reach, w * 1.5, reach);
  if (speed <= 0) return;
  const trail = picture('trail', w, h, (paint) => {
    const fade = paint.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, 'rgba(255, 40, 80, 0.7)');
    fade.addColorStop(1, 'rgba(255, 40, 80, 0)');
    paint.fillStyle = fade;
    paint.fillRect(w * 0.14, 0, w * 0.16, h);
    paint.fillRect(w * 0.7, 0, w * 0.16, h);
  });
  ctx.drawImage(trail, x - w / 2, y + h * 0.46, w, h * 1.3 * speed);
}

/** The flame behind a car that is boosting. */
export function drawFlame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  time: number,
): void {
  drawGlow(ctx, x, y + h * 0.5, w, '93, 255, 155');
  for (const side of [-0.24, 0.24]) {
    const length = h * (0.55 + (calm() ? 0 : 0.18 * Math.sin(time * 34 + side * 20)));
    for (const [width, share, color] of [[0.16, 1, '#5dff9b'], [0.08, 0.6, '#f4fff8']] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x + w * (side - width), y + h * 0.45);
      ctx.lineTo(x + w * side, y + h * 0.45 + length * share);
      ctx.lineTo(x + w * (side + width), y + h * 0.45);
      ctx.fill();
    }
  }
}

/** A concrete barrier with a warning lamp at each end. `lit` turns the lamps on. */
export function drawBarrier(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  lit: boolean,
): void {
  const width = w + 12;
  const height = h + 14;
  const image = picture('barrier', width, height, (paint) => {
    const left = 6;
    const top = 4;
    paint.fillStyle = 'rgba(0, 0, 0, 0.5)';
    paint.beginPath();
    paint.roundRect(left + 3, top + 7, w, h, 4);
    paint.fill();
    paint.fillStyle = '#8d93a8';
    paint.beginPath();
    paint.roundRect(left, top, w, h + 3, 4);
    paint.fill();
    paint.beginPath();
    paint.roundRect(left, top, w, h, 4);
    paint.fillStyle = '#e8ebf5';
    paint.fill();
    paint.save();
    paint.clip();
    paint.fillStyle = '#f5333f';
    for (let at = left - h; at < left + w; at += w / 4.5) {
      paint.beginPath();
      paint.moveTo(at, top + h);
      paint.lineTo(at + h, top);
      paint.lineTo(at + h + w / 9, top);
      paint.lineTo(at + w / 9, top + h);
      paint.fill();
    }
    paint.restore();
  });
  ctx.drawImage(image, x - width / 2, y - h / 2 - 4, width, height);
  for (const lampX of [x - w * 0.45, x + w * 0.45]) {
    if (lit) drawGlow(ctx, lampX, y, h * 1.5, '255, 170, 40');
    ctx.fillStyle = lit ? '#ffd98a' : '#7a5418';
    ctx.beginPath();
    ctx.arc(lampX, y, Math.max(2.5, h * 0.22), 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintCoin(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.fillStyle = '#a86a00';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffcb3d';
  ctx.beginPath();
  ctx.arc(0, -r * 0.08, r * 0.84, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c98a09';
  ctx.lineWidth = r * 0.12;
  ctx.beginPath();
  ctx.arc(0, -r * 0.08, r * 0.56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.roundRect(-r * 0.11, -r * 0.42, r * 0.22, r * 0.68, r * 0.1);
  ctx.fill();
}

/** A coin of radius `r`. `turn` from 0 to 1 is how far it has spun towards the viewer. */
export function drawCoin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn = 1): void {
  const image = picture('coin', r * 2.4, r * 2.4, (paint) => {
    paint.translate(r * 1.2, r * 1.2);
    paintCoin(paint, r);
  });
  const width = r * 2.4 * Math.max(0.2, turn);
  ctx.drawImage(image, x - width / 2, y - r * 1.2, width, r * 2.4);
}

/** The sign of an item, drawn around (0, 0) with radius `r` in the current colour. */
export function paintItemIcon(ctx: CanvasRenderingContext2D, kind: Item, r: number): void {
  ctx.lineWidth = r * 0.24;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (kind === 'boost') {
    for (const top of [-r * 0.6, r * 0.02]) {
      ctx.moveTo(-r * 0.55, top + r * 0.55);
      ctx.lineTo(0, top);
      ctx.lineTo(r * 0.55, top + r * 0.55);
    }
    ctx.stroke();
  } else if (kind === 'shield') {
    ctx.moveTo(0, -r * 0.7);
    ctx.lineTo(r * 0.6, -r * 0.42);
    ctx.quadraticCurveTo(r * 0.58, r * 0.4, 0, r * 0.74);
    ctx.quadraticCurveTo(-r * 0.58, r * 0.4, -r * 0.6, -r * 0.42);
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.moveTo(0, -r * 0.75);
    ctx.bezierCurveTo(r * 0.25, -r * 0.3, r * 0.56, 0, r * 0.56, r * 0.24);
    ctx.arc(0, r * 0.24, r * 0.56, 0, Math.PI);
    ctx.bezierCurveTo(-r * 0.56, 0, -r * 0.25, -r * 0.3, 0, -r * 0.75);
    ctx.fill();
  }
}

/** An item lying on the road: a lit hexagon with its sign. */
export function drawPickup(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, kind: Item): void {
  const size = r * 2.8;
  const image = picture(`pickup:${kind}`, size, size, (paint) => {
    paint.translate(size / 2, size / 2);
    paint.shadowColor = ITEM_COLORS[kind];
    paint.shadowBlur = r * 0.7;
    paint.fillStyle = '#0a0f24';
    paint.strokeStyle = ITEM_COLORS[kind];
    paint.lineWidth = 2.5;
    paint.beginPath();
    for (let corner = 0; corner < 6; corner++) {
      const angle = (corner * Math.PI) / 3;
      paint.lineTo(Math.cos(angle) * r * 1.1, Math.sin(angle) * r * 1.1);
    }
    paint.closePath();
    paint.fill();
    paint.stroke();
    paint.shadowBlur = 0;
    paint.fillStyle = ITEM_COLORS[kind];
    paintItemIcon(paint, kind, r * 0.72);
  });
  ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
}

/** An oil slick, `w` wide and `h` high. */
export function drawOil(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const width = w * 1.2;
  const height = h * 2.4;
  const image = picture('oil', width, height, (paint) => {
    paint.translate(width / 2, height / 2);
    paint.fillStyle = '#0d0618';
    paint.strokeStyle = 'rgba(197, 139, 255, 0.85)';
    paint.lineWidth = 2;
    paint.beginPath();
    const rim = [1, 0.78, 0.96, 0.72, 0.92, 1, 0.74, 0.94, 0.8, 0.98];
    for (let i = 0; i <= rim.length; i++) {
      const angle = (i / rim.length) * Math.PI * 2;
      const radius = rim[i % rim.length]!;
      paint.lineTo(Math.cos(angle) * radius * w * 0.54, Math.sin(angle) * radius * h);
    }
    paint.fill();
    paint.stroke();
    paint.fillStyle = 'rgba(120, 220, 255, 0.45)';
    paint.beginPath();
    paint.ellipse(-w * 0.14, -h * 0.25, w * 0.14, h * 0.18, -0.3, 0, Math.PI * 2);
    paint.fill();
    paint.fillStyle = 'rgba(255, 110, 210, 0.4)';
    paint.beginPath();
    paint.ellipse(w * 0.16, h * 0.2, w * 0.1, h * 0.14, 0.3, 0, Math.PI * 2);
    paint.fill();
  });
  ctx.drawImage(image, x - width / 2, y - height / 2, width, height);
}
