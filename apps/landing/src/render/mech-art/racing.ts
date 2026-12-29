import { arrow, at, box, C, dot, ground, line, many, moon, OUTLINE, oval, shape, sky, star, stars, way } from './kit.ts';

/* One dark outline round everything inside, instead of one on each shape. */
const ink = (...parts: string[]): string => `<g ${OUTLINE}>${parts.join('')}</g>`;

/* A go-kart seen from behind. */
const kart = (x: number, y: number, s: number, color: string): string =>
  at(x, y, box(-27, -17, 10, 17, C.night, 4) + box(17, -17, 10, 17, C.night, 4) + box(-36, -4, 18, 28, C.night, 6) + box(18, -4, 18, 28, C.night, 6) + ink(box(-20, 6, 40, 14, color, 4), shape('M-14 6v-18q14-9 28 0V6z', '#dfe5f5'), box(-22, -3, 44, 8, color, 3), dot(0, -27, 12, color)) + line('M-13-9L-23 3M13-9L23 3', C.cream, 5) + line('M-10-28H10', C.white, 4), `scale(${s})`);

/* The houses of the street, all walls, roofs and windows at once. */
const cottages = (places: readonly (readonly [number, number])[]): string =>
  ink(many(places, ([x, y]) => box(x, y, 26, 20, C.cream, 2)), shape(places.map(([x, y]) => `M${x - 4} ${y + 1}l17-13 17 13z`).join(''), C.red), shape(places.map(([x, y]) => `M${x + 9} ${y + 7}h8v8h-8z`).join(''), C.sign));

/* A snail facing right. */
const snail = (x: number, y: number, shell: string, turn = 0): string =>
  at(x, y, ink(shape('M-36 2Q-30-10-12-10H14Q16-32 28-32T40-18Q40-2 28 2Z', '#ffd9a0')) + line('M24-30l-5-14M34-30l7-13', '#ffd9a0', 5) + ink(dot(19, -45, 5, C.white), dot(41, -44, 5, C.white), dot(-8, -26, 21, shell)) + dot(21, -45, 2.2, C.night) + dot(43, -44, 2.2, C.night) + line('M-8-26a4 4 0 0 1 8 0a8 8 0 0 1-16 0a12 12 0 0 1 24 0a16 16 0 0 1-30 8', C.night, 2.5, 'opacity=".55"') + line('M30-15q4 3 7-1', C.night, 2), `rotate(${turn})`);

/* A racer on a bicycle, bent over the bars. */
const cyclist = (x: number, jersey: string): string =>
  at(x, 122, many([-25, 25], (w) => dot(w, 0, 17, 'none', `stroke="${C.night}" stroke-width="4.5"`) + dot(w, 0, 3, C.night)) +
    line('M-12-24L-22-8-10-4', '#2a3154', 6) +
    line('M-25 0L-3-2-12-24H15L25 0M-3-2L15-24l1-6h8', C.white, 3.5) +
    line('M-12-30L11-43', jersey, 14) +
    line('M-12-29L7-20 0-3', C.night, 7) +
    line('M10-42L18-28', C.cream, 5) +
    ink(dot(19, -52, 9, C.cream), shape('M9-52q0-13 12-13t11 10l-12-1z', jersey)) + dot(23, -50, 2, C.night));

/* An explorer at a run, facing right. */
const explorer = (x: number, y: number, shirt: string): string =>
  at(x, y, line('M-2-24L-14-13-27-17', '#3b2a5c', 7) + line('M0-24L14-15 11 0h7', '#3b2a5c', 7) + line('M3-42L-12-37-19-46', C.cream, 5) + line('M-1-24L6-45', shirt, 15) + line('M4-41L17-33 27-42', C.cream, 5) + ink(dot(10, -57, 11, C.cream)) + dot(15, -57, 2.2, C.night) + oval(16, -50, 3, 3.5, C.night) + ink(oval(9, -66, 18, 4.5, C.wood), shape('M0-67q1-12 10-12t9 12z', C.wood)));

/* A skier on a slope that falls to the right. */
const skier = (x: number, y: number, ski: string, legs: string, coat: string, face: string, helmet: string, more = ''): string =>
  `<g transform="translate(${x} ${y}) rotate(19)"${more}>${line('M-28 0H24q7 0 10-6', ski, 4) + line('M-10-3L5-14-9-25', legs, 7) + line('M-9-26L8-40', coat, 14) + line('M5-38L18-27', coat, 6) + line('M18-27L-12-8', ski, 2.5) + dot(15, -50, 9, face) + shape('M5-50q0-13 12-12t9 9l-9 1z', helmet) + box(17, -52, 9, 5, C.night, 2)}</g>`;

