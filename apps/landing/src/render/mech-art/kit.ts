/**
 * What the scenes of the Game Atlas are drawn with. A scene is 320 x 160 units, shows the example of
 * its mechanic while it is being played, and holds no words: both languages use the same picture.
 * All of it is drawn for this site; nothing is taken from a game.
 */
export const C = {
  night: '#0a0f24',
  dusk: '#1f2745',
  slate: '#2a3154',
  rail: '#7d87ad',
  cyan: '#22e6ff',
  magenta: '#ff2fd0',
  lime: '#a5e833',
  amber: '#ffab2e',
  sign: '#ffd21f',
  green: '#0b6b47',
  mint: '#5dff9b',
  red: '#f5333f',
  white: '#fff',
  cream: '#ffe9c7',
  wood: '#a8683a',
  earth: '#5b3a29',
  sea: '#12557a',
} as const;

export const W = 320;
export const H = 160;

const attrs = (more: string): string => (more ? ` ${more}` : '');

export const box = (x: number, y: number, w: number, h: number, fill: string, r = 3, more = ''): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}"${r ? ` rx="${r}"` : ''} fill="${fill}"${attrs(more)}/>`;
export const dot = (x: number, y: number, r: number, fill: string, more = ''): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${attrs(more)}/>`;
export const oval = (x: number, y: number, rx: number, ry: number, fill: string, more = ''): string =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${attrs(more)}/>`;
export const shape = (d: string, fill: string, more = ''): string => `<path d="${d}" fill="${fill}"${attrs(more)}/>`;
export const line = (d: string, color: string, width = 3, more = ''): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${attrs(more)}/>`;
/** The way something takes: a line of dots. */
export const way = (d: string, color: string = C.sign, width = 3): string => line(d, color, width, 'stroke-dasharray="1 8"');
export const at = (x: number, y: number, inner: string, more = ''): string =>
  `<g transform="translate(${x} ${y})${more ? ` ${more}` : ''}">${inner}</g>`;
/** The same thing at several places. */
export const many = <T>(items: readonly T[], draw: (item: T, index: number) => string): string => items.map(draw).join('');

/** A dark outline for a figure in front of a busy background. */
export const OUTLINE = `stroke="${C.night}" stroke-width="2.5" stroke-linejoin="round"`;

export const sky = (color: string): string => box(0, 0, W, H, color, 0);
export const ground = (y: number, color: string): string => box(0, y, W, H - y, color, 0);
export const stars = (points: readonly (readonly [number, number])[]): string =>
  many(points, ([x, y]) => dot(x, y, 1.4, C.white, 'opacity=".7"'));
export const moon = (x: number, y: number, r = 13): string => dot(x, y, r * 1.6, C.cream, 'opacity=".12"') + dot(x, y, r, C.cream);
export const coin = (x: number, y: number, r = 8): string =>
  dot(x, y, r, '#a86a00') + dot(x, y - r * 0.1, r * 0.82, '#ffcb3d') + box(x - r * 0.12, y - r * 0.5, r * 0.24, r * 0.8, '#a86a00', 1);
/** A pair of eyes: `look` moves the pupils. */
export const eyes = (x: number, y: number, gap = 8, r = 3.6, look: readonly [number, number] = [1, 0]): string =>
  many([-gap / 2, gap / 2], (dx) => dot(x + dx, y, r, C.white) + dot(x + dx + look[0], y + look[1], r * 0.5, C.night));
export const arrow = (x: number, y: number, size: number, turn = 0, color: string = C.sign): string =>
  `<g transform="translate(${x} ${y}) rotate(${turn})">${line(`M${-size} 0H${size}M${size * 0.3} ${-size * 0.7}L${size} 0L${size * 0.3} ${size * 0.7}`, color, 4)}</g>`;
export const tick = (x: number, y: number, s = 7, color: string = C.white): string =>
  line(`M${x - s} ${y}l${s * 0.7} ${s * 0.7}l${s * 1.2} ${-s * 1.4}`, color, s * 0.55);
export const cross = (x: number, y: number, s = 6, color: string = C.red): string =>
  line(`M${x - s} ${y - s}l${2 * s} ${2 * s}M${x + s} ${y - s}l${-2 * s} ${2 * s}`, color, s * 0.65);
/** A burst of short rays: a hit, a find, a win. */
export const burst = (x: number, y: number, r: number, color: string = C.sign): string =>
  line(
    [0, 1, 2, 3, 4, 5, 6, 7]
      .map((i) => {
        const a = (i * Math.PI) / 4;
        const p = (k: number): string => `${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`;
        return `M${p(r * 0.65)}L${p(r)}`;
      })
      .join(''),
    color,
  );
export const star = (x: number, y: number, r: number, fill: string = C.sign): string =>
  shape(
    `M${Array.from({ length: 10 }, (_, i) => {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const k = i % 2 ? r * 0.45 : r;
      return `${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`;
    }).join('L')}Z`,
    fill,
  );
/** A playing card, face up or face down, centred on the point. */
export const card = (x: number, y: number, fill: string, turn = 0, inner = '', w = 38, h = 54): string =>
  `<g transform="translate(${x} ${y}) rotate(${turn})">${box(-w / 2, -h / 2, w, h, fill, 5, OUTLINE)}${inner}</g>`;
/** Something locked or sealed. */
export const padlock = (x: number, y: number, s = 1, color: string = C.sign): string =>
  at(x, y, line('M-6-4v-5a6 6 0 0 1 12 0v5', color, 3) + box(-10, -5, 20, 16, color, 3) + dot(0, 2, 2.5, C.night), `scale(${s})`);
/** A plain person: head and shoulders. */
export const person = (x: number, y: number, color: string, s = 1): string =>
  at(x, y, dot(0, -12, 8, C.cream) + shape('M-14 14V8a14 11 0 0 1 28 0v6z', color), `scale(${s})`);
