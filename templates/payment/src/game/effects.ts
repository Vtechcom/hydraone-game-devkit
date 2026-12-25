// Sparks, pop-ups, the jolt of a crash and the sounds. The race does not report events, so they are
// read off what changed since the frame before. A versus race is redone when news of another driver
// arrives, so what has been shown once is remembered and not shown again. Nothing here is seen by
// the rules.
import { calm, FONT, ITEM_COLORS, picture } from './art.ts';
import type { View } from './road.ts';
import { CAR_LENGTH, TRACK_LENGTH, type Car } from './sim.ts';
import { engine, sounds } from './sound.ts';
import { gameText } from './text.ts';
import type { HeldItem } from './versus.ts';

/** What the effects look at in one frame. */
export interface Moment {
  car: Car;
  bots: readonly Car[];
  collected: number;
  shields: number;
  /** The items of the own car in a versus race, open or on their way. */
  held: readonly HeldItem[];
  banner: string | null;
  /** A line to say over the own car. */
  notice: string | null;
  /** The level of speed the race has reached; 0 where there are none. */
  level: number;
  /** Own speed as a part of flat out. */
  speed: number;
}

export interface Effects {
  /** The race has just got faster. */
  faster: boolean;
  /** How far to move the picture this frame, after a crash. */
  shake: { x: number; y: number };
  /** Draws what lies over the cars. */
  draw(ctx: CanvasRenderingContext2D, view: View): void;
  /** Draws the lines of words, which go over everything on the road. */
  drawLines(ctx: CanvasRenderingContext2D, view: View): void;
}

interface Particle {
  lane: number;
  z: number;
  /** Lanes and track units per second. */
  vx: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  color: string;
}

interface Popup {
  lane: number;
  z: number;
  age: number;
  speed: number;
  text: string;
  color: string;
  /** Seconds it stays. */
  life: number;
  /** A line of words, drawn over the name tags. */
  line: boolean;
}

interface Memory {
  at: number;
  seen: Moment & { slow: number; botSlow: number[] };
  particles: Particle[];
  popups: Popup[];
  /** Seconds left of the shake and the red edges of a crash. */
  jolt: number;
  /** What was already heard and seen: a race that is redone must not say it again. */
  coins: number;
  level: number;
  shown: Set<string>;
  /** When something that can happen again was last shown, by kind. */
  last: Map<string, number>;
  /** Seconds left of the sign of a faster race. */
  faster: number;
}

const JOLT = 0.45;
const POPUP_LIFE = 0.8;
const FASTER = 1.5;
/** A line of words stands this many car lengths ahead, clear of the name tag and the coin counts. */
const LINE = 2.6;
/** A car is safe for longer than this after a crash, so another one so soon is the same again. */
const AGAIN = 0.9;
const memories = new WeakMap<HTMLCanvasElement, Memory>();

const remember = (moment: Moment): Memory['seen'] => ({
  ...moment,
  slow: moment.car.slow,
  botSlow: moment.bots.map((bot) => bot.slow),
});

function burst(memory: Memory, car: Car, count: number, colors: readonly string[], spread: number): void {
  for (let i = 0; i < (calm() ? count / 3 : count); i++) {
    memory.particles.push({
      lane: car.x,
      z: car.z + CAR_LENGTH * 0.4,
      vx: (Math.random() - 0.5) * spread,
      vz: car.speed + (Math.random() - 0.6) * spread * 14,
      age: 0,
      life: 0.3 + Math.random() * 0.45,
      size: 3 + Math.random() * 4,
      color: colors[i % colors.length]!,
    });
  }
}

/** True the first time, and again only after `AGAIN` seconds. */
function anew(memory: Memory, kind: string): boolean {
  if (memory.at - (memory.last.get(kind) ?? -AGAIN) < AGAIN) return false;
  memory.last.set(kind, memory.at);
  return true;
}

/** True the first time only. */
const once = (memory: Memory, key: string) => !memory.shown.has(key) && !!memory.shown.add(key);

