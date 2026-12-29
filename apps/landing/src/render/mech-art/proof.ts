import { slim } from './duels.ts';
import { arrow, at, box, burst, C, dot, eyes, line, many, OUTLINE, oval, padlock, person, shape, sky, star, stars, tick, way } from './kit.ts';

/* A small diamond kite. */
const kite = (x: number, y: number, fill: string, s = 1): string =>
  at(x, y, shape('M0-22L17-4 0 24-17-4Z', fill, OUTLINE) + line('M0-21V23M-16-4H16', C.night, 2), `scale(${s})`);

/* A cup of tea seen from the side, as printed on a stamp; many cups make two paths. */
const teacups = (points: readonly (readonly [number, number])[], color: string): string =>
  shape(many(points, ([x, y]) => `M${x - 9} ${y - 5}h16v5a8 8 0 0 1-16 0z`), color) +
  line(many(points, ([x, y]) => `M${x + 7} ${y - 3}q7 0 4 6t-6 2M${x - 10} ${y + 10}h18`), color, 2.5);

/* A red seal with two ribbon tails. */
const seal = (x: number, y: number, s = 1): string =>
  at(x, y, shape('M-6 4l-6 18 7-4 4 7 4-17zM6 4l6 18-7-4-4 7-4-17z', C.red, OUTLINE) + dot(0, 0, 11, C.sign, OUTLINE) + star(0, 0, 7, C.red), `scale(${s})`);

/* One bird of the album: the same shape in other colours. */
const bird = (x: number, y: number, body: string, wing: string, s = 1): string =>
  at(
    x,
    y,
    line('M-2 10v7M6 9v8', C.earth, 2.5) +
      shape('M-10 2l-17-7 3 13z', wing, OUTLINE) +
      oval(0, 2, 14, 11, body, OUTLINE) +
      dot(10, -7, 8, body, OUTLINE) +
      shape('M16-10l10 4-10 3z', C.amber, OUTLINE) +
      oval(-3, 3, 8, 5, wing, 'transform="rotate(20 -3 3)"') +
      dot(12, -8, 2, C.night),
    `scale(${s})`,
  );

const STAMPS = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [130 + (i % 3) * 36, 51 + Math.floor(i / 3) * 36] as const);

