import { slim } from './duels.ts';
import { arrow, at, box, burst, C, coin, dot, eyes, line, many, moon, OUTLINE, oval, padlock, person, shape, sky, star, stars, tick, way } from './kit.ts';

/* A raised bidding paddle that carries the coins offered. */
const paddle = (x: number, y: number, fill: string, coins: number): string =>
  line(`M${x} ${y + 14}v24`, C.wood, 6) + dot(x, y, 19, fill, OUTLINE) + many(Array.from({ length: coins }, (_, i) => i), (i) => coin(x + (i - (coins - 1) / 2) * 11, y + (i % 2 ? -4 : 3), 7.5));

const envelope = (x: number, y: number, turn = 0): string =>
  at(x, y, box(-17, -11, 34, 22, C.cream, 3, OUTLINE) + line('M-16-9L0 3 16-9', '#b98a55', 2) + dot(0, 3, 5, C.red, OUTLINE), `rotate(${turn})`);

const baker = (x: number, apron: string): string =>
  at(
    x,
    132,
    person(0, 0, apron, 1.5) +
      eyes(1, -19, 9, 2.8, [1, -0.6]) +
      line('M-4-11q4 3 9 0', C.night, 2) +
      shape('M-11-29C-22-31-19-46-8-43-6-52 8-52 9-43 20-46 23-31 11-29Z', C.white, OUTLINE) +
      box(-11, -31, 22, 7, C.white, 2, OUTLINE),
  );

/* A folded paper plane that points right. */
const plane = (x: number, y: number, fill: string, turn = 0, s = 1): string =>
  at(x, y, shape('M28 0L-24-17-13 0-24 13Z', fill, OUTLINE) + line('M28 0L-13 0', C.night, 2), `rotate(${turn}) scale(${s})`);

