/**
 * All illustrations on the page are drawn here: no screenshots, no raster art.
 * The cars, the road and the city follow the game template (a night
 * expressway), redrawn as SVG.
 */
import type { Content } from '../content/en.ts';
import { esc } from './html.ts';

export const PLAYER = '#22e6ff';
export const RIVALS = ['#ffab2e', '#ff2fd0', '#a5e833'] as const;

let ids = 0;
/** Gradients are referenced by id, so every copy needs its own. */
const uid = (name: string): string => `${name}-${++ids}`;

const sides = <T>(draw: (side: -1 | 1) => T): T[] => [draw(-1), draw(1)];

/** A sports car seen from above, pointing right, centred on the origin, 72 x 36 units. */
export const car = (color: string): string => {
  const shade = uid('shade');
  const body =
    'M-8.6-36H8.6C16.6-33.8 17.6-25.9 16.9-14.4 14.4-2.2 14.4 5 18 16.6L16.9 33.1Q0 38.2-16.9 33.1L-18 16.6C-14.4 5-14.4-2.2-16.9-14.4-17.6-25.9-16.6-33.8-8.6-36Z';
  // Drawn nose up, as the game paints it, then turned to point right.
  return `<g transform="rotate(90)">
  <linearGradient id="${shade}" gradientUnits="userSpaceOnUse" x1="-18" x2="18" y1="0" y2="0"><stop offset="0" stop-color="#000014" stop-opacity=".5"/><stop offset=".3" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000014" stop-opacity=".6"/></linearGradient>
  <g fill="#05060b"><rect x="-16.6" y="-31.7" width="33.2" height="64.8" rx="10.8"/>
  <rect x="-20.5" y="-28.8" width="6.5" height="15.8" rx="2.2"/><rect x="14" y="-28.8" width="6.5" height="15.8" rx="2.2"/><rect x="-20.5" y="10.1" width="6.5" height="15.8" rx="2.2"/><rect x="14" y="10.1" width="6.5" height="15.8" rx="2.2"/></g>
  <path d="${body}" fill="${color}"/><path d="${body}" fill="url(#${shade})"/>
  <path d="M-5.8-33.8Q-7.9-24.5-9.7-12.2M5.8-33.8Q7.9-24.5 9.7-12.2" fill="none" stroke="#000014" stroke-opacity=".35" stroke-width=".9"/>
  ${sides((s) => `<ellipse cx="${s * 16.9}" cy="-7.9" rx="4" ry="2" transform="rotate(${s * -20} ${s * 16.9} -7.9)" fill="${color}"/>`).join('')}
  <path d="M-11.2-9.4Q0-16.6 11.2-9.4L9.7 18.7Q0 22.3-9.7 18.7Z" fill="#0b1330"/>
  <rect x="-8.6" y="-1.8" width="17.2" height="13.7" rx="3.6" fill="${color}"/><rect x="-8.6" y="-1.8" width="17.2" height="13.7" rx="3.6" fill="#000014" fill-opacity=".22"/>
  <path d="M-8.6-10.1L-1.4-12.2-6.1-3.2H-8.6Z" fill="#fff" fill-opacity=".4"/>
  <rect x="-16.6" y="27" width="33.2" height="4.3" fill="#05060b"/>
  ${sides((s) => `<ellipse cx="${s * 9.7}" cy="-32" rx="3.2" ry="1.6" transform="rotate(${s * 20} ${s * 9.7} -32)" fill="#f2fbff"/>`).join('')}
  <path d="M-15.1 32.4h9v2.9h-9zM6.1 32.4h9v2.9h-9z" fill="#ff2f55"/>
</g>`;
};

/** Head lamp beams, tail lamp trails and the boost flame of a car pointing right. */
const lights = (): string => {
  const beam = uid('beam');
  const trail = uid('trail');
  return `
  <linearGradient id="${beam}" gradientUnits="userSpaceOnUse" x1="32" x2="122" y1="0" y2="0"><stop offset="0" stop-color="#c8e1ff" stop-opacity=".45"/><stop offset="1" stop-color="#c8e1ff" stop-opacity="0"/></linearGradient>
  <linearGradient id="${trail}" gradientUnits="userSpaceOnUse" x1="-34" x2="-118" y1="0" y2="0"><stop offset="0" stop-color="#ff2850" stop-opacity=".85"/><stop offset="1" stop-color="#ff2850" stop-opacity="0"/></linearGradient>
  <g class="beams" fill="url(#${beam})"><path d="M32-12L122-28V2L32-6ZM32 12L122 28V-2L32 6Z"/></g>
  <g class="trail" fill="url(#${trail})"><path d="M-34-15H-118v6H-34zM-34 9H-118v6H-34z"/></g>
  <g class="flame"><path d="M-33-15L-66-10-33-5ZM-33 5L-66 10-33 15Z" fill="#5dff9b"/><path d="M-33-12L-50-10-33-8ZM-33 8L-50 10-33 12Z" fill="#f4fff8"/></g>`;
};

