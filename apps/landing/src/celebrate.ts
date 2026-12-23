/**
 * Confetti from both corners and three fireworks, once, in the colours of the
 * game's own finish. The canvas lies over the page and is removed afterwards.
 */
const COLORS = ['#22e6ff', '#ff2fd0', '#ffb12e', '#5dff9b', '#a98bff', '#ffd21f'];
const SECONDS = 3.4;
const BURSTS = [
  [0.2, 0.3, 0.15],
  [0.78, 0.22, 0.6],
  [0.5, 0.16, 1.1],
] as const;

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds after the start at which the piece appears, and how long it lasts. */
  from: number;
  life: number;
  gravity: number;
  spin: number;
  size: number;
  color: string;
}

const between = (low: number, high: number): number => low + Math.random() * (high - low);
const colorOf = (i: number): string => COLORS[i % COLORS.length] ?? '#fff';

const pieces = (width: number, height: number): Piece[] => {
  const cannons = Array.from({ length: width < 640 ? 90 : 180 }, (_, i): Piece => {
    const side = i % 2 ? 1 : -1;
    return {
      x: side < 0 ? 0 : width,
      y: height,
      vx: -side * between(0.05, 0.75) * width,
      vy: -between(0.7, 1.45) * height,
      from: between(0, 0.25),
      life: SECONDS - 0.3,
      gravity: height * 1.1,
      spin: between(-9, 9),
      size: between(6, 12),
      color: colorOf(i),
    };
  });
  const fireworks = BURSTS.flatMap(([x, y, from], burst) =>
    Array.from({ length: 40 }, (_, i): Piece => {
      const angle = (i / 40) * Math.PI * 2;
      const speed = between(90, 260);
      return {
        x: x * width,
        y: y * height,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        from,
        life: between(0.8, 1.3),
        gravity: 150,
        spin: 0,
        size: 4,
        color: colorOf(burst),
      };
    }),
  );
  return [...cannons, ...fireworks];
};

export const celebrate = (): void => {
  if (document.querySelector('.confetti')) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const ratio = Math.min(2, devicePixelRatio || 1);
  const width = innerWidth;
  const height = innerHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  document.body.append(canvas);

  const all = pieces(width, height);
  const began = performance.now();
  const frame = (now: number): void => {
    const time = Math.max(0, (now - began) / 1000);
    if (time > SECONDS) {
      canvas.remove();
      return;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    for (const p of all) {
      const age = time - p.from;
      if (age < 0 || age > p.life) continue;
      // Air slows a piece down, so it floats rather than falls like a stone.
      const drag = (1 - Math.exp(-1.6 * age)) / 1.6;
      const x = p.x + p.vx * drag;
      const y = p.y + p.vy * drag + 0.5 * p.gravity * age * age * 0.55;
      ctx.globalAlpha = Math.min(1, (p.life - age) * 2.5);
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.spin * age);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.spin ? p.size / 2 : p.size);
      ctx.restore();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};