const crate = (x: number, y: number, s: number): string => box(x, y, s, s, '#d59a55', 3) + line(`M${x + 5} ${y + 5}l${s - 10} ${s - 10}M${x + s - 5} ${y + 5}l${10 - s} ${s - 10}`, '#8a5a2a', 3);

/* The round ends every stroke of the kit repeats are said once for the whole scene. */
const ROUND = ' stroke-linecap="round" stroke-linejoin="round"';
const compact = <K extends string>(scenes: Record<K, string>): Record<K, string> =>
  Object.fromEntries(Object.entries<string>(scenes).map(([key, svg]) => [key, `<g${ROUND}>${svg.replaceAll(ROUND, '').replaceAll(' stroke-linejoin="round"', '')}</g>`])) as Record<K, string>;

export const racing = compact({
  /* Four go-karts down a hillside street. */
  'lane-race': [
    sky('#3c2a66'),
    moon(280, 24, 11),
    shape('M0 52Q70 24 140 44H180Q250 20 320 48V160H0Z', '#24705a'),
    shape('M134 44h52l128 116H6z', '#4a5278'),
    line('M134 44L6 160M186 44l128 116', C.white, 4, 'stroke-dasharray="12 10"'),
    line('M151 44l-42 116M169 44l42 116', C.sign, 2.5, 'stroke-dasharray="14 12"'),
    cottages([[18, 56], [62, 46], [234, 46], [276, 62]]),
    /* The finish across the far end. */
    box(128, 18, 4, 28, C.white, 1) + box(188, 18, 4, 28, C.white, 1) + box(128, 14, 64, 16, C.white, 2, OUTLINE) + many([0, 1, 2, 3, 4, 5, 6, 7], (i) => box(128 + i * 8, i % 2 ? 22 : 14, 8, 8, C.night, 0)),
    kart(150, 56, 0.32, C.lime),
    kart(184, 72, 0.5, C.amber),
    kart(210, 104, 0.85, C.magenta),
    line('M92 142v12M118 142v12', C.amber, 7) + kart(105, 122, 1.2, C.cyan),
    way('M110 76Q130 58 154 68', C.white, 4),
    arrow(153, 69, 8, 28, C.white),
  ].join(''),

  /* Snails on a garden path, one in the other's slime. */
  'item-race': [
    sky('#2f7d45'),
    line(many([[30, 40], [96, 28], [176, 44], [292, 38], [52, 148], [250, 150]] as const, ([x, y]) => `M${x} ${y}v-8m0 8l8-2m-8 2l5 7m-5-7l-5 7m5-7l-8-2`), '#ffd1ec', 7),
    line(many([[30, 40], [96, 28], [176, 44], [292, 38], [52, 148], [250, 150]] as const, ([x, y]) => `M${x} ${y}h.1`), C.sign, 8),
    box(0, 84, 320, 54, '#dcb47c', 0),
    line('M0 84h320M0 138h320', '#a8683a', 4),
    /* The slime the leader leaves, and the one who slides on it. */
    shape('M184 121q-14-4-28 1t-30-1q-16-3-26 5t8 9q14 5 30 0t30 2q14 2 16-4z', '#a6f04a', 'opacity=".9"') + line('M112 129q8-4 16 0M150 127q8 4 18 0', C.white, 2.5),
    snail(68, 117, C.cyan, -16),
    line('M16 92q-8 12 0 26M26 98q-5 8 0 15M118 62l8-8M128 74l12-4M108 56l2-12', C.white, 3.5),
    snail(214, 122, C.magenta),
    /* The thing to pick up, just ahead. */
    dot(285, 106, 25, C.sign, 'opacity=".4"') + ink(box(270, 94, 30, 28, C.amber, 6), star(285, 108, 10, C.white)),
    way('M256 90Q270 76 282 84', C.white, 4),
  ].join(''),

  /* Out of the shelter of the rider in front, and past. */
  slipstream: [
    sky('#7fd6e6'),
    line('M24 30q6-7 12 0 6-7 12 0M278 20q5-6 10 0 5-6 10 0', C.night, 2.5),
    box(0, 78, 320, 50, '#1a7fa8', 0),
    line('M14 94q9-5 18 0t18 0M168 90q9-5 18 0t18 0M262 104q9-5 18 0t18 0', C.white, 2.5, 'opacity=".7"'),
    ground(126, '#4a5278'),
    line('M0 150h320', C.white, 3, 'stroke-dasharray="18 14"'),
    /* The headwind goes over the one in front. */
    line('M310 64H266Q238 42 200 58T162 74M310 86H266M306 106h-32', C.white, 3.5),
    cyclist(108, C.magenta),
    cyclist(220, C.amber),
    box(62, 24, 76, 18, C.night, 9) + box(66, 28, 52, 10, C.lime, 5) + shape('M52 20l-10 15h8l-3 13 12-18h-8z', C.sign, OUTLINE),
    way('M146 56C170 18 244 14 284 42', C.night, 4.5),
    arrow(285, 43, 9, 40, C.night),
    line('M40 76h22M34 90h24M42 104h18', C.white, 3),
  ].join(''),

  /* Explorers, the boulder behind them and the gate ahead. */
  getaway: [
    sky('#5a3b2a'),
    line('M0 30h320M0 64h320M0 98h320M52 0v30M156 0v30M262 0v30M100 30v34M206 30v34M150 64v34M236 64v34', '#432a1e', 3),
    ground(130, '#2a1a12'),
    line('M0 131h320', '#b98a5a', 3),
    shape('M248 130V66a32 32 0 0 1 64 0v64z', '#d9b074', OUTLINE) + shape('M258 130V68a22 22 0 0 1 44 0v62z', '#fff2b0') + line('M270 58v72M290 58v72', '#e8c86a', 3),
    dot(62, 87, 43, '#a99a8c', OUTLINE) + line('M38 62l16 12-6 16M84 70l-10 14 14 16M50 112l18-8 8 14', '#6e5f54', 3.5) + dot(76, 62, 6, '#c9bcae') + dot(42, 98, 5, '#c9bcae'),
    line('M14 60q-8 22 0 44M106 44q14 12 18 30', C.cream, 3.5),
    dot(108, 126, 8, C.cream, 'opacity=".6"') + dot(122, 130, 5, C.cream, 'opacity=".6"') + dot(20, 128, 7, C.cream, 'opacity=".6"'),
    explorer(155, 130, C.cyan),
    shape('M176 130l8-13 9 3 6 10zM196 130l6-8 8 8z', '#a99a8c', OUTLINE),
    explorer(214, 112, C.amber),
    way('M234 34Q262 26 276 50', C.sign, 4),
    arrow(276, 52, 8, 62),
  ].join(''),

  /* A skier after the see-through skier of the best run. */
  'ghost-race': [
    sky('#1b2a5e'),
    stars([[30, 18], [70, 32], [160, 20], [244, 14], [300, 70], [186, 46]]),
    shape('M0 86L70 34l50 52 50-22 150 100H0z', '#33467f'),
    shape('M0 44l320 110v6H0z', '#e8f0ff'),
    line('M10 52l64 22M20 66l52 18', '#9db4e0', 3),
    skier(214, 118, '#9ff4ff', '#4fd8f5', '#22e6ff', '#c8fbff', '#4fd8f5', ' opacity=".55"'),
    line('M150 55l30 10M142 70l24 8M162 46l18 6', C.cyan, 3.5, 'opacity=".6"'),
    skier(104, 80, C.night, '#2a3154', C.magenta, C.cream, C.sign),
    line('M268 137v-30M302 149v-30', C.night, 3) + shape('M268 107l18 5-18 8zM302 119l-18-3 18 14z', C.red),
    box(276, 15, 8, 6, C.cream, 1) + dot(280, 36, 17, C.cream, OUTLINE) + line('M280 36V25M280 36l8 5', C.night, 3),
  ].join(''),

  /* A hovercraft sliding round the crates on the dock. */
  'drift-circuit': [
    sky('#565f8a'),
    shape('M320 92q-92 4-128 68h128z', '#12719c'),
    line('M320 92q-92 4-128 68', C.sign, 5, 'stroke-dasharray="14 8"'),
    line('M250 130q8-5 16 0t16 0M224 150q8-5 16 0t16 0', '#8fd3ff', 2.5),
    ink(crate(12, 12, 34), crate(12, 50, 28), crate(50, 12, 26), crate(136, 100, 40), crate(180, 96, 30), crate(150, 68, 30)),
    /* The slide: marks on the dock and spray behind. */
    line('M64 160C54 76 118 28 202 30M98 160C92 96 136 58 204 60', C.night, 6, 'opacity=".55"'),
    many([[192, 34, 10], [176, 50, 13], [162, 36, 9], [146, 46, 7], [184, 66, 7]] as const, ([x, y, r]) => dot(x, y, r, C.white, 'opacity=".75"')),
    at(235, 52, oval(0, 0, 44, 27, C.night) + oval(0, 0, 37, 20, C.cyan) + shape('M16-18Q40-12 40 0T16 18Q26 0 16-18Z', C.amber) + box(2, -11, 16, 22, '#0b1330', 7) + ink(dot(-2, 0, 7, C.sign), dot(-24, -9, 9, '#dfe5f5'), dot(-24, 9, 9, '#dfe5f5')) + line('M-29-14l10 10M-29-4l10-10M-29 4l10 10M-29 14l10-10', C.night, 2), 'rotate(38)'),
    arrow(294, 46, 11, 0, C.white),
    star(78, 50, 8) + star(100, 27, 11) + star(134, 16, 9),
  ].join(''),
});