/** A car with its lights. */
export const racer = (color: string): string => `${lights()}${car(color)}`;

export const coin = (r: number): string =>
  `<circle r="${r}" fill="#a86a00"/><circle cy="${-r * 0.08}" r="${r * 0.84}" fill="#ffcb3d"/><circle cy="${-r * 0.08}" r="${r * 0.56}" fill="none" stroke="#c98a09" stroke-width="${r * 0.12}"/><rect x="${-r * 0.11}" y="${-r * 0.42}" width="${r * 0.22}" height="${r * 0.68}" rx="${r * 0.1}" fill="#fff3c4"/>`;

/** A concrete barrier with red stripes and a warning lamp at each end, centred on the origin. */
export const barrier = (w: number, h: number): string => {
  const stripes = Array.from({ length: 4 }, (_, i) => {
    const x = -w / 2 + 3 + (i * (w - 6)) / 4;
    return `M${x} ${h / 2}l${h * 0.6} ${-h}h${w / 9}l${-h * 0.6} ${h}z`;
  }).join('');
  return `<rect x="${-w / 2 + 3}" y="${-h / 2 + 6}" width="${w}" height="${h}" rx="4" fill="#000" fill-opacity=".5"/><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="4" fill="#e8ebf5"/><path d="${stripes}" fill="#f5333f"/>${sides(
    (s) => `<circle cx="${s * w * 0.45}" r="${h * 0.5}" fill="#ffaa28" fill-opacity=".35"/><circle cx="${s * w * 0.45}" r="${h * 0.24}" fill="#ffd98a"/>`,
  ).join('')}`;
};

/** A lit hexagon with the boost sign. */
const pickup = (r: number): string => {
  const hex = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3;
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');
  return `<circle r="${r * 1.5}" fill="#5dff9b" fill-opacity=".18"/><polygon points="${hex}" fill="#0a0f24" stroke="#5dff9b" stroke-width="2.5"/><path d="M${-r * 0.4} ${-r * 0.02}L0 ${-r * 0.45}l${r * 0.4} ${r * 0.43}M${-r * 0.4} ${r * 0.42}L0 ${-r * 0.01}l${r * 0.4} ${r * 0.43}" fill="none" stroke="#5dff9b" stroke-width="${r * 0.18}" stroke-linecap="round" stroke-linejoin="round"/>`;
};

export const flag = `<svg class="flag" viewBox="0 0 32 32" aria-hidden="true"><path d="M6 3v27" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M8 4h21v16H8z" fill="#fff"/><path d="M8 4h7v5.33H8zM22 4h7v5.33h-7zM15 9.33h7v5.34h-7zM8 14.67h7V20H8zM22 14.67h7V20h-7z" fill="#10151a"/></svg>`;

export const noEntry = `<svg class="no-entry" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#d8232f"/><rect x="5" y="10" width="14" height="4" rx="1" fill="#fff"/></svg>`;

/** A fixed pseudo-random number from 0 to 1 for each `n`, as the game's scenery uses. */
const noise = (n: number): number => {
  const a = Math.imul(n | 0, 0x9e3779b1) >>> 0;
  return (Math.imul(a ^ (a >>> 15), 0x85ebca77) >>> 0) / 4294967296;
};

const CELL = 92;
const CITY = { columns: 6, rows: 8 };
const px = (value: number): string => value.toFixed(0);

