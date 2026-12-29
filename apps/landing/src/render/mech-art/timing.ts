import { arrow, at, box, burst, C, dot, eyes, ground, line, many, OUTLINE, oval, shape, sky, way } from './kit.ts';

/** Draws what is inside with the dark outline. */
const ink = (inner: string): string => `<g ${OUTLINE}>${inner}</g>`;

const raindrop = (x: number, y: number, r: number): string =>
  shape(`M${x} ${y - r * 2}Q${x + r * 1.2} ${y - r * 0.5} ${x + r} ${y + r * 0.2}A${r} ${r} 0 0 1 ${x - r} ${y + r * 0.2}Q${x - r * 1.2} ${y - r * 0.5} ${x} ${y - r * 2}Z`, '#6fd2ff', OUTLINE) +
  oval(x - r * 0.4, y, r * 0.2, r * 0.4, C.white);

const drum = (x: number, color: string): string =>
  ink(shape(`M${x - 30} 118v24a30 8 0 0 0 60 0v-24z`, color)) +
  line(`M${x - 28} 124l9 22l10-20l9 24l9-24l10 20l9-22`, C.cream, 2) +
  ink(oval(x, 118, 30, 9, C.cream));

/** A block of sponge cake with icing that runs down. */
const layer = (x: number, y: number, w: number, fill: string, icing: string): string => {
  const step = (w - 4) / 4;
  return (
    box(x - w / 2, y, w, 22, fill, 4, OUTLINE) +
    shape(`M${x - w / 2 + 2} ${y + 2}h${w - 4}v4${`q${-step / 2} 12 ${-step} 0`.repeat(4)}z`, icing)
  );
};

/** A part of a ring, between two angles in degrees. */
const arc = (x: number, y: number, r: number, from: number, to: number, color: string, width: number): string => {
  const p = (deg: number): string => `${(x + Math.cos((deg * Math.PI) / 180) * r).toFixed(1)} ${(y + Math.sin((deg * Math.PI) / 180) * r).toFixed(1)}`;
  return line(`M${p(from)}A${r} ${r} 0 0 1 ${p(to)}`, color, width, 'style="stroke-linecap:butt"');
};

/** An arm or leg with the dark outline. */
const limb = (d: string, color: string, width: number): string => line(d, C.night, width + 4) + line(d, color, width);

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