export const proof: Record<string, string> = slim({
  /* A ticket on a phone is checked at the door of a small theatre. */
  'event-ticket': [
    sky('#3a1426'),
    box(190, 30, 112, 130, C.night, 6) + shape('M198 38h48q-4 66-38 80l-10 42zM294 38h-48q4 66 38 80l10 42z', C.red, OUTLINE) + line('M210 40q2 40-6 66M282 40q-2 40 6 66', '#a81e2c', 4),
    box(182, 12, 128, 22, C.wood, 6, OUTLINE) + many([196, 221, 246, 271, 296], (x) => dot(x, 23, 5, C.sign)),
    at(
      82,
      78,
      box(-38, -66, 76, 128, '#dfe5f5', 12, OUTLINE) +
        box(-31, -55, 62, 104, C.night, 4) +
        shape('M-25-48H25V7q-7 7 0 14V42H-25V21q7-7 0-14Z', C.cream) +
        line('M-19 14H19', '#b98a55', 2, 'stroke-dasharray="4 4"') +
        many([[-17, -41], [5, -41], [-17, -19]] as const, ([x, y]) => box(x, y, 12, 12, C.night, 1) + box(x + 4, y + 4, 4, 4, C.cream, 0)) +
        many([[-1, -40], [-1, -28], [-3, -16], [5, -23], [13, -19], [5, -11], [11, -5], [-1, -6]] as const, ([x, y]) => box(x, y, 6, 6, C.night, 0)) +
        star(0, 29, 9, C.red),
      'rotate(-5)',
    ),
    oval(42, 134, 14, 19, C.cream, `transform="rotate(30 42 134)" ${OUTLINE}`),
    line('M38 122q4-12 16-8', C.night, 14) + line('M38 122q4-12 16-8', C.cream, 9),
    line('M178 74L120 46M178 80L122 76', C.mint, 3, 'stroke-dasharray="6 5"'),
    at(
      226,
      104,
      shape('M-30 56V14Q0-10 30 14V56Z', '#24508f', OUTLINE) +
        dot(0, -13, 17, C.cream, OUTLINE) +
        eyes(-4, -14, 11, 3.4, [-1.3, 0]) +
        line('M-9-3q5 4 10 0', C.night, 2) +
        shape('M-18-21Q-16-36 0-36 16-36 18-21Z', '#24508f', OUTLINE) +
        line('M-24-21h22', C.night, 5),
    ),
    line('M208 116L188 86', C.night, 11) + line('M208 116L188 86', '#24508f', 7),
    box(174, 66, 20, 26, '#3d4a6b', 5, OUTLINE) + box(172, 71, 5, 16, C.mint, 2) + dot(190, 89, 6, C.cream, OUTLINE),
    dot(146, 118, 19, C.green, OUTLINE) + tick(146, 118, 10),
  ].join(''),

  /* A new longest flight climbs to the top of a list that everyone can read. */
  'open-leaderboard': [
    sky('#4aa8e0'),
    shape('M0 140q80-20 170-4t150-6v30H0z', '#4f9e46'),
    box(36, 112, 8, 40, C.wood, 1) + box(128, 112, 8, 40, C.wood, 1),
    box(16, 16, 140, 112, '#2a3154', 9, OUTLINE),
    many([[C.magenta, 80], [C.lime, 62], [C.amber, 45], ['#b98cff', 30]] as const, ([fill, length], row) => {
      const y = 35 + row * 25;
      return box(24, y - 11, 124, 22, row ? '#3d4a6b' : C.sign, 5) + kite(39, y - 1, fill, 0.42) + box(56, y - 5, length, 10, row ? fill : C.night, 5);
    }),
    padlock(153, 122, 1),
    arrow(172, 44, 13, -90, C.white),
    burst(150, 31, 14, C.white),
    way('M262 46Q214 4 164 24', C.sign, 4),
    line('M234 116Q290 100 270 56', C.white, 1.8) + kite(270, 38, C.magenta, 1.35) + line('M270 70q14 8 4 18t8 16', C.cream, 2),
    person(222, 130, C.red, 1.6) + eyes(224, 110, 9, 3, [1.2, -1]) + line('M219 118q5 4 10 0', C.night, 2) + dot(236, 117, 5, C.cream, OUTLINE),
  ].join(''),

  /* Nine cups stamped on the card; the tenth is about to be, and it is free. */
  'loyalty-stamps': [
    sky('#c9622c'),
    box(0, 136, 320, 24, '#8a3f22', 0),
    box(10, 52, 86, 6, C.wood, 2) + shape('M8 30h90l-6 18q-8 8-15 0-9 9-19 0-9 9-19 0-9 9-19 0-6 6-12 0z', C.cream, OUTLINE) + line('M16 56v44M90 56v44', C.wood, 4),
    box(12, 98, 82, 32, '#1f9a9a', 5, OUTLINE) + dot(30, 134, 11, C.night) + dot(30, 134, 4, C.rail) + dot(76, 134, 11, C.night) + dot(76, 134, 4, C.rail),
    at(40, 82, line('M-13-4q-16 0-13 10t13 7', C.night, 7) + shape('M12 4Q24 2 24-12l9-2Q34 12 14 14Z', C.cream, OUTLINE) + shape('M-15 16Q-22-10 0-10 22-10 15 16Z', C.cream, OUTLINE) + oval(0, -10, 10, 4, C.red, OUTLINE) + dot(0, -16, 3.5, C.red, OUTLINE)),
    box(74, 84, 16, 14, C.white, 3, OUTLINE) + line('M79 79q-4-6 0-12M86 79q-4-6 0-12', C.white, 2.5),
    box(106, 28, 120, 120, C.cream, 10, OUTLINE),
    many(STAMPS, ([x, y]) => dot(x, y, 16, '#ffd0c2')),
    teacups(STAMPS, C.red),
    burst(274, 112, 36, C.white),
    dot(274, 112, 22, C.sign, `stroke="${C.red}" stroke-width="3" stroke-dasharray="5 4"`) + at(273, 111, teacups([[0, 0]], C.red), 'scale(1.5)'),
    at(274, 56, box(-7, -46, 14, 24, C.wood, 6, OUTLINE) + box(-15, -24, 30, 14, '#3d4a6b', 4, OUTLINE) + box(-12, -10, 24, 8, C.red, 2)),
    arrow(274, 74, 8, 90, C.night),
  ].join(''),

  /* A child's swimming certificate, checked by somebody who was not there. */
  'checked-certificate': [
    sky('#1fa3d8'),
    line('M0 30q20-10 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0M0 148q20-10 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0', '#9fe6ff', 3),
    line('M0 130H320', C.white, 2) + many([20, 60, 100, 140, 180, 220, 260, 300], (x) => dot(x, 130, 5, C.red, OUTLINE)),
    at(
      48,
      98,
      shape('M-30 40V16Q0-6 30 16V40Z', C.magenta, OUTLINE) +
        dot(0, -12, 21, C.cream, OUTLINE) +
        shape('M-22-14Q-22-37 0-37 22-37 22-14 0-24-22-14Z', C.sign, OUTLINE) +
        eyes(3, -10, 14, 4.2, [1.2, 0]) +
        line('M-5 2q8 7 16 0', C.night, 2.5),
    ),
    box(96, 26, 118, 96, C.cream, 6, OUTLINE) + box(103, 33, 104, 82, 'none', 3, 'stroke="#d99a62" stroke-width="2"'),
    line('M128 52q9-9 18 0t18 0 18 0M122 70h66M134 84h42', '#12557a', 4),
    dot(90, 108, 7, C.cream, OUTLINE),
    line('M236 112l38 34', C.night, 16) + line('M236 112l38 34', C.wood, 10),
    dot(206, 88, 36, C.cream) + seal(207, 84, 1.7) + dot(206, 88, 36, 'none', `stroke="${C.night}" stroke-width="10"`) + dot(206, 88, 36, 'none', `stroke="#dfe5f5" stroke-width="5"`),
    dot(276, 138, 10, C.cream, OUTLINE),
    dot(268, 52, 24, C.green, OUTLINE) + tick(268, 52, 13),
  ].join(''),

  /* Coffee from the hillside farm, by the roaster, to a label that is scanned. */
  'follow-a-product': [
    sky('#ffc48a'),
    shape('M0 160V70q40-44 96-20 30 14 44 50 60 30 180 16v44z', '#5fa04a'),
    many([[28, 64], [64, 58], [44, 92]] as const, ([x, y]) =>
      box(x - 2, y + 8, 4, 10, C.earth, 0) + oval(x, y, 17, 13, C.green, OUTLINE) + dot(x - 7, y + 2, 3.5, C.red) + dot(x + 2, y - 5, 3.5, C.red) + dot(x + 8, y + 4, 3.5, C.red),
    ),
    way('M72 98Q100 138 150 118T202 70Q228 34 272 92', C.night, 4),
    /* The sack on its way. */
    at(132, 112, shape('M-18 18Q-24-6-9-12L-13-22H13L9-12Q24-6 18 18Z', '#d99a62', OUTLINE) + line('M-9-12H9', C.earth, 3) + oval(0, 4, 6, 9, C.earth) + line('M0-4q-5 8 0 16', C.cream, 1.8)),
    at(
      202,
      48,
      line('M-24 14l-8 26M24 14l8 26', C.night, 6) +
        shape('M-22-40H10L0-20h-12Z', '#dfe5f5', OUTLINE) +
        box(-34, -22, 62, 40, '#7d87ad', 14, OUTLINE) +
        dot(-8, -2, 12, C.night) +
        dot(-12, 1, 4, C.wood) + dot(-4, -3, 4, C.wood) + dot(-5, 5, 4, C.earth) +
        line('M28-4h12v-10', C.night, 4) + dot(40, -16, 5, C.red, OUTLINE) +
        shape('M-9 42q-12-10 1-23 0 9 7 9 1-8 9-11-3 9 3 13 3 10-9 12z', C.red) + shape('M-4 40q-5-5 2-11 0 5 6 5 3 5-3 6z', C.sign),
    ),
    at(
      278,
      114,
      shape('M-24 36L-20-22H20L24 36Z', '#7a3148', OUTLINE) +
        box(-22, -34, 44, 13, '#c2566f', 2, OUTLINE) +
        box(-15, -10, 30, 30, C.cream, 3) +
        many([[-11, -6], [3, -6], [-11, 8]] as const, ([x, y]) => box(x, y, 8, 8, C.night, 1) + box(x + 3, y + 3, 2, 2, C.cream, 0)) +
        box(3, 8, 4, 4, C.night, 0) + box(8, 13, 4, 4, C.night, 0),
    ),
    at(224, 130, box(-15, -25, 30, 50, '#dfe5f5', 6, OUTLINE) + box(-11, -18, 22, 34, C.night, 2) + tick(0, 0, 8, C.mint), 'rotate(-14)'),
    line('M243 122l12-3M243 132l12 1', C.night, 3, 'stroke-dasharray="3 3"'),
    many([[96, 124], [176, 101], [246, 63]] as const, ([x, y]) => dot(x, y, 9, C.green, OUTLINE) + tick(x, y, 4.5)),
  ].join(''),

  /* A violin and what was written down about it: made, played, won. */
  'item-history': [
    sky('#2b1c45'),
    stars([[24, 22], [130, 18], [140, 142]]),
    at(
      70,
      82,
      box(-6, -66, 12, 62, C.wood, 2, OUTLINE) +
        dot(0, -68, 8, C.wood, OUTLINE) +
        line('M-13-62H13M-13-52H13', C.cream, 4) +
        shape('M0-30C22-32 30-14 20-2 14 4 14 14 22 20 40 36 28 68 0 68-28 68-40 36-22 20-14 14-14 4-20-2-30-14-22-32 0-30Z', '#d9772e', OUTLINE) +
        box(-4, -56, 8, 60, C.night, 2) +
        line('M-13 12q-6 8 0 16t0 14M13 12q6 8 0 16t0 14', C.night, 3) +
        box(-10, 24, 20, 5, C.cream, 1) +
        shape('M-6 42H6L3 60H-3Z', C.night) +
        line('M-2-62V46M2-62V46', C.cream, 1),
      'rotate(-12)',
    ),
    line('M104 74Q126 62 160 34', C.sign, 2.5),
    line('M170 34V128', C.sign, 4, 'stroke-dasharray="7 5"'),
    many([16, 64], (y) => box(184, y, 120, 36, C.cream, 8, OUTLINE)),
    many([34, 82], (y) => dot(170, y, 8, C.sign, OUTLINE)),
    /* Played on a stage. */
    box(192, 21, 32, 26, C.night, 3) + shape('M192 21h11q-1 18-11 24zM224 21h-11q1 18 11 24z', C.red) + dot(208, 38, 4, C.sign) +
      line('M242 42V24l16-4v18', C.night, 3) + dot(238, 42, 5, C.night) + dot(254, 38, 5, C.night) + line('M276 44V30l10 5', C.night, 3) + dot(272, 44, 4.5, C.night),
    /* Won a cup. */
    shape('M197 71h22q0 20-11 20t-11-20z', C.amber, OUTLINE) + box(204, 90, 8, 4, C.amber, 0) + box(199, 93, 18, 4, C.amber, 1) + star(246, 82, 11, C.red) + star(272, 82, 11, C.red),
    /* The next entry, being written. */
    box(184, 112, 120, 36, '#3d4a6b', 8, `stroke="${C.sign}" stroke-width="3" stroke-dasharray="8 5"`) + dot(170, 130, 9, C.night, `stroke="${C.sign}" stroke-width="3"`),
    line('M208 130h18M217 121v18', C.sign, 4) + at(268, 126, line('M-14 14L12-12', C.night, 11) + line('M-14 14L12-12', C.cyan, 7) + shape('M-18 18l2-9 7 7z', C.cream)),
  ].join(''),

  /* An album of spring birds with one slot still empty, and the season running out. */
  'season-album': [
    sky('#6fb65a'),
    box(18, 20, 224, 128, '#24508f', 10, OUTLINE) + box(26, 26, 208, 116, C.cream, 4) + line('M130 26v116', C.night, 3),
    many([[36, 32], [36, 87], [142, 32], [142, 87]] as const, ([x, y]) => box(x, y, 82, 49, '#bfeaff', 6)),
    bird(80, 55, C.red, '#a81e2c', 1.5) + bird(80, 110, C.sign, C.amber, 1.5) + bird(186, 55, '#4f7dff', '#24508f', 1.5),
    box(142, 87, 82, 49, C.sign, 6, `stroke="${C.red}" stroke-width="3" stroke-dasharray="6 4"`) +
      at(186, 110, shape('M-10 2l-17-7 3 13zM16-10l10 4-10 3z', '#a86a00') + oval(0, 2, 14, 11, '#a86a00') + dot(10, -7, 8, '#a86a00'), 'scale(1.5)'),
    way('M276 70Q268 106 230 111', C.night, 4) + arrow(224, 111, 8, 178, C.night),
    at(276, 42, box(-23, -28, 46, 55, C.white, 6, OUTLINE) + bird(-1, -2, C.cyan, C.sea, 0.9), 'rotate(11)'),
    at(281, 120, box(-15, -26, 30, 6, C.wood, 2) + box(-15, 20, 30, 6, C.wood, 2) + shape('M-12-20H12Q12-8 2 0 12 8 12 20H-12Q-12 8-2 0-12-8-12-20Z', C.white, OUTLINE) + shape('M-5-7H5L0-2Z', C.amber) + shape('M-10 19Q0 5 10 19Z', C.amber) + line('M0-1v10', C.amber, 2)),
  ].join(''),
});