/** One block of the city seen from above: a building, some with a neon rim, or a small park. */
const block = (k: number, x: number, y: number): string => {
  const w = CELL * (0.55 + noise(k) * 0.3);
  const h = CELL * (0.45 + noise(k + 1) * 0.4);
  const kind = noise(k + 3);
  const rect = (rx: number, ry: number, rw: number, rh: number, fill: string): string =>
    `<path fill='${fill}' d='M${px(rx)} ${px(ry)}h${px(rw)}v${px(rh)}h-${px(rw)}z'/>`;
  if (kind < 0.12) {
    const trees = Array.from(
      { length: 6 },
      (_, i) => `<circle cx='${px(x + 9 + noise(k + i) * (w - 18))}' cy='${px(y + 9 + noise(k + i + 40) * (h - 18))}' r='${px(5 + noise(k + i + 80) * 4)}'/>`,
    ).join('');
    return `${rect(x, y, w, h, '#0a1a1f')}<g fill='#10302c'>${trees}</g>`;
  }
  const roof = ['#0f1532', '#141a3c', '#0c112a', '#181c40'][Math.floor(noise(k + 2) * 4)] ?? '#0f1532';
  const base = `${rect(x + 7, y + 9, w, h, '#02040c')}${rect(x, y, w, h, roof)}${rect(x, y, w, 2, '#2b3566')}`;
  if (kind > 0.86) {
    const neon = noise(k + 4) > 0.5 ? '#a8388f' : '#2a9aab';
    return `${base}<path fill='none' stroke='${neon}' stroke-width='2' d='M${px(x + 6)} ${px(y + 6)}h${px(w - 12)}v${px(h - 12)}h-${px(w - 12)}z'/>`;
  }
  const windows = Array.from({ length: 12 }, (_, i) => {
    if (noise(k + 10 + i) > 0.24) return '';
    const hue = noise(k + 30 + i);
    const colour = hue > 0.82 ? '#c34aa1' : hue > 0.4 ? '#c4a46d' : '#56a4c6';
    return rect(x + 7 + (i % 4) * (w / 4.3), y + 9 + Math.floor(i / 4) * (h / 3.3), 3, 5, colour);
  }).join('');
  return `${base}${rect(x + w * 0.15, y + h * 0.18, w * 0.34, h * 0.3, '#1d2448')}${windows}`;
};

/** Rooftops and streets at night: a tile that joins onto itself, used as a CSS background. */
export const cityTile = (): string => {
  const width = CITY.columns * CELL;
  const height = CITY.rows * CELL;
  let out = `<path fill='#060918' d='M0 0h${width}v${height}H0z'/>`;
  for (let row = 0; row < CITY.rows; row++) {
    const y = row * CELL;
    // Every fourth row is a street, with the lights of the traffic on it.
    if (row % 4 === 2) {
      out += `<path fill='#0d1129' d='M0 ${y + 22}h${width}v44H0z'/><path stroke='#2c355e' stroke-width='2' stroke-dasharray='14 20' d='M0 ${y + 44}h${width}'/>`;
      for (let i = 0; i < width / 34; i++) {
        if (noise(row * 97 + i) > 0.22) continue;
        const red = noise(row * 53 + i) > 0.5;
        out += `<path fill='${red ? '#ff5470' : '#dbe9ff'}' d='M${i * 34 + 6} ${y + (red ? 30 : 54)}h5v3h-5z'/>`;
      }
      continue;
    }
    for (let column = 0; column < CITY.columns; column++) {
      const k = row * 131 + column * 17;
      out += block(k, column * CELL + 4, y + 5);
    }
  }
  return `<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}'>${out}</svg>`;
};

/** A `<style>` that gives the page its city background. */
export const cityStyle = (): string =>
  `<style>:root{--city:url("data:image/svg+xml,${encodeURIComponent(cityTile())}")}</style>`;

const CURVES =
  'M1240 790C1326 790 1380 736 1380 650M1380 130C1380 62 1332 36 1268 36M870 36C802 36 758 74 758 142M758 456C758 524 716 560 646 560M150 560C86 560 50 606 50 675C50 744 86 790 150 790';

const LOOP =
  'M150 790L1240 790C1326 790 1380 736 1380 650L1380 130C1380 62 1332 36 1268 36L870 36C802 36 758 74 758 142L758 456C758 524 716 560 646 560L150 560C86 560 50 606 50 675C50 744 86 790 150 790Z';

/** The lane leaves the loop here and runs down the rest of the page. */
const EXIT = 'M50 675V836';

/** Rails with their posts, shoulder, amber edge lines and the lane in between. */
const road = (path: string): string => `
  <path stroke="#d6ddf5" stroke-width="102" stroke-dasharray="3 41" d="${path}"/>
  <path stroke="#7d87ad" stroke-width="94" d="${path}"/>
  <path stroke="#2a3154" stroke-width="86" d="${path}"/>
  <path stroke="#ffb12e" stroke-width="72" d="${path}"/>
  <path stroke="#1f2745" stroke-width="65" d="${path}"/>
  <path stroke="#e8f0ff" stroke-opacity=".7" stroke-width="3" stroke-dasharray="18 22" d="${path}"/>`;

