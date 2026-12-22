// Sparks, pop-ups, the jolt of a crash and the sounds. The race does not report events, so they are
// read off what changed since the frame before. Nothing here is seen by the rules.
import { calm, FONT, ITEM_COLORS, picture } from './art.ts';
import type { View } from './road.ts';
import { CAR_LENGTH, TOP_SPEED, TRACK_LENGTH, type Car } from './sim.ts';
import { engine, sounds } from './sound.ts';
import { gameText } from './text.ts';
import type { Item } from './versus.ts';

/** What the effects look at in one frame. */
export interface Moment {
  car: Car;
  bots: readonly Car[];
  collected: number;
  shields: number;
  item: Item | null;
  banner: string | null;
}

export interface Effects {
  /** How far to move the picture this frame, after a crash. */
  shake: { x: number; y: number };
  /** Draws what lies over the cars. */
  draw(ctx: CanvasRenderingContext2D, view: View): void;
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
}

interface Memory {
  at: number;
  seen: Moment & { slow: number; botSlow: number[] };
  particles: Particle[];
  popups: Popup[];
  /** Seconds left of the shake and the red edges of a crash. */
  jolt: number;
}

const JOLT = 0.45;
const POPUP_LIFE = 0.8;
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

function notice(memory: Memory, moment: Moment): void {
  const { seen } = memory;
  const { car } = moment;
  const popup = (text: string, color: string) =>
    memory.popups.push({ lane: car.x, z: car.z + CAR_LENGTH, age: 0, speed: car.speed, text, color });

  if (moment.banner !== seen.banner) {
    if (moment.banner === gameText.go) sounds.go();
    else if (moment.banner !== null && /^[123]$/.test(moment.banner)) sounds.count();
  }
  if (moment.collected > seen.collected) {
    sounds.coin();
    burst(memory, car, 12, ['#ffe27a', '#ffb12e'], 3);
    popup(gameText.coinsUp(moment.collected - seen.collected), '#ffe27a');
  }
  if (car.slow > seen.slow) {
    sounds.crash();
    burst(memory, car, 26, ['#ffb12e', '#ff4d3d', '#fff'], 6);
    memory.jolt = JOLT;
  }
  if (moment.shields < seen.shields) {
    sounds.shield();
    burst(memory, car, 22, [ITEM_COLORS.shield, '#fff'], 5);
  }
  // Only dropping takes the oil away.
  if (seen.item === 'oil' && moment.item === null) sounds.oil();
  if (moment.item !== null && moment.item !== seen.item) {
    if (moment.item === 'boost') sounds.boost();
    else sounds.pickup();
    burst(memory, car, 14, [ITEM_COLORS[moment.item], '#fff'], 4);
    popup(gameText.items[moment.item], ITEM_COLORS[moment.item]);
  }
  moment.bots.forEach((bot, i) => {
    if (bot.slow > (seen.botSlow[i] ?? bot.slow)) burst(memory, bot, 12, ['#ffb12e', '#fff'], 4);
  });
  if (car.z >= TRACK_LENGTH && seen.car.z < TRACK_LENGTH) {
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
    memory = { at, seen: { ...remember(moment), banner: null }, particles: [], popups: [], jolt: 0 };
    memories.set(canvas, memory);
  }
  const elapsed = Math.min(0.05, at - memory.at);
  memory.at = at;
  notice(memory, moment);
  // The car of a whole SimState is changed in place, so its values are copied.
  memory.seen = { ...remember(moment), car: { ...moment.car } };
  // The engine idles on the grid and stops at the finish line.
  if (moment.car.z < TRACK_LENGTH) engine(Math.min(1, moment.car.speed / TOP_SPEED));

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
  memory.popups = memory.popups.filter((popup) => popup.age < POPUP_LIFE);

  const { particles, popups, jolt } = memory;
  const strength = calm() ? 0 : jolt / JOLT;
  return {
    shake: { x: Math.sin(at * 90) * 9 * strength, y: Math.cos(at * 70) * 5 * strength },
    draw(ctx, view) {
      for (const particle of particles) {
        ctx.globalAlpha = 1 - particle.age / particle.life;
        ctx.fillStyle = particle.color;
        ctx.fillRect(view.x(particle.lane) - particle.size / 2, view.y(particle.z) - particle.size / 2, particle.size, particle.size);
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `italic 800 ${Math.round(Math.max(16, view.lane * 0.3))}px ${FONT}`;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#070a1a';
      for (const popup of popups) {
        ctx.globalAlpha = Math.min(1, (POPUP_LIFE - popup.age) * 4);
        ctx.strokeText(popup.text, view.x(popup.lane), view.y(popup.z));
        ctx.fillStyle = popup.color;
        ctx.fillText(popup.text, view.x(popup.lane), view.y(popup.z));
      }
      ctx.globalAlpha = strength;
      if (strength > 0) ctx.drawImage(redEdges(view), 0, 0, view.width, view.height);
      ctx.globalAlpha = 1;
    },
  };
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