export const pots: Record<string, string> = slim({
  /* Collectors raise their paddles for the one golden kite while the clock runs down. */
  'open-auction': [
    sky('#55203f'),
    shape('M0 0h46Q34 60 12 96L0 104zM320 0h-30q4 50 30 80z', '#8a2f55'),
    shape('M136 0h48l40 108H96Z', C.cream, 'opacity=".14"'),
    line('M160 96L142 122M160 96l18 26M160 96v26', C.wood, 4),
    shape('M160 8L196 46 160 96 124 46Z', '#ffcb3d', OUTLINE) + shape('M160 8L196 46H160Z', '#ffe27a') + line('M160 9V95M125 46H195', '#a86a00', 3),
    line('M160 96q26 4 34 22t22 14', C.cream, 2) + many([[188, 111], [213, 131]] as const, ([x, y]) => shape(`M${x} ${y}l-9-6v12zl9-6v12z`, C.cyan, OUTLINE)),
    star(112, 24, 8) + star(208, 20, 6) + star(202, 74, 5),
    at(266, 40, dot(0, 0, 24, C.white, OUTLINE) + shape('M0 0V-20A20 20 0 0 1 17 10Z', C.red, 'opacity=".85"') + line('M0 0V-16M0 0l12 7', C.night, 3.5) + box(-4, -31, 8, 7, C.sign, 2)),
    person(40, 144, '#2fa8b8', 1.5) + paddle(64, 84, C.cream, 1),
    person(116, 148, '#7d87ad', 1.4) + paddle(100, 102, C.cream, 2),
    person(284, 144, C.lime, 1.5) + paddle(258, 90, C.sign, 3) + burst(258, 90, 29, C.white),
    eyes(42, 126, 9, 3, [1.2, -1]) + eyes(118, 131, 9, 3, [1, -1]) + eyes(282, 126, 9, 3, [-1.2, -1]),
    way('M244 68Q230 44 208 42', C.sign, 4) + arrow(204, 42, 9, 184),
  ].join(''),

  /* Three bakers drop sealed envelopes into a locked box, for the best stall. */
  'sealed-bid': [
    sky('#155a5e'),
    line('M0 14Q80 34 160 14T320 14', C.night, 1.5),
    box(228, 62, 6, 90, C.wood, 1) + box(300, 62, 6, 90, C.wood, 1),
    box(224, 110, 86, 42, C.wood, 4, OUTLINE) + line('M226 112h82', '#d99a62', 4),
    many([[244, 103], [271, 103], [296, 103]] as const, ([x, y]) => oval(x, y, 13, 8, '#e0a04a', OUTLINE) + line(`M${x - 6} ${y - 3}l4 4M${x + 1} ${y - 4}l4 4`, C.cream, 2)),
    shape('M220 44h94l-6 26q-10 10-20 0-10 10-21 0-10 10-21 0-10 10-20 0z', C.red, OUTLINE) + line('M246 45l-3 27M288 45l3 27M267 45v27', C.cream, 7),
    shape('M262 40l-7 16 8-3 4 8 4-8 8 3-7-16Z', C.cyan, OUTLINE) + dot(267, 36, 13, C.sign, OUTLINE) + star(267, 36, 7, C.white),
    baker(30, '#c2289f') + baker(78, '#e8702a') + baker(126, '#4f7dff'),
    envelope(30, 60, -8) + envelope(78, 42, 8) + envelope(147, 46, 22),
    way('M32 44Q96-2 180 70', C.sign, 4),
    box(160, 100, 54, 48, '#3d4a6b', 6, OUTLINE) + box(168, 96, 38, 8, C.night, 3) + padlock(187, 122, 1.2),
    envelope(187, 82, 76),
  ].join(''),

  /* Neighbours fill the bar, and the new lights of the rink come on. */
  'chip-in-goal': [
    sky('#16224a'),
    stars([[24, 20], [96, 14], [170, 30], [232, 16], [210, 66]]),
    oval(108, 130, 100, 24, '#bfeaff', OUTLINE) + line('M40 134q30 12 66 6M130 122q22-2 40 8', C.white, 2.5),
    line('M18 130V36M200 130V36', C.rail, 6) + line('M18 40Q60 74 109 62T200 40', C.rail, 2),
    many([[42, 59], [70, 67]] as const, ([x, y]) => dot(x, y + 7, 14, C.sign, 'opacity=".3"') + dot(x, y + 7, 7, C.sign, OUTLINE)),
    many([[102, 66], [134, 61], [164, 53]] as const, ([x, y]) => dot(x, y + 7, 7, '#2a3154', `stroke="${C.rail}" stroke-width="2" stroke-dasharray="3 3"`)),
    at(112, 112, line('M-4 8l-12 14M4 8l8 14M-22 23h14M6 23h14', C.night, 4) + shape('M-9 10Q-8-14 4-14L12 8Z', C.magenta, OUTLINE) + line('M0-5l-18-6M6-4l16-9', C.magenta, 5) + dot(8, -22, 8, C.cream, OUTLINE) + shape('M0-25a8 8 0 0 1 16-1z', C.cyan, OUTLINE)),
    box(238, 24, 32, 116, '#2a3154', 16, OUTLINE) + box(243, 62, 22, 73, C.mint, 11) + many([130, 116, 102, 88, 74], (y) => coin(254, y, 8)),
    line('M228 44h52', C.sign, 3, 'stroke-dasharray="5 4"') + star(254, 19, 11),
    person(218, 144, C.amber, 1.2) + person(292, 144, C.lime, 1.3),
    eyes(220, 130, 8, 2.6, [1, -0.8]) + eyes(290, 128, 8, 2.8, [-1, -0.8]),
    way('M218 112Q212 78 236 80', C.sign) + coin(214, 100, 8),
    way('M294 112Q302 70 274 72', C.sign) + coin(294, 96, 8),
  ].join(''),

  /* A locksmith's sliding-block box, and the prize that its solution opens. */
  'bounty-board': [
    sky('#6b4128'),
    line('M0 40H320M0 80H320M0 120H320M90 0v40M226 40v40M60 80v40M250 120v40', '#54311d', 3),
    box(28, 18, 112, 124, C.wood, 9, OUTLINE) + box(38, 28, 92, 104, C.earth, 4) + box(61, 130, 46, 14, C.earth, 0),
    many(
      [[40, 30, 20, 49, C.cyan], [108, 30, 20, 49, C.cyan], [62, 30, 44, 24, C.lime], [62, 56, 21, 23, C.amber], [85, 56, 21, 23, C.amber], [40, 81, 20, 49, '#b98cff'], [108, 81, 20, 49, '#b98cff']] as const,
      ([x, y, w, h, fill]) => box(x, y, w, h, fill, 4, OUTLINE),
    ),
    box(62, 82, 44, 44, C.red, 6, OUTLINE) + star(84, 104, 12),
    arrow(84, 148, 8, 90, C.white),
    way('M112 144Q178 154 196 108', C.sign, 4),
    box(154, 14, 72, 66, '#bfeaff', 9, `opacity=".9" ${OUTLINE}`) + shape('M176 30h28l-6 10q22 14 16 30h-48q-6-16 16-30z', C.amber, OUTLINE) + line('M178 41h24', C.earth, 4) + coin(190, 56, 11) + padlock(224, 68, 1.1),
    at(
      272,
      92,
      shape('M-34 68V20Q0-10 34 20V68Z', '#3d6f9e', OUTLINE) +
        shape('M-18 68V16H18V68Z', '#d99a62', OUTLINE) +
        dot(0, -14, 20, C.cream, OUTLINE) +
        eyes(-4, -16, 14, 4, [-1.6, 0.4]) +
        line('M-13-1q9-6 18 0', C.white, 6) +
        shape('M-21-22Q-18-42 2-40 20-38 21-22Z', '#2a3154', OUTLINE) +
        line('M-28-23h24', '#2a3154', 6),
    ),
    line('M248 116L230 104', C.night, 11) + line('M248 116L230 104', '#3d6f9e', 7),
    dot(226, 101, 9, 'none', `stroke="${C.sign}" stroke-width="4"`) + line('M219 95l-21-14M204 85l-5 7M210 89l-4 6', C.sign, 4) + dot(231, 106, 6, C.cream, OUTLINE),
  ].join(''),

  /* Paper planes race to the cup that holds the entries. */
  'cup-night': [
    sky('#4a2a6c'),
    moon(40, 28, 12),
    stars([[86, 20], [140, 38], [196, 16], [300, 30], [22, 74]]),
    box(214, 122, 96, 30, '#2a3154', 4, OUTLINE) + box(236, 106, 52, 16, '#3d4a6b', 3, OUTLINE),
    line('M238 46h-10q0 26 22 28M286 46h10q0 26-22 28', C.sign, 5),
    shape('M236 38h52q-2 46-26 48-24-2-26-48Z', C.sign, OUTLINE) + box(256, 84, 12, 16, C.amber, 1, OUTLINE) + box(244, 98, 36, 10, C.sign, 3, OUTLINE) + star(262, 58, 11, C.white),
    many([[244, 33], [262, 26], [280, 33]] as const, ([x, y]) => coin(x, y, 9)),
    coin(226, 116, 7) + coin(298, 116, 7),
    way('M46 112Q70 44 134 46', C.sign, 4) + way('M100 118Q124 82 164 88', C.cyan) + way('M152 128Q166 118 182 122', C.magenta),
    plane(168, 49, C.white, 6, 1.2),
    plane(188, 89, C.cyan, -2),
    plane(194, 120, '#ff8ae3', -10, 0.85),
    person(36, 138, C.red, 1.5) + person(90, 144, C.lime, 1.4) + person(142, 150, C.amber, 1.2),
    eyes(38, 119, 9, 3, [1.2, -0.8]) + eyes(92, 126, 9, 3, [1.2, -0.8]) + eyes(143, 135, 8, 2.6, [1, -0.8]),
  ].join(''),

  /* A hero at a fork in the road; readers' votes pick the way. */
  'vote-on-next': [
    sky('#8fd3ff'),
    dot(160, 40, 13, C.cream),
    shape('M0 92q60-30 130 0 80-34 190-4v72H0z', '#5fb04a'),
    shape('M130 160Q140 118 66 88L84 82Q158 104 160 116 164 104 236 82L254 88Q180 118 190 160Z', '#f0d8a4', OUTLINE),
    /* Left: a castle. Right: a wood. */
    box(34, 62, 44, 30, '#b9c3e0', 1, OUTLINE) + box(24, 48, 16, 44, '#dfe5f5', 1, OUTLINE) + box(72, 48, 16, 44, '#dfe5f5', 1, OUTLINE) + shape('M22 50L32 32l10 18zM70 50l10-18 10 18z', C.red, OUTLINE) + shape('M48 92V80a8 8 0 0 1 16 0v12z', C.night),
    many([[248, 86], [272, 94], [296, 82]] as const, ([x, y]) => box(x - 3, y - 6, 6, 14, C.wood, 1) + shape(`M${x} ${y - 38}l17 34h-34z`, C.green, OUTLINE)),
    many([[22, 0], [240, 1]] as const, ([x, won]) =>
      box(x - 8, 6, 74, 22, C.white, 11, won ? `stroke="${C.sign}" stroke-width="4"` : OUTLINE) +
      many(Array.from({ length: won ? 5 : 2 }, (_, i) => i), (i) => dot(x + 4 + i * 12, 17, 5, won ? C.magenta : C.rail, OUTLINE)),
    ),
    dot(300, 34, 11, C.green, OUTLINE) + tick(300, 34, 6),
    way('M166 112Q186 96 232 84', C.magenta, 5) + arrow(236, 82, 9, -17, C.magenta),
    at(
      160,
      118,
      line('M-6 24v12M6 24v12', C.night, 6) +
        shape('M-13 26L-10-2H10L13 26Z', C.red, OUTLINE) +
        box(-10, 2, 20, 20, C.earth, 6, OUTLINE) +
        dot(0, -12, 11, C.wood, OUTLINE) +
        oval(0, -18, 18, 6, C.earth, OUTLINE) +
        shape('M-10-19q0-13 10-13t10 13z', C.earth, OUTLINE) +
        line('M17 36V-6', C.wood, 4),
    ),
  ].join(''),
});
