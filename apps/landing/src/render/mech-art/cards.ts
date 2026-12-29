import { arrow, at, box, burst, C, card, cross, dot, eyes, ground, line, many, OUTLINE, oval, shape, sky, star, tick, way } from './kit.ts';

/** An arm or leg with the dark outline. */
const limb = (d: string, color: string, width: number): string => line(d, C.night, width + 4) + line(d, color, width);

/** Draws what is inside with the dark outline. */
const ink = (inner: string): string => `<g ${OUTLINE}>${inner}</g>`;

/** Dots of one size and colour, as one path. */
const dots = (points: string, color: string, r: number): string => line(points, color, r * 2);

/** A hand with one finger out, pointing up before it is turned. */
const hand = (x: number, y: number, turn: number, sleeve: string): string =>
  at(
    x,
    y,
    ink(
      box(-9, 28, 28, 30, sleeve, 4) +
        shape('M-6-4v-22a6 6 0 0 1 12 0v20q4-5 8-1q5-3 8 2q6-1 6 7v12q-2 16-18 16q-12 0-18-9l-9-13q0-8 11 0z', C.cream),
    ) + line('M6-6v9M14-5v9', C.night, 2),
    `rotate(${turn})`,
  );

const flame = (x: number, y: number): string =>
  at(x, y, shape('M0-13q11 10 9 17q-2 8-9 8t-9-8q0-6 5-10q0 5 3 5q3-4 1-12z', C.amber, OUTLINE) + oval(0, 6, 3.5, 4.5, C.sign));

/** A letter, its street as the colour of the stamp and its number as dots. */
const letter = (x: number, y: number, street: string, house: number, more = ''): string =>
  at(
    x,
    y,
    ink(`<path fill="${C.cream}" d="M-24-16h48v32h-48z"/><path fill="${street}" d="M9-11h11v12H9z"/>`) +
      `<path fill="none" stroke="#c9a86a" stroke-width="2" d="M-22-14L0 2L7-3"/>` +
      dots(['M-17 9h0', 'M-9 9h0', 'M-1 9h0'].slice(0, house).join(''), C.night, 2.8),
    more,
  );
/** Letters not looked at yet, each a step below the one before. */
const backs = (x: number, ys: readonly number[]): string =>
  ink(many(ys, (y) => box(x - 24, y - 16, 48, 32, '#b08a5a', 3))) + line(many(ys, (y) => `M${x - 22} ${y - 14}l22 15l22-15`), '#7a5a36', 2);

const bloom = (color: string): string => ink(shape('M-11-18l6 6l5-8l5 8l6-6q3 18-11 18t-11-18z', color));
const tulip = (color: string): string => line('M0 18V-2', '#3fae5a', 3.5) + shape('M0 14q-13-2-12-13q11 2 12 13z', '#5cc46a') + bloom(color);
const daisy = (color: string): string => {
  const petals = 'M0-18h0M8-12h0M5-3h0M-5-3h0M-8-12h0';
  return line('M0 18V-6', '#3fae5a', 3.5) + dots(petals, C.night, 6.5) + dots(petals, color, 5) + dot(0, -10, 4.5, C.amber);
};