function notice(memory: Memory, moment: Moment): void {
  const { seen } = memory;
  const { car, held } = moment;
  const popup = (text: string, color: string, line = false) =>
    memory.popups.push({
      lane: car.x,
      z: car.z + (line ? LINE : 1) * CAR_LENGTH,
      age: 0,
      speed: car.speed,
      text,
      color,
      life: (line ? 2 : 1) * POPUP_LIFE,
      line,
    });

  if (moment.banner !== seen.banner) {
    if (moment.banner === gameText.go) {
      if (once(memory, 'go')) sounds.go();
    } else if (moment.banner !== null && /^[123]$/.test(moment.banner)) sounds.count();
  }
  if (moment.collected > memory.coins) {
    sounds.coin();
    burst(memory, car, 12, ['#ffe27a', '#ffb12e'], 3);
    popup(gameText.coinsUp(moment.collected - memory.coins), '#ffe27a');
    memory.coins = moment.collected;
  }
  if (car.slow > seen.slow && anew(memory, 'crash')) {
    sounds.crash();
    burst(memory, car, 26, ['#ffb12e', '#ff4d3d', '#fff'], 6);
    memory.jolt = JOLT;
  }
  if (moment.shields < seen.shields && anew(memory, 'shield')) {
    sounds.shield();
    burst(memory, car, 22, [ITEM_COLORS.shield, '#fff'], 5);
  }
  // Only dropping takes an open oil away.
  const oil = (items: readonly HeldItem[]) => items.find((item) => item.kind === 'oil' && item.open);
  const dropped = oil(held) ? undefined : oil(seen.held);
  if (dropped && once(memory, `drop:${dropped.id}`)) sounds.oil();
  for (const item of held) {
    if (once(memory, `take:${item.id}`)) {
      sounds.pickup();
      burst(memory, car, 10, ['#fff', '#aab3da'], 4);
    }
    if (!item.open || !once(memory, `open:${item.id}`)) continue;
    if (item.kind === 'boost') sounds.boost();
    else sounds.pickup();
    burst(memory, car, 14, [ITEM_COLORS[item.kind], '#fff'], 4);
    popup(gameText.items[item.kind], ITEM_COLORS[item.kind]);
  }
  if (moment.notice !== null) popup(moment.notice, '#fff', true);
  if (moment.level > memory.level) {
    memory.level = moment.level;
    memory.faster = FASTER;
    popup(gameText.faster(moment.level), '#ffb12e', true);
  }
  moment.bots.forEach((bot, i) => {
    if (bot.slow > (seen.botSlow[i] ?? bot.slow) && anew(memory, `bot:${i}`)) {
      burst(memory, bot, 12, ['#ffb12e', '#fff'], 4);
    }
  });
  if (car.z >= TRACK_LENGTH && seen.car.z < TRACK_LENGTH && once(memory, 'finish')) {
    sounds.finish();
    for (const lane of [0, 1, 2, 3]) {
      burst(memory, { ...car, x: lane }, 18, ['#22e6ff', '#ff2fd0', '#ffb12e', '#5dff9b'], 5);
    }
  }
}

/** Call once per frame and canvas, before drawing. */
export function updateEffects(canvas: HTMLCanvasElement, moment: Moment): Effects {
  const at = performance.now() / 1000;
  let memory = memories.get(canvas);
  if (!memory) {
    // The banner of the first frame is news too: it is the start of the countdown.
    memory = {
      at,
      seen: { ...remember(moment), banner: null },
      particles: [],
      popups: [],
      jolt: 0,
      // What a page that opens in the middle of a race already holds is not news.
      coins: moment.collected,
      level: moment.level,
      shown: new Set(moment.held.flatMap(({ id, open }) => [`take:${id}`, ...(open ? [`open:${id}`] : [])])),
      last: new Map(),
      faster: 0,
    };
    memories.set(canvas, memory);
  }
  const elapsed = Math.min(0.05, at - memory.at);
  memory.at = at;
  notice(memory, moment);
  // The car of a whole SimState is changed in place, so its values are copied.
  memory.seen = { ...remember(moment), car: { ...moment.car } };
  // The engine idles on the grid and stops at the finish line.
  if (moment.car.z < TRACK_LENGTH) engine(moment.speed);

  memory.jolt = Math.max(0, memory.jolt - elapsed);
  for (const particle of memory.particles) {
    particle.age += elapsed;
    particle.lane += particle.vx * elapsed;
    particle.z += particle.vz * elapsed;
  }
  memory.particles = memory.particles.filter((particle) => particle.age < particle.life);
  for (const popup of memory.popups) {
    popup.age += elapsed;
    popup.z += (popup.speed + 9) * elapsed;
  }
  memory.popups = memory.popups.filter((popup) => popup.age < popup.life);
  memory.faster = Math.max(0, memory.faster - elapsed);

  const { particles, popups, jolt } = memory;
  const strength = calm() ? 0 : jolt / JOLT;
  return {
    faster: memory.faster > 0,
    shake: { x: Math.sin(at * 90) * 9 * strength, y: Math.cos(at * 70) * 5 * strength },
    draw(ctx, view) {
      for (const particle of particles) {
        ctx.globalAlpha = 1 - particle.age / particle.life;
        ctx.fillStyle = particle.color;
        ctx.fillRect(view.x(particle.lane) - particle.size / 2, view.y(particle.z) - particle.size / 2, particle.size, particle.size);
      }
      drawPopups(ctx, view, popups.filter((popup) => !popup.line));
      ctx.globalAlpha = strength;
      if (strength > 0) ctx.drawImage(redEdges(view), 0, 0, view.width, view.height);
      ctx.globalAlpha = 1;
    },
    drawLines(ctx, view) {
      drawPopups(ctx, view, popups.filter((popup) => popup.line));
      ctx.globalAlpha = 1;
    },
  };
}

function drawPopups(ctx: CanvasRenderingContext2D, view: View, popups: readonly Popup[]): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `italic 800 ${Math.round(Math.max(16, view.lane * 0.3))}px ${FONT}`;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#070a1a';
  for (const popup of popups) {
    ctx.globalAlpha = Math.min(1, (popup.life - popup.age) * 4);
    // A long line over a car at the edge stays on the screen.
    const half = ctx.measureText(popup.text).width / 2 + 4;
    const x = Math.max(half, Math.min(view.width - half, view.x(popup.lane)));
    ctx.strokeText(popup.text, x, view.y(popup.z));
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, x, view.y(popup.z));
  }
}

function redEdges({ width, height }: View): HTMLCanvasElement {
  return picture('red-edges', width, height, (ctx) => {
    const reach = Math.hypot(width, height) / 2;
    const fade = ctx.createRadialGradient(width / 2, height / 2, reach * 0.45, width / 2, height / 2, reach);
    fade.addColorStop(0, 'rgba(255, 30, 50, 0)');
    fade.addColorStop(1, 'rgba(255, 30, 50, 0.6)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, width, height);
  });
}