const checkers = Array.from({ length: 8 }, (_, row) => `M${(row % 2) * 8} ${row * 8}h8v8h-8z`).join('');

/** x centres of the four step boards, in track units. Kept in step with `.steps` in the CSS. */
export const CHECKPOINTS = [275, 569, 864, 1158] as const;

/** Where the bottom straight, and so the car's lap, begins. */
export const LAP_START = 150;

/** Coins on the bottom straight, halfway between two checkpoints. */
const COINS = [422, 716, 1011] as const;

/** Sodium lamps beside the road. */
const LAMPS = [
  [350, 736],
  [640, 736],
  [940, 736],
  [1320, 736],
  [1436, 390],
  [1320, 92],
  [1010, 92],
  [810, 330],
  [700, 505],
  [330, 505],
  [106, 737],
] as const;

export const track = (): string => {
  const lamp = uid('lamp');
  return `
<svg class="track" viewBox="0 0 1440 836" aria-hidden="true">
  <radialGradient id="${lamp}"><stop offset="0" stop-color="#ffb03c" stop-opacity=".5"/><stop offset="1" stop-color="#ffb03c" stop-opacity="0"/></radialGradient>
  <g fill="none">
    ${road(EXIT)}
    ${road(LOOP)}
    <path class="curve-marks" stroke="#ffb12e" stroke-width="94" stroke-dasharray="12 26" d="${CURVES}"/>
    <path stroke="#2a3154" stroke-width="86" d="${CURVES}"/>
    <path stroke="#ffb12e" stroke-width="72" d="${CURVES}"/>
    <path stroke="#1f2745" stroke-width="65" d="${CURVES}"/>
    <path stroke="#e8f0ff" stroke-opacity=".7" stroke-width="3" stroke-dasharray="18 22" d="${CURVES}"/>
    <path class="lap" d="${LOOP}"/>
  </g>
  <g>${LAMPS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="74" fill="url(#${lamp})"/><rect x="${x - 6}" y="${y - 4}" width="12" height="8" rx="3" fill="#ffe0ae"/>`).join('')}</g>
  <g fill="#f4f6ff">
    <path transform="translate(172 758)" d="${checkers}"/>
    ${CHECKPOINTS.map((x) => `<rect x="${x - 2}" y="758" width="5" height="64"/>`).join('')}
  </g>
  ${COINS.map((x) => `<g class="coin" data-at="${x - LAP_START}" transform="translate(${x} 790)"><g class="coin-face">${coin(14)}</g><text class="coin-pop" y="-22" text-anchor="middle">+1</text></g>`).join('')}
  <g class="hero-car" style="transform: translate(${CHECKPOINTS[3]}px, 790px)">${racer(PLAYER)}</g>
</svg>`;
};

/** A green highway sign with its white inner rim. */
const sign = (x: number, y: number, w: number, h: number, value: string, anchor: 'start' | 'end'): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="#0b6b47"/><rect x="${x + 2.5}" y="${y + 2.5}" width="${w - 5}" height="${h - 5}" rx="5" fill="none" stroke="#eafff5" stroke-width="1.5"/><text x="${anchor === 'start' ? x + 12 : x + w - 12}" y="${y + h / 2 + 6}" text-anchor="${anchor}">${esc(value)}</text>`;

/**
 * Something on the road of the sample screen. `y` is where it sits when nothing
 * moves; `at` is when, as a share of the loop, it reaches the car.
 */
const falling = (x: number, y: number, at: number, body: string, taken = false): string =>
  `<g transform="translate(${x} 0)"><g class="fall${taken ? ' take' : ''}" style="--y: ${y}; --at: ${((0.64 - at + 1) % 1).toFixed(2)}">${body}</g></g>`;

