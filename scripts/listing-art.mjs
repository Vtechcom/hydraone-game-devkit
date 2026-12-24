// Paints the icon and the banner of the payment template with the game's own art, so that they can
// be painted again when the art changes. Needs Playwright's Chromium:
//   node scripts/listing-art.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const template = join(root, 'templates/payment');
/** A package as the workspace member `from` has it installed. */
const load = (from, name) => import(pathToFileURL(createRequire(join(root, from, 'package.json')).resolve(name)));

const { createServer } = await load('templates/payment', 'vite');
const { chromium } = (await load('packages/cli', 'playwright')).default;

/* global document -- paint() runs in the page. */
/** Runs in the page: the game's modules come from the Vite server. */
async function paint() {
  const art = await import('/src/game/art.ts');
  const road = await import('/src/game/road.ts');
  const { DEFAULT_SKIN_COLOR, RIVAL_COLORS } = await import('/src/game/skins.ts');

  const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width, height });

  /** The flyover seen from above, four lanes of `lane` pixels, lane 0 at `left`. */
  function flyover(width, height, lane, left, z) {
    const canvas = canvasOf(width, height);
    const ctx = canvas.getContext('2d');
    const unit = lane / 14;
    const view = {
      width, height, unit, lane, left, road: lane * 4, z,
      x: (l) => left + (l + 0.5) * lane,
      y: (at) => height / 2 - (at - z) * unit,
    };
    road.drawRoad(ctx, view);
    return { canvas, ctx, view };
  }

  function car(ctx, x, y, width, color, speed) {
    const height = width * 1.75;
    art.drawLights(ctx, x, y, width, height, speed);
    art.drawCar(ctx, x, y, width, height, color);
  }

  function coins(ctx, x, y, radius, step) {
    for (let i = 0; i < 3; i++) {
      art.drawGlow(ctx, x, y - i * step, radius * 2.2, '255, 190, 50');
      art.drawCoin(ctx, x, y - i * step, radius);
    }
  }

  // The icon: the own car, large enough to be told apart in a list.
  const icon = flyover(512, 512, 250, 256 - 1.5 * 250, 20);
  car(icon.ctx, 256, 270, 190, DEFAULT_SKIN_COLOR, 0.35);

  // The banner: the race, driven towards the upper right.
  const size = 1500;
  const race = flyover(size, size, 150, size / 2 - 300, 40);
  const { ctx, view } = race;
  const middle = size / 2;
  coins(ctx, view.x(2), middle - 60, 30, 100);
  art.drawBarrier(ctx, view.x(0), middle - 170, 115, 38, true);
  car(ctx, view.x(0), middle + 130, 90, RIVAL_COLORS[0], 0.6);
  car(ctx, view.x(3), middle - 190, 90, RIVAL_COLORS[1], 0.6);
  art.drawFlame(ctx, view.x(1), middle + 10, 100, 175, 0);
  car(ctx, view.x(1), middle + 10, 100, DEFAULT_SKIN_COLOR, 0.8);

  const banner = canvasOf(1200, 630);
  const into = banner.getContext('2d');
  into.translate(600, 315);
  into.rotate((62 * Math.PI) / 180);
  into.drawImage(race.canvas, -size / 2, -size / 2);

  /** A PNG with 4 levels of each colour taken as one: it looks the same and is half the size. */
  function png(canvas) {
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < pixels.data.length; i++) {
      // Every fourth byte is the alpha.
      if (i % 4 !== 3) pixels.data[i] = Math.min(255, Math.round(pixels.data[i] / 4) * 4);
    }
    const flat = canvasOf(canvas.width, canvas.height);
    flat.getContext('2d').putImageData(pixels, 0, 0);
    return flat.toDataURL('image/png');
  }

  return { 'icon.png': png(icon.canvas), 'banner.png': png(banner) };
}

const server = await createServer({
  configFile: false,
  root: template,
  logLevel: 'warn',
  server: { host: '127.0.0.1', port: 5199 },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  // Any file of the server will do as the page: it only has to share the origin of the modules.
  await page.goto(`${server.resolvedUrls.local[0]}package.json`);
  const files = await page.evaluate(paint);
  mkdirSync(join(template, 'public'), { recursive: true });
  for (const [name, url] of Object.entries(files)) {
    const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    writeFileSync(join(template, 'public', name), bytes);
    console.log(`templates/payment/public/${name}: ${Math.round(bytes.length / 1024)} KB`);
  }
} finally {
  await browser?.close();
  await server.close();
}
