// The picture on the Race tab: the own car on the flyover, which rolls while it is on screen.
import { calm, drawCar, drawLights, pixelRatio } from './art.ts';
import { drawRoad, type View } from './road.ts';
import { skinColor } from './skins.ts';

/** Road pixels per second in the lobby, as a share of the lane width. */
const ROLL = 1.6;

export function lobbyScene(skin: string | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const color = skinColor(skin);

  const frame = (time: number) => {
    // The screen was redrawn or left: this canvas is done.
    if (!canvas.isConnected) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width > 0 && height > 0) draw(canvas, width, height, calm() ? 0 : time / 1000, color);
    requestAnimationFrame(frame);
  };
  // It is on the page by the next frame.
  requestAnimationFrame(frame);
  return canvas;
}

function draw(canvas: HTMLCanvasElement, width: number, height: number, seconds: number, color: string): void {
  const ratio = pixelRatio();
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  const lane = Math.min(width / 3.4, height * 0.36);
  const unit = lane / 14;
  const z = (seconds * ROLL * lane) / unit;
  // The second lane runs down the middle of the picture, with the car in it.
  const view: View = {
    width,
    height,
    unit,
    lane,
    left: width / 2 - lane * 1.5,
    road: lane * 4,
    z,
    x: (l) => width / 2 + (l - 1) * lane,
    y: (at) => height * 0.6 - (at - z) * unit,
  };
  drawRoad(ctx, view);

  const w = lane * 0.6;
  const h = Math.min(w * 1.75, height * 0.7);
  const x = view.x(1);
  const y = height * 0.62 + (calm() ? 0 : Math.sin(seconds * 2.2) * 2);
  drawLights(ctx, x, y, w, h, 0.5);
  drawCar(ctx, x, y, w, h, color);
}