export const gameScreen = (c: Content): string => `
<svg class="game" viewBox="0 0 500 270" aria-hidden="true">
  <!-- The road runs past the viewBox so that it fills any screen shape; the parent clips it. -->
  <g class="g-road">
    <rect x="76" y="-200" width="348" height="670" fill="#2a3154"/>
    <rect x="90" y="-200" width="320" height="670" fill="#1f2745"/>
    <path d="M95-200v670M405-200v670" stroke="#ffb12e" stroke-width="4"/>
    <path d="M76-200v670M424-200v670" stroke="#7d87ad" stroke-width="4"/>
    <path class="g-posts" d="M76-200v670M424-200v670" stroke="#d6ddf5" stroke-width="10" stroke-dasharray="3 37"/>
    <radialGradient id="screen-lamp"><stop offset="0" stop-color="#ffb03c" stop-opacity=".5"/><stop offset="1" stop-color="#ffb03c" stop-opacity="0"/></radialGradient>
    <g fill="url(#screen-lamp)"><circle cx="62" cy="60" r="64"/><circle cx="438" cy="196" r="64"/></g>
    <g fill="#ffe0ae"><rect x="58" y="56" width="12" height="8" rx="3"/><rect x="430" y="192" width="12" height="8" rx="3"/></g>
  </g>
  <path class="g-lanes" d="M170-200v670M250-200v670M330-200v670" stroke="#e8f0ff" stroke-width="3" stroke-dasharray="20 20" opacity=".7"/>
  <g class="g-play">
    ${falling(130, 70, 0.94, `<g transform="translate(160 0)">${barrier(62, 18)}</g>`)}
    ${falling(130, 150, 0.9, `<g transform="translate(80 0)">${pickup(17)}</g>`, true)}
    ${falling(290, 24, 0.34, `<g class="spin">${coin(11)}</g>`, true)}
    ${falling(290, 64, 0.44, `<g class="spin">${coin(11)}</g>`, true)}
    ${falling(290, 104, 0.54, `<g class="spin">${coin(11)}</g>`, true)}
    <g transform="translate(210 198)"><g class="g-car"><g transform="rotate(-90) scale(.95)">${racer(PLAYER)}</g></g></g>
    <g class="hud">${sign(12, 8, 108, 32, c.screen.turns, 'start')}${sign(380, 8, 108, 32, c.screen.coins, 'end')}</g>
  </g>
</svg>`;

/** A car of the wide picture. `reach` is how far it gets as the reader scrolls past. */
const lane = (x: number, y: number, color: string, reach: number): string =>
  `<g transform="translate(${x} ${y})"><g class="advance" style="--reach: ${reach}"><g transform="scale(1.2)">${racer(color)}</g></g></g>`;

export const raceArt = (label: string, finish: string): string => {
  const lamp = uid('lamp');
  return `
<svg class="race-art" viewBox="0 0 1120 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(label)}">
  <radialGradient id="${lamp}"><stop offset="0" stop-color="#ffb03c" stop-opacity=".45"/><stop offset="1" stop-color="#ffb03c" stop-opacity="0"/></radialGradient>
  <rect y="34" width="1120" height="232" fill="#2a3154"/>
  <rect y="48" width="1120" height="204" fill="#1f2745"/>
  <path stroke="#ffb12e" stroke-width="4" d="M0 53H1120M0 247H1120"/>
  <path stroke="#e8f0ff" stroke-width="3" stroke-dasharray="34 30" opacity=".65" d="M0 101H1120M0 150H1120M0 199H1120"/>
  <path stroke="#7d87ad" stroke-width="4" d="M0 34H1120M0 266H1120"/>
  <path stroke="#d6ddf5" stroke-width="10" stroke-dasharray="3 51" d="M0 34H1120M0 266H1120"/>
  ${[[140, 26], [520, 274], [900, 26]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="96" fill="url(#${lamp})"/><rect x="${x! - 6}" y="${y! - 4}" width="12" height="8" rx="3" fill="#ffe0ae"/>`).join('')}
  ${Array.from({ length: 24 }, (_, i) => `<rect x="${1010 + (i % 3) * 17}" y="${48 + Math.floor(i / 3) * 25.5}" width="17" height="25.5" fill="${((i % 3) + Math.floor(i / 3)) % 2 ? '#10121c' : '#f4f6ff'}"/>`).join('')}
  <text class="paint" transform="translate(988 150) rotate(-90) scale(1 1.5)" text-anchor="middle">${esc(finish)}</text>
  <text class="paint faint" transform="translate(690 150) rotate(-90) scale(1 1.5)" text-anchor="middle">600 m</text>
  ${[392, 436, 480].map((x) => `<g transform="translate(${x} 125)">${coin(13)}</g>`).join('')}
  ${[770, 814].map((x) => `<g transform="translate(${x} 76)">${coin(13)}</g>`).join('')}
  <g transform="translate(568 224) rotate(90)">${barrier(40, 16)}</g>
  <g transform="translate(852 125)">${pickup(17)}</g>
  ${lane(286, 175, PLAYER, 260)}
  ${lane(206, 76, RIVALS[0], 190)}
  ${lane(124, 224, RIVALS[1], 140)}
</svg>`;
};

/** The car of the lane down the left side, pointing right until CSS turns it. */
export const laneCar = (): string =>
  `<svg class="lane-car-svg" viewBox="-124 -40 248 80">${racer(PLAYER)}</svg>`;
