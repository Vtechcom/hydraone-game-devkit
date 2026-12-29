import { arrow, at, box, burst, C, card, coin, cross, dot, eyes, line, many, OUTLINE, oval, padlock, person, shape, sky, star, stars, tick, way } from './kit.ts';

/* Shapes that state a stroke of their own: lines, and figures with an outline. */
const STROKED = /(?:<(?:circle|rect|ellipse|path)\b[^>]*? stroke="[^>]*\/>){2,}/g;
const share = (run: string): string => (run.split(OUTLINE).length > 2 ? `<g ${OUTLINE}>${run.replaceAll(` ${OUTLINE}`, '')}</g>` : run);
/** Neighbours with the same dark outline share it through one group, to keep a scene light. */
export const slim = (scenes: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(scenes).map(([id, svg]) => [id, svg.replace(STROKED, share).replaceAll('.0 ', ' ')]));
/** Many round spots of one colour as a single path. */
export const spots = (points: readonly (readonly [number, number])[], r: number, fill: string): string =>
  shape(many(points, ([x, y]) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`), fill);

/* A paper boat: a folded peak over a flat hull. */
const boat = (x: number, y: number, trim: string): string =>
  at(x, y, shape('M-22 0L0-34 22 0Z', C.white, OUTLINE) + line('M0-30V-2', '#b9c3e0', 2) + shape('M-40-2H40L26 18H-26Z', C.white, OUTLINE) + shape('M-33 6H33L30 11H-30Z', trim));

/* The three things a wizard can pick. */
const flame = shape('M1-18C10-8 15 0 13 8 11 15 6 18 0 18-8 18-13 13-13 5-13-2-7-5-6-11-3-8-1-6-1-3 2-7 3-12 1-18Z', C.red, OUTLINE) + shape('M1 1C6 6 7 9 6 12 5 15 3 16 0 16-4 16-6 13-6 10-6 6-2 5 1 1Z', C.sign);
const drop = shape('M0-18C8-6 13 0 13 6A13 12 0 0 1-13 6C-13 0-8-6 0-18Z', '#2f9bff', OUTLINE) + line('M-7 6a7 7 0 0 0 5 7', C.white, 2.5);
const leaf = shape('M-13 13C-17-7 0-18 15-15 17 2 5 17-13 13Z', C.lime, OUTLINE) + line('M-13 13Q-2 2 8-8', C.green, 2.5);

const wizard = (x: number, robe: string, look: number): string =>
  at(
    x,
    96,
    shape('M-28 56L-15 2Q0-8 15 2L28 56Z', robe, OUTLINE) +
      dot(0, -12, 15, C.cream, OUTLINE) +
      shape('M-13-6Q-9 24 0 26 9 24 13-6 0 4-13-6Z', C.white, OUTLINE) +
      eyes(look * 2, -13, 11, 3.6, [look, 0]) +
      shape(`M-17-22L${-look * 8}-64 17-22Z`, robe, OUTLINE) +
      box(-25, -26, 50, 8, robe, 4, OUTLINE) +
      star(0, -36, 6),
  );

/* A trader behind the counter, in a wrapped hat. */
const trader = (x: number, coat: string, hat: string, look: number, brows: string): string =>
  at(
    x,
    82,
    shape('M-30 40V20Q0-6 30 20V40Z', coat, OUTLINE) +
      dot(0, -6, 17, C.cream, OUTLINE) +
      eyes(look * 3, -7, 12, 3.8, [look * 1.4, 0.4]) +
      line(brows, C.night, 2.5) +
      line(`M${look * 3 - 9} 4q9-5 18 0`, C.earth, 4) +
      oval(0, -20, 21, 10, hat, OUTLINE) +
      line('M-16-22q14 8 30-4', C.white, 2.5) +
      dot(0, -30, 4, C.sign, OUTLINE),
  );

const hive = (x: number, y: number, s = 1): string =>
  at(x, y, shape('M-13 11Q-14-13 0-14 14-13 13 11Z', C.amber, OUTLINE) + line('M-11-4H11M-13 3H13', '#a86a00', 2) + shape('M-4 11V8a4 4 0 0 1 8 0v3Z', C.night), `scale(${s})`);
const bee = (x: number, y: number): string => at(x, y, oval(-2, -4, 3, 4, C.white) + oval(0, 0, 6, 4, C.sign, `stroke="${C.night}" stroke-width="1.5"`) + line('M0-3v6', C.night, 1.8));

/* Flower beds of one gardener: five petals round each centre. */
const flowers = (beds: readonly (readonly [number, number])[], petal: string): string => {
  const at5 = beds.flatMap(([c, r]) => [[0, -6], [6, -2], [4, 5], [-4, 5], [-6, -2]].map(([dx, dy]) => [105 + c * 36 + dx!, 39 + r * 41 + dy!] as const));
  return spots(at5, 4, petal) + spots(beds.map(([c, r]) => [105 + c * 36, 39 + r * 41] as const), 3.4, C.sign);
};

const gardener = (x: number, shirt: string, look: number): string =>
  at(
    x,
    96,
    shape('M-22 40V14Q0-6 22 14V40Z', shirt, OUTLINE) +
      box(-10, 16, 20, 24, C.green, 3) +
      dot(0, -8, 15, C.cream, OUTLINE) +
      eyes(look * 3, -5, 10, 3.4, [look, 0.4]) +
      line(`M${look * 3 - 4} 3q4 3 8 0`, C.night, 2) +
      oval(0, -17, 25, 7, C.amber, OUTLINE) +
      shape('M-13-18Q-12-32 0-32 12-32 13-18Z', C.amber, OUTLINE) +
      line('M-12-21H12', shirt, 4),
  );

/* A small crab with open pincers; `shell` tells yours from the others. */
const pincer = (x: number): string => shape(`M${x}-11l-4-7a8 8 0 1 0 8 0z`, 'inherit', OUTLINE);
const crab = (x: number, y: number, shell: string, s = 1, turn = 0): string =>
  at(
    x,
    y,
    `<g fill="${shell}">` +
      line('M-13 2l-8 3-3 7M-11 7l-6 6M13 2l8 3 3 7M11 7l6 6M-12-3l-7-5M12-3l7-5M-5-7v-7M5-7v-7', shell, 3.5) +
      pincer(-22) +
      pincer(22) +
      oval(0, 0, 15, 10, shell, OUTLINE) +
      eyes(0, -15, 10, 3.8, [0, 0.6]) +
      '</g>',
    `scale(${s}) rotate(${turn})`,
  );

export const duels: Record<string, string> = slim({
  /* Two friends blow their paper boats to the flag; both coins are locked for the winner. */
  'winner-takes-both': [
    sky(C.sea),
    line('M70 30q10-6 20 0t20 0M232 34q10-6 20 0t20 0M96 140q10-6 20 0t20 0M20 100q10-6 20 0', '#4fa8d8', 2.5),
    line('M62 96H272', C.cream, 2) + many([80, 116, 152, 188, 224, 260], (x) => dot(x, 96, 4.5, C.red, OUTLINE)),
    line('M288 42V142', C.cream, 4) + many([0, 1, 2], (c) => many([0, 1, 2], (r) => box(264 + c * 8, 44 + r * 8, 8, 8, (c + r) % 2 ? C.night : C.white, 0))),
    person(28, 66, C.magenta, 1.4) + person(28, 124, C.cyan, 1.4),
    many([49, 107], (y) => eyes(31, y, 9, 2.8, [1.2, 0]) + dot(36, y + 8, 2.6, C.night)),
    line('M48 54q10-3 18 1M46 63h14M48 112q10-3 18 1M46 121h14', C.white, 2.5),
    line('M62 80h28M60 72h18', '#9fe6ff', 2.5),
    boat(112, 74, C.magenta),
    line('M146 138h30M158 128h20', '#9fe6ff', 3),
    boat(220, 124, C.cyan),
    way('M188 34Q230 40 222 82', C.sign, 4) + arrow(221, 86, 9, 108),
    box(122, 10, 70, 40, '#bfeaff', 7, `opacity=".92" ${OUTLINE}`) + coin(141, 30, 12) + coin(170, 30, 12) + padlock(193, 40, 0.9),
    burst(268, 124, 11, C.white),
  ].join(''),

  /* Two wizards show fire and water in the same instant. */
  'choose-then-show': [
    sky('#3a2a5c'),
    stars([[20, 24], [86, 16], [232, 20], [298, 44], [96, 140], [226, 138]]),
    many([[128, flame], [160, drop], [192, leaf]] as const, ([x, icon]) => dot(x, 28, 14, '#dfe5f5') + at(x, 28, icon, 'scale(.6)')),
    burst(160, 90, 24),
    wizard(44, '#c2289f', 1),
    wizard(276, '#1f9a6b', -1),
    line('M58 108Q76 118 94 98', C.night, 12) + line('M58 108Q76 118 94 98', '#c2289f', 8),
    line('M262 108Q244 118 226 98', C.night, 12) + line('M262 108Q244 118 226 98', '#1f9a6b', 8),
    card(112, 90, C.cream, -9, at(0, 0, flame, 'scale(1.2)'), 46, 62),
    card(208, 90, C.cream, 9, at(0, 0, drop, 'scale(1.2)'), 46, 62),
    dot(94, 104, 6, C.cream, OUTLINE) + dot(226, 104, 6, C.cream, OUTLINE),
  ].join(''),

  /* A trader swears the sealed crate holds chillies; there is an old boot in it. */
  'bluffing-cards': [
    sky('#1f5560'),
    many([0, 1, 2, 3, 4, 5, 6, 7], (i) => shape(`M${i * 40} 0h40v14q-20 16-40 0z`, i % 2 ? C.cream : C.red)),
    trader(52, '#b23a8f', C.sign, 1, 'M-8 -17q5-4 9-1M7-18q5-2 9 1'),
    trader(268, '#2f7d4f', '#ff6b3d', -1, 'M-15-20l10 5M3-14q6-3 10-2'),
    box(0, 118, 320, 42, C.wood, 0) + line('M0 120H320', '#d99a62', 4) + line('M0 141H320', C.earth, 2),
    shape('M78 30h66a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10H104l-18 12 4-12H78a10 10 0 0 1-10-10V40a10 10 0 0 1 10-10Z', C.white, OUTLINE),
    many([[92, 48, -20], [113, 46, 8], [134, 50, 30]] as const, ([x, y, r]) => at(x, y, shape('M-7-8Q8-8 7 14-10 8-7-8Z', C.red, OUTLINE) + line('M-4-8q2-7 8-6', C.green, 3), `rotate(${r})`)),
    box(122, 80, 80, 52, '#c98b52', 4, OUTLINE) + line('M124 90h76M124 122h76M128 90v32M196 90v32', C.earth, 3),
    /* What is really inside. */
    box(138, 90, 48, 34, C.night, 6, `opacity=".82" stroke="${C.white}" stroke-width="2" stroke-dasharray="4 4"`),
    shape('M150 96h12v12q16 0 16 9v3h-28Z', '#9a8f86') + line('M150 120h28', C.cream, 3) + line('M155 101l5 3M155 107l5 3', C.night, 1.5),
    dot(162, 80, 10, C.red, OUTLINE) + star(162, 80, 5, '#ffc18a'),
    line('M242 106Q222 100 206 96', C.night, 11) + line('M242 106Q222 100 206 96', '#2f7d4f', 7) + dot(206, 96, 6, C.cream, OUTLINE),
    dot(214, 38, 14, C.green, OUTLINE) + tick(214, 38) + dot(246, 30, 14, C.white, OUTLINE) + cross(246, 30, 5),
  ].join(''),

  /* A beekeeper guesses a square of the other orchard. */
  'hidden-map': [
    sky('#173a34'),
    many([0, 1, 2], (c) =>
      many([0, 1, 2], (r) => {
        const x = 16 + c * 33;
        const y = 30 + r * 33;
        return box(x, y, 30, 30, '#8fcf5a', 4) + box(x + 175, y, 30, 30, '#2f6a45', 4);
      }),
    ),
    spots([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [206 + (i % 3) * 33, 45 + Math.floor(i / 3) * 33] as const), 10, '#3f8a55'),
    hive(31, 45) + hive(97, 78) + hive(64, 111),
    bee(52, 34) + bee(118, 58),
    many([[64, 45], [31, 111]] as const, ([x, y]) => box(x - 2, y + 4, 4, 8, C.wood, 1) + dot(x, y - 1, 9, C.green) + dot(x - 3, y - 3, 2.4, C.red) + dot(x + 4, y + 1, 2.4, C.red)),
    cross(206, 45, 8, C.white) + cross(272, 111, 8, C.white),
    box(257, 63, 30, 30, C.sign, 4) + hive(272, 78) + burst(272, 78, 23),
    box(224, 63, 30, 30, 'none', 4, `stroke="${C.sign}" stroke-width="3.5" stroke-dasharray="7 4"`),
    way('M192 88Q212 68 232 76', C.sign, 4),
    at(
      151,
      108,
      shape('M-20 44V6Q0-12 20 6V44Z', C.white, OUTLINE) +
        dot(0, -14, 14, C.cream, OUTLINE) +
        box(-15, -24, 30, 25, '#dfe5f5', 8, `opacity=".5" stroke="${C.night}" stroke-width="2"`) +
        eyes(3, -13, 10, 3.2, [1.2, -0.6]) +
        oval(0, -26, 23, 6, C.amber, OUTLINE) +
        shape('M-12-27Q-11-39 0-39 11-39 12-27Z', C.amber, OUTLINE) +
        line('M14 8L34-12', C.night, 11) +
        line('M14 8L34-12', C.white, 7) +
        dot(35, -13, 5, C.cream, OUTLINE),
    ),
  ].join(''),

  /* Two gardeners take turns at the flower beds; one is about to plant. */
  'turn-board': [
    sky('#f0d8a4'),
    box(82, 14, 156, 132, '#b98a55', 8, OUTLINE),
    many([0, 1, 2, 3], (c) => many([0, 1, 2], (r) => box(89 + c * 36, 21 + r * 41, 33, 37, C.earth, 5))),
    flowers([[0, 0], [1, 1], [0, 1], [1, 2]], C.red) + flowers([[3, 0], [2, 0], [3, 2], [2, 1]], '#4f7dff'),
    box(89, 103, 33, 37, '#7a5238', 5, `stroke="${C.sign}" stroke-width="3.5" stroke-dasharray="7 4"`) + line('M105 131v-9', C.lime, 3.5) + shape('M105 123q-10 1-10-9 10 0 10 9 0-9 10-9 0 10-10 9Z', C.lime),
    gardener(42, C.red, 1),
    gardener(278, '#4f7dff', -1),
    way('M54 108Q72 82 98 112', C.night, 4),
    dot(63, 112, 6, C.cream, OUTLINE),
    at(42, 36, box(-13, -19, 26, 5, C.wood, 2) + box(-13, 14, 26, 5, C.wood, 2) + shape('M-10-14H10Q10-5 2 0 10 5 10 14H-10Q-10 5-2 0-10-5-10-14Z', C.white, OUTLINE) + shape('M-6-7H6L0-1Z', C.amber) + shape('M-8 13Q0 1 8 13Z', C.amber)),
  ].join(''),

  /* Crabs push for room on a rock while the tide rises. */
  'last-one-standing': [
    sky('#ff9a6a'),
    dot(268, 46, 24, C.cream, 'opacity=".75"'),
    box(0, 104, 320, 56, '#1f7aa8', 0),
    shape('M38 160Q52 96 92 82 120 56 170 60 226 58 248 92 278 112 284 160Z', '#5a5570', OUTLINE),
    line('M86 108l20 12M206 78l18 16M150 128l26-6', '#3f3b55', 3),
    coin(148, 40, 9) + coin(168, 33, 10) + coin(187, 42, 9) + burst(167, 33, 22, C.white),
    crab(99, 72, C.red),
    crab(232, 68, '#d7263d'),
    crab(168, 92, C.sign, 1.45),
    crab(236, 112, C.red, 1, 24),
    crab(285, 112, '#d7263d', 0.95, 100),
    shape('M0 138q20-12 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0v22H0z', '#135a86') + line('M0 138q20-12 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0', '#9fe6ff', 3),
    line('M262 138l-4-12M286 136l2-14M300 140l8-9', C.white, 3),
    eyes(30, 136, 12, 5, [0.8, -0.8]) + eyes(66, 150, 12, 5, [0.8, -0.8]) + eyes(232, 150, 12, 5, [-0.8, -0.8]),
    arrow(22, 100, 11, -90, C.white) + arrow(304, 80, 11, -90, C.white),
  ].join(''),
});