export const cards = {
  /* An apprentice wizard duels a grumpy portrait in a school hallway. */
  'deck-duel': [
    sky('#4c1f38'),
    ground(126, '#2e1424'),
    line('M0 127H320M50 160l24-34M150 160l8-34M250 160l-20-34', '#6b3450', 2),
    /* The portrait. */
    ink(box(220, 22, 86, 100, C.sign, 6)) + box(229, 31, 68, 82, '#1f4f5a', 3),
    ink(shape('M238 113q2-22 25-22t25 22z', '#7a3148') + dot(263, 70, 22, '#f0c8a0') + shape('M239 72q-8-34 24-32t24 32q-6-18-24-18t-24 18z', '#c9d2ea')),
    eyes(261, 70, 17, 4.2, [-1.5, 0]) + line('M245 59l12 7M279 59l-12 7', C.night, 3.5) + line('M253 85q9-7 18 0', C.night, 2.8),
    /* What it will do next. */
    ink(dot(194, 34, 19, C.white)) + shape('M208 44l14 6-10-14z', C.white) + flame(194, 34),
    /* The apprentice. */
    ink(shape('M24 148l12-52q18-10 36 0l12 52z', '#1f8a8a') + dot(54, 78, 17, C.cream)),
    eyes(60, 79, 10, 3.2, [1, 0]) + line('M56 88q4 3 8 0', C.night, 2),
    ink(shape('M28 68Q48 64 48 30Q54 16 66 22Q58 26 62 34L82 68Z', '#22c2c2')) + dot(56, 52, 4, C.sign),
    limb('M68 106L92 100L104 88', '#1f8a8a', 8) + ink(dot(105, 87, 5.5, C.cream)) + limb('M106 85L122 68', C.wood, 3) + star(125, 63, 8),
    /* The card just played, and the hand. */
    way('M180 76Q200 66 214 70', C.sign, 4),
    card(164, 80, C.cream, 14, shape('M3-17l-12 19h8l-4 15 14-21h-8z', C.sign, OUTLINE), 34, 48),
    burst(226, 76, 17),
    card(126, 127, C.cream, -16, shape('M0-10l10 4q-1 12-10 17q-9-5-10-17z', C.cyan, OUTLINE), 34, 44),
    card(161, 124, C.cream, 0, flame(0, 0), 34, 44),
    card(196, 127, C.cream, 16, oval(0, 0, 8, 11, C.lime, OUTLINE), 34, 44),
    ink(dot(230, 141, 7, C.cyan) + dot(248, 141, 7, C.cyan) + dot(266, 141, 7, C.slate)),
  ].join(''),

  /* A postmaster moves a letter onto the stack of its street. */
  'solitaire-run': [
    sky('#2a5480'),
    ground(146, '#6b4a2e'),
    /* The sorted stacks: one for each street. */
    many([[130, C.red], [196, C.lime], [262, C.magenta]] as const, ([x, color]) =>
      box(x - 29, 10, 58, 42, color, 5, `opacity=".3" stroke="${color}" stroke-width="3"`),
    ),
    letter(130, 31, C.red, 2),
    letter(196, 31, C.lime, 1),
    /* The columns still to sort. */
    backs(130, [80, 92]) + letter(130, 112, C.magenta, 3),
    backs(196, [80, 92]) + letter(196, 112, C.red, 3),
    backs(262, [82, 94]),
    box(238, 112, 48, 30, 'none', 3, `stroke="${C.white}" stroke-width="2.5" stroke-dasharray="6 5"`),
    /* The letter on its way from the last column. */
    way('M292 126Q314 96 296 68M240 52Q228 50 222 46', C.white, 4) + arrow(214, 41, 8, 215, C.white),
    letter(264, 60, C.lime, 2, 'rotate(-18)'),
    /* The postmaster. */
    ink(shape('M14 147v-25q4-22 32-22t32 22v25z', '#c2453a') + dot(46, 80, 19, C.cream)),
    dot(46, 126, 4, C.sign),
    eyes(52, 80, 11, 3.4, [1, -0.5]) + line('M42 92q10-6 20 0', '#7a4a30', 4),
    ink(shape('M27 68q0-24 19-24t19 24z', '#1a3566') + box(26, 64, 50, 7, C.night, 3)) + box(39, 52, 14, 9, C.sign, 2),
    limb('M70 118L90 106', '#c2453a', 9) + ink(dot(94, 103, 6, C.cream)),
  ].join(''),

  /* A fishmonger guesses whether the next catch weighs more. */
  'higher-or-lower': [
    sky('#10596a'),
    many([0, 1, 2, 3, 4, 5, 6, 7], (i) => shape(`M${i * 40} 0h40v14q-20 18-40 0z`, i % 2 ? C.cream : '#c2453a')),
    ground(136, '#7a4a2e'),
    line('M0 137H320', C.wood, 6),
    /* The catch on the scale. */
    line('M68 14v18M68 74v16M38 108l30-18l30 18', C.cream, 2.5),
    dot(68, 52, 22, C.white, OUTLINE) + line('M55 48l3 2M68 37v4M81 48l-3 2', C.night, 2) + line('M68 52l11-9', C.red, 3.5) + dot(68, 52, 3.5, C.night),
    oval(68, 108, 48, 7, C.rail, OUTLINE),
    shape('M98 94l20-15q-6 15 0 30z', C.amber, OUTLINE) + oval(66, 94, 37, 18, C.amber, OUTLINE) + shape('M56 77q12-9 24 2z', C.sign, OUTLINE),
    dot(44, 90, 6, C.white, OUTLINE) + dot(42, 90, 2.8, C.night) + line('M31 99q5 4 10 0', C.night, 2) + line('M58 84q9 10 0 20', C.night, 1.8),
    /* Higher or lower. */
    box(137, 42, 46, 40, '#2f9e44', 10, OUTLINE) + arrow(160, 62, 13, -90, C.white),
    box(137, 92, 46, 40, C.red, 10, OUTLINE) + arrow(160, 112, 13, 90, C.white),
    /* The next one, still under its cloth. */
    ink(shape('M306 104l8-14v28z', C.cyan) + box(212, 102, 94, 34, '#c98a4a', 3)),
    line('M214 119h90M224 104v30M294 104v30', C.earth, 3),
    ink(shape('M208 110q4-42 51-42t51 42q-12-9-25 0q-13-9-26 0q-13-9-26 0q-12-9-25 0z', '#dfe5f5')),
    line('M238 78q-10 10-12 24M280 78q10 10 12 24', C.rail, 2.5),
    ink(dot(259, 46, 17, C.sign)) + line('M252 41q1-9 9-8q8 2 4 9q-6 4-6 9', C.night, 4) + dot(259, 58, 2.6, C.night),
  ].join(''),

  /* A chef takes one of three new tools after the rush. */
  'pick-one-of-three': [
    sky('#3a2d70'),
    ground(132, '#2a2054'),
    card(130, 76, C.cream, -5, oval(0, -9, 9, 15, 'none', `stroke="${C.night}" stroke-width="2.5"`) + oval(0, -9, 3, 15, 'none', `stroke="${C.night}" stroke-width="1.8"`) + box(-4, 6, 8, 18, C.cyan, 3, OUTLINE), 54, 76),
    card(274, 76, C.cream, 5, shape('M-8-28q17 6 13 34H-8z', C.rail, OUTLINE) + box(-8, 6, 13, 19, C.wood, 3, OUTLINE), 54, 76),
    /* The one taken. */
    dot(202, 62, 50, C.sign, 'opacity=".22"'),
    card(202, 60, C.white, 0, box(-3, 4, 7, 27, C.wood, 3, OUTLINE) + dot(0, -9, 19, C.slate, OUTLINE) + dot(0, -9, 12, C.night) + oval(-2, -10, 7, 5.5, C.white) + dot(-1, -10, 3, C.sign), 58, 82),
    box(171, 17, 62, 86, 'none', 8, `stroke="${C.sign}" stroke-width="4"`),
    dot(231, 22, 12, '#2f9e44', OUTLINE) + tick(231, 22, 5.5),
    /* The finger that picks. */
    hand(212, 130, -20, C.white),
    /* The chef. */
    shape('M14 154v-38q4-20 32-20t32 20v38z', C.white, OUTLINE) + dot(46, 118, 3, C.night) + dot(46, 133, 3, C.night),
    dot(46, 78, 18, C.cream, OUTLINE) + eyes(52, 76, 11, 3.4, [1, -0.5]) + line('M42 86q8 7 15 0', C.night, 2),
    shape('M30 64q-14-4-8-16t18-6q6-10 16-3q14-4 16 9t-11 16z', C.white, OUTLINE) + box(31, 58, 31, 10, C.white, 2, OUTLINE),
  ].join(''),

  /* A florist makes a bouquet of three of the same bloom. */
  'make-the-set': [
    sky('#2f6249'),
    ground(112, '#8a5a3c'),
    line('M0 113H320', '#a8683a', 5),
    /* The hand on the counter: three of a kind are chosen. */
    card(36, 120, C.cream, -6, daisy(C.white), 40, 56),
    many([80, 126, 172], (x) => box(x - 21, 75, 42, 58, C.cream, 5, `stroke="${C.sign}" stroke-width="4"`) + at(x, 104, tulip(C.red))),
    card(216, 120, C.cream, 6, daisy('#6fb8ff'), 40, 56),
    way('M106 68Q150 24 208 38', C.sign, 4) + arrow(218, 41, 9, 20, C.sign),
    /* The bouquet. */
    line('M264 66L248 40M264 66V34M264 66l16-26', '#3fae5a', 4),
    at(246, 40, bloom(C.red), 'rotate(-28) scale(1.25)') + at(282, 40, bloom(C.red), 'rotate(28) scale(1.25)') + at(264, 36, bloom(C.red), 'scale(1.3)'),
    shape('M232 50l20 62h24l20-62q-16 14-32 8q-16 6-32-8z', C.cyan, OUTLINE),
    line('M248 92h32', C.magenta, 6) + shape('M264 92l-14-8v16zM264 92l14-8v16z', C.magenta, OUTLINE),
    star(224, 20, 11),
    star(302, 88, 8),
  ].join(''),

  /* A night clerk decides whether to let a strange guest in. */
  'branching-tale': [
    sky('#1d1840'),
    ground(132, '#3a2038'),
    /* The door, open to the rain. */
    box(126, 14, 76, 120, '#0a1230', 4, `stroke="${C.wood}" stroke-width="7"`),
    line('M138 24l-5 12M186 30l-5 12M192 66l-5 12M136 70l-5 12M160 22l-5 12', '#9fc4ff', 2),
    /* The guest. */
    shape('M140 130V76q2-30 24-30t24 30v54q-8-9-16 0q-8-9-16 0q-8-9-16 0z', '#dfe5f5', OUTLINE),
    eyes(160, 72, 17, 6, [-2, 0.5]) + oval(159, 90, 4.5, 6, C.night),
    box(146, 30, 34, 20, C.slate, 3, OUTLINE) + box(146, 42, 34, 6, C.magenta, 0) + box(138, 49, 50, 6, C.slate, 3, OUTLINE),
    line('M186 96v10', C.night, 3) + box(174, 104, 28, 21, C.amber, 4, OUTLINE) + line('M183 104v21M193 104v21', C.earth, 2),
    /* The clerk behind the desk. */
    shape('M26 108V92q4-18 28-18t28 18v16z', '#c2453a', OUTLINE),
    dot(54, 58, 17, C.cream, OUTLINE) + eyes(60, 58, 11, 3.4, [1.3, 0]) + line('M55 70h9', C.night, 2) + shape('M37 56q-2-22 19-21t15 14q-16-7-34 7z', C.earth, OUTLINE),
    box(10, 100, 96, 9, '#d08a4a', 3, OUTLINE) + box(16, 109, 84, 40, C.wood, 2, OUTLINE) + box(28, 118, 60, 22, C.earth, 3),
    shape('M80 99q0-13 11-13t11 13z', C.sign, OUTLINE) + dot(91, 85, 3, C.sign),
    /* The two ways the story can go. */
    way('M212 76Q232 74 250 48M212 76Q232 78 250 114', C.sign, 4),
    dot(276, 42, 27, '#2f9e44', OUTLINE) + at(272, 42, dot(-8, 0, 8, 'none', `stroke="${C.sign}" stroke-width="5"`) + line('M1 0h19M14 0v8M20 0v7', C.sign, 5), 'rotate(-20)'),
    dot(276, 116, 27, '#a3283a', OUTLINE) + cross(276, 116, 11, C.white),
  ].join(''),
};