export const timing = {
  /* Raindrops onto three drums in a back alley. */
  'tap-to-the-beat': [
    sky('#2b2150'),
    many([[12, 14], [268, 26], [282, 62], [16, 72], [108, 8], [190, 40]] as const, ([x, y]) => box(x, y, 26, 11, '#3d3068', 2)),
    many([80, 160, 240], (x) => box(x - 28, 0, 56, 92, C.white, 0, 'opacity=".06"')),
    line('M36 92H284', C.sign, 4),
    many([80, 240], (x) => oval(x, 92, 19, 7, 'none', `stroke="${C.sign}" stroke-width="3"`)),
    burst(160, 92, 36),
    raindrop(80, 40, 13) + raindrop(240, 66, 13) + raindrop(160, 90, 15),
    line('M80 6V10M240 16V34M152 36V56M168 36V56', '#9fc4ff', 3),
    drum(80, C.magenta),
    drum(160, C.lime),
    drum(240, C.cyan),
    /* The finger that taps. */
    hand(188, 138, -42, C.amber),
  ].join(''),

  /* A blacksmith strikes a sword when the heat gauge is just right. */
  'stop-the-marker': [
    sky('#3d2421'),
    ground(136, '#26150f'),
    box(40, 20, 240, 24, C.night, 12),
    box(46, 25, 100, 14, '#4f7fc4', 4) + box(146, 25, 40, 14, C.amber, 0) + box(186, 25, 40, 14, C.mint, 0) + box(226, 25, 48, 14, C.red, 4),
    box(186, 22, 40, 20, 'none', 3, `stroke="${C.white}" stroke-width="2.5"`),
    ink(shape('M163 9h22l-11 18z', C.white)),
    line('M154 11h-12M152 18h-20', C.white, 2.5, 'opacity=".6"'),
    /* Anvil and hot blade. */
    ink(shape('M178 116H260Q252 128 236 130V138L248 151H188L200 138V130Q184 128 178 116Z', C.rail)),
    oval(236, 110, 56, 14, C.amber, 'opacity=".3"'),
    ink(shape('M188 105H270L288 110.5L270 116H188Z', '#ff7a2e')) + line('M194 110.5H266', C.sign, 3),
    ink(box(182, 100, 7, 21, C.sign, 2) + box(162, 107, 20, 7, C.wood, 2) + dot(160, 110.5, 5, C.sign)),
    /* The smith, hammer up. */
    limb('M72 138v14M100 138v14', C.slate, 12),
    ink(shape('M60 144V108q4-18 26-18t26 18v36z', '#c2453a') + shape('M70 144V110h32v34z', C.wood)),
    ink(dot(88, 78, 17, C.cream) + shape('M71 78q1 30 17 30t18-28q-9 8-18 4t-17-6z', '#7a4a30')),
    eyes(94, 75, 10, 3.2, [1, 0]) + ink(shape('M70 70q3-18 20-18t17 16z', C.slate)),
    limb('M106 104L134 101L146 82', C.cream, 10),
    limb('M142 85L194 76', C.wood, 6),
    at(202, 75, ink(box(-10, -18, 20, 36, '#b9c3e0', 4)), 'rotate(-10)'),
    way('M222 68Q244 78 240 98', C.white),
    burst(228, 102, 17),
  ].join(''),

  /* A baker piles up cake layers until the stand wobbles. */
  'stack-the-tower': [
    sky('#63305c'),
    ground(146, '#8a4a3a'),
    box(152, 130, 16, 16, '#dfe5f5', 2) + box(128, 143, 64, 8, '#dfe5f5', 4) + box(96, 126, 128, 8, C.white, 4, OUTLINE),
    layer(160, 104, 108, '#d98e4a', '#ff8fd8'),
    layer(167, 82, 88, '#8a5433', C.cream),
    layer(159, 60, 72, '#d98e4a', '#8ff0c0'),
    /* The next layer, swinging on its cord. */
    line('M160 0L100 26M160 0L150 26', C.cream, 2),
    layer(125, 25, 66, '#d98e4a', C.sign),
    way('M168 36Q192 34 208 42', C.white) + arrow(214, 46, 7, 35, C.white),
    line('M84 26q-6 10 0 20M74 30q-4 7 0 13M84 132q-5 8 0 16M236 132q5 8 0 16', C.white, 2.5, 'opacity=".7"'),
    /* What stuck out is cut off and falls. */
    at(244, 108, box(-10, -11, 20, 22, '#8a5433', 3, OUTLINE) + box(-10, -11, 20, 6, C.cream, 2), 'rotate(32)'),
    line('M236 84l-3-9M248 84v-10M260 88l4-8', C.cream, 3),
    /* The baker. */
    shape('M18 146v-22q4-16 28-16t28 16v22z', C.white, OUTLINE),
    dot(46, 94, 17, C.cream, OUTLINE) + eyes(51, 92, 10, 3.2, [1, -1]) + oval(52, 103, 4, 5, C.night),
    shape('M30 82q-14-4-8-16t18-6q6-10 16-3q14-4 16 9t-11 16z', C.white, OUTLINE) + box(31, 76, 31, 9, C.white, 2, OUTLINE),
    limb('M66 124Q80 116 80 96', C.white, 9) + dot(80, 92, 6.5, C.cream, OUTLINE),
  ].join(''),

  /* A monkey crosses the canopy vine by vine. */
  'swing-and-release': [
    sky('#10463a'),
    ground(138, C.sea),
    line('M0 141q20-7 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0', '#6fd2ff', 3),
    many([[14, 2, '#2f8a4a'], [52, -4, '#46a85a'], [96, 0, '#2f8a4a'], [140, -6, '#46a85a'], [186, 0, '#2f8a4a'], [228, -4, '#46a85a'], [272, 2, '#2f8a4a'], [312, -2, '#46a85a']] as const, ([x, y, c]) => oval(x, y, 32, 15, c)),
    line('M78 8Q56 46 30 76', '#a5c94a', 5) + oval(58, 40, 9, 4, C.lime, 'transform="rotate(30 58 40)"'),
    line('M246 8Q240 50 232 96', '#a5c94a', 5) + oval(252, 34, 10, 5, C.lime, 'transform="rotate(25 252 34)"') + oval(230, 62, 10, 5, C.lime, 'transform="rotate(-25 230 62)"') + dot(232, 98, 5, '#a5c94a'),
    way('M32 84Q62 128 106 110', C.sign),
    /* Tail, legs, body, then the head and the reaching arms. */
    line('M128 92C100 114 80 98 90 82S114 78 106 90', '#9a5c38', 6),
    limb('M136 92L122 112L134 120M146 94L146 112L158 116', '#9a5c38', 8),
    oval(146, 82, 24, 17, '#9a5c38', `transform="rotate(-28 146 82)" ${OUTLINE}`) + oval(151, 85, 13, 9, '#f2c99a', 'transform="rotate(-28 151 85)"'),
    limb('M156 82Q196 92 228 74', '#9a5c38', 8) + ink(dot(232, 72, 6.5, '#f2c99a')),
    limb('M158 76Q198 76 224 56', '#9a5c38', 8) + ink(dot(228, 54, 6.5, '#f2c99a')),
    dot(148, 48, 9, '#9a5c38', OUTLINE) + dot(184, 48, 9, '#9a5c38', OUTLINE) + dot(148, 48, 4, '#f2c99a') + dot(184, 48, 4, '#f2c99a'),
    dot(166, 56, 19, '#9a5c38', OUTLINE) + shape('M154 52q4-10 13-3q9-7 13 3q4 18-13 20q-17-2-13-20z', '#f2c99a') + eyes(168, 55, 11, 3.6, [1, 0]) + line('M162 65q7 5 12-1', C.night, 2),
  ].join(''),

  /* A chameleon goes through a spinning ring at the part of its own shade. */
  'colour-gates': [
    sky('#143b60'),
    line('M-4 110q60-8 124 0', C.wood, 11),
    many([[22, 118], [70, 119], [104, 117]] as const, ([x, y]) => oval(x, y, 11, 5, '#46a85a', `transform="rotate(20 ${x} ${y})"`)),
    /* A hoop on a post, in three shades: not a plain ring of four. */
    ground(146, '#2f5a3a'),
    box(184, 130, 12, 24, C.wood, 2, OUTLINE),
    dot(190, 80, 52, 'none', `stroke="${C.night}" stroke-width="23"`),
    arc(190, 80, 52, 122, 238, C.magenta, 18),
    arc(190, 80, 52, 242, 358, C.lime, 18),
    arc(190, 80, 52, 2, 118, C.amber, 18),
    many([0, 60, 120, 180, 240, 300], (turn) => box(236, 77, 12, 6, C.cream, 2, `transform="rotate(${turn} 190 80)"`)),
    arc(190, 80, 68, 292, 338, C.white, 4) + arrow(253, 57, 6, 68, C.white),
    way('M122 78H182', C.white, 4) + arrow(196, 78, 10, 0, C.white),
    /* The chameleon, the colour of the left part. */
    line('M38 90C10 100 4 68 24 64C40 62 42 82 28 80', C.night, 12) + line('M38 90C10 100 4 68 24 64C40 62 42 82 28 80', C.magenta, 8),
    limb('M50 94l-5 10h10M76 94l6 10h10', C.magenta, 6),
    shape('M32 92Q34 66 58 62Q70 60 76 56L90 46L92 62Q108 68 112 78Q106 88 92 88Q78 100 56 98Q38 100 32 92Z', C.magenta, OUTLINE),
    line('M48 70q-4 10 0 20M60 68q-4 10 0 20', '#ff9ae6', 4),
    dot(88, 72, 9, '#ffd0f4', OUTLINE) + dot(91, 72, 3.4, C.night),
    line('M97 84L110 79', C.night, 2),
  ].join(''),

  /* A goalkeeper reaches the penalty just before it goes in. */
  'last-moment-block': [
    sky('#222d5e'),
    ground(122, '#1f8a55'),
    box(0, 134, 320, 10, '#27a064', 0),
    line('M182 22L308 22M208 22V122M232 22V122M256 22V122M280 22V122M182 46H308M182 70H308M182 94H308', C.white, 1, 'opacity=".35"'),
    line('M182 128V22H308V128', C.white, 6),
    /* The taker, on the left, has just kicked. */
    limb('M46 102L36 130H26', C.red, 9) + limb('M52 102L70 112L86 106', C.red, 9),
    limb('M48 80L26 84M48 80L66 70', C.cream, 7),
    limb('M46 78L50 100', C.red, 19) + dot(44, 60, 12, C.cream, OUTLINE) + shape('M32 58q2-14 17-11q9 3 7 11z', C.earth),
    way('M94 100Q120 66 140 60', C.white, 4),
    /* The keeper dives to the ball. */
    limb('M254 90L276 104L296 98M250 96L262 120L284 124', C.slate, 10),
    limb('M222 72L254 92', C.amber, 24),
    limb('M222 68L190 52M226 80L190 72', C.amber, 9),
    dot(222, 52, 14, C.cream, OUTLINE) + shape('M210 48q4-16 20-11q10 5 7 14q-12-9-27-3z', C.earth) + eyes(217, 52, 9, 3, [-1, 0]),
    oval(186, 49, 7, 10, C.cyan, `transform="rotate(-30 186 49)" ${OUTLINE}`) + oval(186, 72, 7, 10, C.cyan, `transform="rotate(30 186 72)" ${OUTLINE}`),
    burst(166, 60, 27),
    dot(166, 60, 14, C.white, OUTLINE) + shape('M166 54l6 4-2 7h-8l-2-7z', C.night),
  ].join(''),
};
