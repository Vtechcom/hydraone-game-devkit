import { arrow, at, box, burst, C, coin, dot, eyes, ground, line, many, OUTLINE, oval, shape, sky, star, way } from './kit.ts';

/* One dark outline round everything inside, instead of one on each shape. */
const ink = (...parts: string[]): string => `<g ${OUTLINE}>${parts.join('')}</g>`;

const pearl = (x: number, y: number, r: number): string => ink(dot(x, y, r, '#f4f0ff')) + dot(x - r * 0.3, y - r * 0.3, r * 0.3, C.white);

const sewing = (x: number, y: number, r: number, color: string): string =>
  dot(x, y, r, color, OUTLINE) + dot(x, y, r * 0.66, 'none', `stroke="${C.night}" stroke-width="1.5" opacity=".5"`) + many([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const, ([a, b]) => dot(x + a * r * 0.24, y + b * r * 0.24, r * 0.14, C.night));

/* The lawn of safe squares: a column and a row give the corner of a tile. */
const spot = (c: number, r: number): readonly [number, number] => [18 + c * 44, 14 + r * 45];
const turf = (cells: readonly (readonly [number, number])[]): string =>
  line(cells.map(([c, r]) => `M${spot(c, r)[0] + 5} ${spot(c, r)[1] + 37}h30`).join(''), '#3f8a2c', 9) +
  many(cells, ([c, r]) => box(...spot(c, r), 40, 36, '#74c94c', 6)) +
  line(cells.map(([c, r]) => `M${spot(c, r)[0] + 8} ${spot(c, r)[1] + 14}l3-6 3 6m10 14l3-6 3 6`).join(''), '#3f8a2c', 2.5);
const soil = (c: number, r: number, inner: string): string => {
  const [x, y] = spot(c, r);
  return box(x, y, 40, 41, '#c99a68', 6) + at(x + 20, y + 20, inner);
};
/* The clue: how many hedgehogs sleep next door. */
const clue = (n: 1 | 2): string => (n === 1 ? dot(0, 0, 7, C.night) : dot(-8, 0, 7, C.night) + dot(8, 0, 7, C.night));
/* The bulbs found so far, down the first column. */
const bulbs =
  shape([0, 1, 2].map((r) => `M38 ${30 + r * 45}q14 8 8 16h-16q-6-8 8-16z`).join(''), '#e8b06a', OUTLINE) +
  line([0, 1, 2].map((r) => `M38 ${30 + r * 45}v-8`).join(''), '#1f8a4c', 3) +
  shape([0, 1, 2].map((r) => `M31 ${15 + r * 45}l3 4 4-5 4 5 3-4v7q-7 7-14 0z`).join(''), C.magenta);

const hut = (x: number, y: number): string => ink(box(x - 15, y - 14, 30, 18, C.wood, 2), shape(`M${x - 21} ${y - 13}l21-16 21 16z`, C.cream), box(x - 5, y - 8, 9, 12, C.sign, 1));
const gas = (x: number, y: number): string => box(x - 2.5, y - 23, 5, 6, C.white, 1) + ink(box(x - 6, y - 19, 12, 23, C.red, 5));

/* Coins seen from the side, piled up: one column, a line for each coin and the top one seen from above. */
const pile = (x: number, n: number): string => {
  const top = 134 - (n - 1) * 11;
  const edges = Array.from({ length: n - 1 }, (_, i) => `M${x - 15} ${top + 8 + i * 11}c0 8 30 8 30 0`).join('');
  return ink(shape(`M${x - 15} ${top}V138c0 8 30 8 30 0V${top}z`, '#e0a018'), oval(x, top, 15, 6, '#ffcb3d')) + (n > 1 ? line(edges, C.night, 2.5) : '');
};

/* The round ends every stroke of the kit repeats are said once for the whole scene. */
const ROUND = ' stroke-linecap="round" stroke-linejoin="round"';
const compact = <K extends string>(scenes: Record<K, string>): Record<K, string> =>
  Object.fromEntries(Object.entries<string>(scenes).map(([key, svg]) => [key, `<g${ROUND}>${svg.replaceAll(ROUND, '').replaceAll(' stroke-linejoin="round"', '')}</g>`])) as Record<K, string>;

export const risk = compact({
  /* A diver with a bag of pearls, a boat above and a shark coming. */
  'bank-or-push': [
    sky('#f0a06a'),
    box(0, 34, 320, 126, '#0d4a7c', 0),
    line('M0 34q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0', '#9fe6ff', 3),
    ground(146, '#d9b679'),
    pearl(46, 18, 5) + pearl(56, 16, 6) + pearl(66, 19, 5) + box(36, 19, 40, 14, C.wood, 3, OUTLINE) + shape('M14 30h88L90 46H28z', '#b5452f', OUTLINE),
    at(150, 88, line('M-22 6L-44 10M-20 0L-42-8', '#2a3154', 9) + shape('M-42 6l-20 2 2 12zM-40-9l-18-10 0 13z', C.amber, OUTLINE) + box(-24, -20, 26, 11, C.sign, 5, OUTLINE) + oval(-6, 0, 22, 12, '#2a3154', OUTLINE) + dot(22, -8, 14, C.cream, OUTLINE) + box(20, -15, 17, 13, '#9fe6ff', 5, OUTLINE) + dot(30, -8, 2.5, C.night) + line('M2 6L22 24', C.cream, 6)),
    shape('M166 106q-14 14-6 26 8 8 22 2 8-10-4-28z', '#e9d7a8', OUTLINE) + pearl(167, 122, 6) + pearl(177, 126, 5) + pearl(172, 114, 5),
    /* More pearls lie further down. */
    ink(shape('M58 132q-4-26 24-28t28 24l-10-3-8 5-8-6-9 6-8-5z', '#e58ac6'), shape('M56 134h56q-6 18-28 18t-28-18z', '#c86fb0')) + line('M84 108v12M70 112l6 11M98 112l-6 11', '#a0508c', 2.5) + pearl(84, 133, 8),
    way('M132 112Q124 120 116 126', C.white, 4.5),
    arrow(114, 127, 8, 145, C.white),
    dot(196, 62, 4, '#9fe6ff', 'opacity=".8"') + dot(202, 50, 2.5, '#9fe6ff'),
    at(256, 90, shape('M-6-17L12-42 20-15Z', '#a9bcd0', OUTLINE) + shape('M-48 4Q-26-22 12-18L38-6 54-24 49 2 55 28 36 10Q6 28-28 17Z', '#a9bcd0', OUTLINE) + shape('M-28 14Q4 20 32 8 6 26-28 17Z', C.white) + shape('M-45 5l29 1-18 11z', C.night) + shape('M-42 5l4 6 4-6 4 6 4-6z', C.white) + dot(-26, -5, 3.5, C.night) + line('M-33-13l13 4', C.night, 3) + line('M-4-2v12M4-3v12', C.night, 2, 'opacity=".5"')),
    way('M128 68Q104 60 88 55', C.sign, 4.5),
    arrow(86, 54, 9, -160),
  ].join(''),

  /* A mole under the tailor's shop, after lost buttons. */
  'dig-deeper': [
    sky(C.earth),
    box(0, 0, 320, 44, '#3a4a80', 0),
    box(106, 16, 92, 28, C.cream, 2, OUTLINE) + shape('M98 18l14-10h80l14 10z', C.red, OUTLINE) + box(114, 22, 30, 18, C.sea, 2) + shape('M123 24h12l-3 7 4 9h-14l4-9z', C.magenta) + line('M158 25l18 12M158 37l18-12', C.night, 2.5) + dot(156, 24, 3.5, 'none', `stroke="${C.night}" stroke-width="2"`) + dot(156, 38, 3.5, 'none', `stroke="${C.night}" stroke-width="2"`),
    line('M0 45h320', '#4fae4a', 6),
    line('M70 46v34h30v32h58', '#2a160e', 30),
    shape('M180 100l78-20v52l-78-20z', C.sign, 'opacity=".28"'),
    shape('M16 72l18-10 16 8-4 16-24 2zM196 150l14-14 20 4 4 12zM204 62l12-6 14 6-6 10h-14z', '#8d7b70', OUTLINE),
    at(150, 112, oval(0, 4, 24, 18, '#7b80ad', OUTLINE) + shape('M16-6q16 2 22 11-10 6-22 5z', '#ff9ab0', OUTLINE) + dot(39, 5, 4, C.red) + line('M10-1l7 2', C.night, 3) + shape('M-8-10q2-16 16-16t15 16z', C.amber, OUTLINE) + dot(19, -15, 5, C.white, OUTLINE) + oval(14, 20, 9, 5, '#ff9ab0', OUTLINE) + oval(-12, 20, 9, 5, '#ff9ab0', OUTLINE) + line('M20 22l5 3M16 24l2 4', C.cream, 2)),
    sewing(250, 106, 16, C.red),
    sewing(46, 130, 13, C.cyan),
    sewing(268, 64, 9, C.lime),
    way('M194 112H226', C.white, 4),
    line('M84 138l-6 8M94 140v10M72 130l-9 3', C.cream, 2.5),
    /* The air that is left. */
    box(290, 54, 18, 92, C.night, 9, `stroke="${C.cream}" stroke-width="2"`) + box(294, 114, 10, 28, C.red, 4) + dot(299, 34, 8, '#9fe6ff', OUTLINE) + dot(296, 31, 2.5, C.white) + dot(286, 44, 4, '#9fe6ff'),
  ].join(''),

  /* A lawn, the clues, a stake on a suspect and a hedgehog. */
  'safe-squares': [
    sky('#173d24'),
    soil(0, 0, ''),
    soil(0, 1, ''),
    soil(0, 2, ''),
    bulbs,
    soil(1, 0, clue(1)),
    soil(1, 1, clue(1)),
    soil(2, 0, clue(2)),
    soil(1, 2, clue(1)),
    soil(2, 2, clue(1)),
    turf([[2, 1], [3, 0], [3, 1], [3, 2], [4, 0], [4, 1], [4, 2]]),
    /* A hedgehog under one tile, a stake in another. */
    at(172, 31, shape('M-20 13l2-9-6-4 9-3-4-8 10 2v-10l8 7 5-9 4 10 9-4-2 9 8 4-8 5 2 10z', '#6a4024', OUTLINE) + oval(6, 9, 12, 9, '#f2c99a', OUTLINE) + dot(3, 7, 2, C.night) + dot(10, 7, 2, C.night) + dot(18, 11, 2.8, C.night)),
    line('M122 90V66', C.cream, 4) + shape('M123 64l22 7-22 8z', C.red, OUTLINE),
    box(150, 59, 40, 36, 'none', 6, `stroke="${C.sign}" stroke-width="4"`),
    /* The gardener. */
    shape('M254 152v-34a24 20 0 0 1 48 0v34z', '#2f7fd0', OUTLINE) + dot(278, 84, 18, C.cream, OUTLINE) + eyes(274, 84, 10, 3.4, [-1.4, 0]) + line('M270 94q5 3 9 0', C.night, 2) + oval(278, 70, 31, 8, C.sign, OUTLINE) + shape('M262 69q1-19 16-19t16 19z', C.sign, OUTLINE),
    line('M262 120L232 100', C.cream, 8) + shape('M236 108L206 94q8-12 20-11l18 13z', '#c9d2e8', OUTLINE),
    way('M214 90Q204 84 196 82', C.white, 4),
  ].join(''),

  /* A balloon, the near hut and the richer one past the storm. */
  'fuel-budget': [
    sky('#6a4a8c'),
    dot(176, 152, 44, '#ff9a7a', 'opacity=".75"'),
    shape('M0 160v-44l50-30 46 52 50-22 52 40 48-92 74 76v20z', '#2b2350'),
    shape('M231 94l15-30 22 23-10-3-8 8-7-5z', C.white),
    hut(48, 90) + gas(74, 90),
    hut(246, 66) + gas(272, 70) + gas(286, 74) + gas(300, 80),
    at(128, 50, shape('M-10 26Q-32 6-32-10a32 30 0 0 1 64 0q0 16-22 36z', C.red, OUTLINE) + shape('M-11 25Q-22-6 0-40 22-6 11 25z', C.cream) + line('M-9 28l1 14M9 28l-1 14', C.cream, 2) + shape('M-5 36q-2-8 5-13 7 5 5 13z', C.amber) + box(-12, 42, 24, 17, C.wood, 3, OUTLINE)),
    way('M112 100Q92 106 76 100', C.mint, 5),
    arrow(73, 98, 8, -155, C.mint),
    way('M150 100Q196 110 230 80', C.sign, 5),
    arrow(232, 78, 8, -40),
    oval(196, 46, 24, 12, '#d6dbf0') + dot(186, 40, 11, '#d6dbf0') + dot(204, 36, 13, '#d6dbf0') + shape('M196 54l-9 14h8l-4 12 13-17h-8l5-9z', C.sign, OUTLINE),
    /* The tank is nearly empty. */
    dot(44, 36, 28, C.cream, OUTLINE) + line('M26 36a18 18 0 0 1 36 0', C.night, 4) + line('M26 36a18 18 0 0 1 5-13', C.red, 6) + line('M44 38L28 28', C.night, 3.5) + dot(44, 38, 4.5, C.night) + shape('M44 44q10 10 0 14-10-4 0-14z', C.amber, OUTLINE),
  ].join(''),

  /* A juggler, and a pile that grows with every catch. */
  'chain-multiplier': [
    sky('#5a1b4e'),
    shape('M70 0h52l60 142H10z', C.cream, 'opacity=".13"'),
    ground(142, '#2c0d28'),
    way('M50 90C40 2 152 2 142 90', C.white, 3.5),
    line('M84 116l-8 28M108 116l8 28', '#2a3154', 10),
    line('M82 90L62 100 50 96M110 90l20 10 12-4', C.cream, 7),
    shape('M78 120V94a18 16 0 0 1 36 0v26z', C.cyan, OUTLINE) + line('M80 100h32M79 112h34', C.white, 4),
    dot(96, 62, 17, C.cream, OUTLINE) + eyes(96, 58, 12, 4, [0, -1.6]) + line('M88 70q8 7 16 0', C.night, 2.5) + shape('M82 50q14-18 28 0z', C.red, OUTLINE),
    dot(50, 82, 11, C.lime, OUTLINE) + dot(96, 22, 11, C.amber, OUTLINE) + dot(142, 82, 11, C.magenta, OUTLINE),
    pile(176, 1) + pile(212, 3) + pile(248, 5) + pile(284, 7),
    way('M170 110Q226 94 260 48', C.sign, 4.5),
    arrow(262, 45, 9, -52),
    star(286, 38, 17),
    burst(286, 38, 28),
  ].join(''),

  /* A magpie weighed down on the way to its nest. */
  'heavy-loot': [
    sky('#d9774c'),
    dot(64, 132, 40, C.sign, 'opacity=".45"'),
    ground(150, '#5b2a3a'),
    line('M314 150V60M314 122q-30 4-72-2M314 80l-20-16', '#4a2b1c', 11),
    shape('M248 98h52q-2 24-26 24t-26-24z', '#8a5a2a', OUTLINE) + line('M250 104l46 10M254 114l42-12M248 98l-8-6M300 98l8-8', '#d9a860', 2.5),
    at(114, 56, shape('M-22 4L-78-18-72-6-82-4-24 18Z', '#10142e', OUTLINE) + oval(0, 6, 31, 21, '#10142e', OUTLINE) + oval(4, 16, 22, 10, C.white) + dot(30, -6, 16, '#10142e', OUTLINE) + shape('M42-10l22 7-20 7z', C.sign, OUTLINE) + dot(34, -10, 5, C.white) + dot(35, -9, 2.5, C.night) + line('M28-18l13 3', C.white, 2) + shape('M14 2C10-22-10-38-44-42l10 11-13 1 14 9-12 4 17 7-8 6Q-14 14 14 2Z', '#2486b5', OUTLINE) + shape('M6 0C0-14-12-24-26-27q8 20 32 27z', C.white)),
    shape('M52 18q5 8 0 11-5-3 0-11zM176 24q5 8 0 11-5-3 0-11z', '#9fe6ff', OUTLINE),
    line('M106 80l8 14M128 80l-8 14', C.sign, 3.5),
    shape('M104 92h28q28 20 22 38-6 16-36 16t-36-16q-6-18 22-38z', '#c9a36a', OUTLINE) + line('M103 96h30', C.red, 5),
    line('M90 100L70 82', '#dfe5f5', 6) + oval(67, 79, 8, 11, '#dfe5f5', `transform="rotate(-45 67 79)" ${OUTLINE}`) + coin(102, 114, 11) + coin(128, 126, 10) + shape('M126 96l12-10 12 10-12 16z', C.cyan, OUTLINE) + dot(100, 134, 8, 'none', `stroke="${C.sign}" stroke-width="4"`),
    coin(48, 126, 9) + dot(176, 138, 7, 'none', `stroke="${C.sign}" stroke-width="4"`) + line('M46 104v10M58 108v8M174 118v10', C.white, 2.5),
    way('M164 108Q206 150 248 92', C.white, 4.5),
    arrow(250, 89, 8, -54, C.white),
  ].join(''),
});
