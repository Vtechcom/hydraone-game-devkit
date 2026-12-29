import { arrow, at, box, burst, C, cross, dot, eyes, ground, line, many, OUTLINE, oval, shape, sky, way } from './kit.ts';

/** An arm or leg with the dark outline. */
const limb = (d: string, color: string, width: number): string => line(d, C.night, width + 4) + line(d, color, width);

/** Draws what is inside with the dark outline. */
const ink = (inner: string): string => `<g ${OUTLINE}>${inner}</g>`;

/** Dots of one size and colour, as one path. */
const dots = (points: string, color: string, r: number): string => line(points, color, r * 2);

const pumpkin = (x: number, y: number, r: number): string =>
  line(`M${x} ${y - r * 0.8}q0-6 6-8`, '#5c8a2a', 4) +
  oval(x, y, r * 1.15, r * 0.9, '#ff8a1f', OUTLINE) +
  oval(x, y, r * 0.5, r * 0.9, 'none', 'stroke="#c85e0a" stroke-width="2"');

/** A wall lamp, lit or not. */
const lamp = (x: number, y: number, lit: boolean): string =>
  (lit ? dot(x, y, 19, C.sign, 'opacity=".3"') : '') + dot(x, y, 10, lit ? C.sign : C.rail, OUTLINE) + box(x - 6, y + 8, 12, 7, C.slate, 2, OUTLINE);

/** A snail that crawls to the left. */
const snail = (x: number, y: number): string =>
  at(
    x,
    y,
    line('M-17-4l-5-15M-9-5l1-15', '#d8c27a', 3) +
      ink(dot(-22, -20, 3.5, C.white) + dot(-8, -21, 3.5, C.white) + shape('M-24 12q-2-18 10-18t10 12h26q2 6-6 6z', '#d8c27a') + dot(8, -5, 14, '#c2566f')) +
      line('M8-5a3 3 0 0 1 5 3a7 7 0 0 1-12 0a10 10 0 0 1 16-9', C.cream, 2.5),
  );

const lettuce = (x: number, y: number): string => {
  const leaves = `M${x - 12} ${y + 2}h0M${x + 12} ${y + 2}h0M${x - 7} ${y - 9}h0M${x + 7} ${y - 9}h0M${x} ${y + 3}h0`;
  return dots(leaves, '#4f8a1e', 11.5) + dots(leaves, C.lime, 9) + line(`M${x - 17} ${y - 2}q9 0 11 11M${x + 17} ${y - 2}q-9 0-11 11M${x - 10} ${y - 13}q10 3 10 13q0-10 10-13`, '#4f8a1e', 2);
};

/** A crumpled sheet of paper. */
const wad = (x: number, y: number, r = 9): string =>
  shape(`M${x - r} ${y - r * 0.3}L${x - r * 0.4} ${y - r}L${x + r * 0.5} ${y - r * 0.85}L${x + r} ${y - r * 0.1}L${x + r * 0.6} ${y + r * 0.85}L${x - r * 0.5} ${y + r}Z`, C.white, OUTLINE) +
  line(`M${x - r * 0.5} ${y - r * 0.3}L${x} ${y}L${x + r * 0.5} ${y - r * 0.3}M${x} ${y}l${-r * 0.2} ${r * 0.6}`, C.rail, 1.5);

/** Six-sided cells of a honeycomb, as one path. */
const comb = (cells: readonly (readonly [number, number])[], fill: string, edge = '#ffcb3d'): string =>
  shape(many(cells, ([x, y]) => `M${x} ${y - 20}l17 10v20l-17 10l-17-10v-20z`), fill, `stroke="${edge}" stroke-width="3" stroke-linejoin="round"`);

/** Flowers of one colour: five petals around a dark heart. */
const flowers = (color: string, at_: readonly (readonly [number, number])[]): string =>
  dots(many(at_, ([x, y]) => `M${x} ${y - 7}h0M${x + 7} ${y - 2}h0M${x + 4} ${y + 6}h0M${x - 4} ${y + 6}h0M${x - 7} ${y - 2}h0`), color, 5) +
  dots(many(at_, ([x, y]) => `M${x} ${y}h0`), C.night, 3.5);

export const aiming = {
  /* A catapult flings a pumpkin at a scarecrow fort. */
  'pull-and-launch': [
    sky('#74385a'),
    dot(160, 140, 44, C.amber, 'opacity=".7"'),
    ground(134, '#4a2c22'),
    /* The catapult, pulled back. */
    limb('M54 122L74 90L96 122', C.wood, 7),
    limb('M96 112L32 70', '#d08a4a', 8),
    box(36, 118, 78, 11, C.wood, 4, OUTLINE) + dot(52, 134, 10, C.earth, OUTLINE) + dot(100, 134, 10, C.earth, OUTLINE) + dot(52, 134, 3, C.cream) + dot(100, 134, 3, C.cream),
    shape('M16 64q2 18 17 18t17-18z', '#d08a4a', OUTLINE),
    pumpkin(33, 56, 14),
    way('M30 84L18 106', C.white, 4) + dot(16, 112, 7, 'none', `stroke="${C.white}" stroke-width="3"`),
    way('M50 46C96-2 186 0 238 62', C.sign, 4),
    /* The fort and its scarecrow. */
    many([[222, 108, 10, 26], [288, 108, 10, 26], [232, 76, 10, 24], [278, 76, 10, 24]] as const, ([x, y, w, h]) => box(x, y, w, h, C.wood, 2, OUTLINE)),
    box(216, 99, 88, 10, '#d08a4a', 2, OUTLINE) + box(226, 67, 68, 10, '#d08a4a', 2, OUTLINE),
    line('M260 67V36M240 46H280', C.wood, 5),
    shape('M248 62l3-22h18l3 22-6-4-6 5-6-5z', '#3f6fb0', OUTLINE),
    line('M240 46l-5 7M240 46l-7 1M280 46l5 7M280 46l7 1', C.sign, 2.5),
    dot(260, 30, 11, C.cream, OUTLINE) + line('M254 28l4 4m0-4l-4 4M262 28l4 4m0-4l-4 4', C.night, 1.8) + line('M255 36h10', C.night, 1.8),
    shape('M243 22h34v-4h-8l-4-9h-10l-4 9h-8z', C.sign, OUTLINE),
    burst(234, 68, 17, C.white),
  ].join(''),

  /* A window cleaner keeps a sponge bouncing off the grime of a tower. */
  'paddle-and-bricks': [
    sky('#1c7496'),
    box(40, 0, 240, 93, '#c9d2ea', 0),
    many(Array.from({ length: 12 }, (_, i) => i), (i) => box(48 + (i % 4) * 58, 8 + Math.floor(i / 4) * 28, 50, 23, [4, 8, 9].includes(i) ? '#7fe3ff' : '#8a7458')),
    line('M114 50l12-13M128 51l7-8M56 77l12-13M70 78l7-8M114 77l12-13', C.white, 2.5),
    dots('M62 19h0M86 22h0M118 18h0M184 21h0M232 16h0M254 23h0M146 52h0M180 46h0M200 41h0M250 48h0M178 74h0M202 79h0M236 70h0', '#5b4530', 4.5),
    line(many([73, 131, 189, 247], (x) => `M${x} 8v23M${x} 36v23M${x} 64v23`), '#c9d2ea', 2),
    line('M110 54l14-15M122 56l9-9', C.white, 3),
    burst(124, 47, 21),
    way('M172 94L152 76L128 50', C.white, 4),
    at(146, 70, ink(box(-15, -11, 30, 22, C.sign, 7) + box(-15, 4, 30, 7, '#3fae5a', 3)) + dots('M-6-4h0M5-2h0M10-6h0', '#c99500', 2), 'rotate(-18)'),
    /* The cradle on its ropes, the cleaner and the flat paddle. */
    line('M148 0V136M248 0V136', C.night, 1.5),
    limb('M186 130L172 106M210 130L224 106', C.cream, 6),
    ink(shape('M182 140v-6q2-9 16-9t16 9v6z', C.magenta) + dot(198, 117, 10, C.cream)),
    eyes(196, 116, 8, 2.6, [-1, -1]) + ink(shape('M187 113q1-12 12-12t11 12z', C.red)),
    ink(box(158, 94, 80, 10, C.magenta, 5) + box(140, 136, 116, 14, C.amber, 4)) + line('M156 137v12M180 137v12M216 137v12M240 137v12', C.night, 2),
    arrow(140, 99, 9, 180, C.sign) + arrow(258, 99, 9, 0, C.sign),
  ].join(''),

  /* A laser bounced between mirrors lights the lamps of a museum. */
  'bank-shot': [
    sky('#2c1538'),
    box(12, 10, 296, 140, '#3d2150', 4, `stroke="${C.rail}" stroke-width="5"`),
    /* The straight way is blocked by the display case. */
    way('M48 76L150 65', C.rail) + cross(140, 66),
    line('M46 76L92 15L196 144L270 60', C.red, 9, 'opacity=".35"') + line('M46 76L92 15L196 144L270 60', '#ff8a8a', 3),
    many([[92, 13, 0], [196, 147, 0]] as const, ([x, y]) => box(x - 22, y - 3, 44, 7, '#cfeeff', 2, OUTLINE)),
    /* The emitter. */
    at(36, 89, box(-18, -10, 30, 20, C.cyan, 5, OUTLINE) + box(10, -6, 10, 12, C.rail, 2, OUTLINE) + dot(-6, 0, 4, C.night), 'rotate(-53)'),
    /* The case. */
    box(158, 82, 38, 12, C.wood, 2, OUTLINE),
    box(160, 36, 34, 46, '#8fd3ff', 3, `opacity=".3" stroke="${C.white}" stroke-width="3"`),
    shape('M170 82q-12-13 2-26v-8h10v8q14 13 2 26z', C.cyan, OUTLINE),
    lamp(121, 51, true),
    lamp(245, 88, true),
    lamp(284, 46, false),
    burst(92, 17, 13),
    burst(196, 142, 9),
  ].join(''),

  /* A gardener holds the snails off the lettuce with a hose. */
  'wave-defence': [
    sky('#2d7361'),
    dot(276, 30, 15, C.cream, 'opacity=".85"'),
    ground(126, '#5b3a29'),
    line('M0 127H320', '#8a5a3c', 4),
    at(48, 108, lettuce(0, 0), 'scale(1.6)'),
    line('M110 104C92 108 108 152 62 146S14 150 -4 146', '#1fa35a', 7),
    limb('M106 118L102 140h-6M122 118L130 140h8', '#3f6fb0', 10),
    shape('M98 120V94q2-14 17-14t17 14v26z', C.red, OUTLINE) + box(104, 98, 22, 24, '#3f6fb0', 4, OUTLINE),
    dot(116, 68, 14, C.cream, OUTLINE) + eyes(122, 67, 9, 3, [1, 0]) + line('M118 76q5 3 9-1', C.night, 2),
    oval(114, 56, 27, 7, C.sign, OUTLINE) + shape('M100 55q0-17 15-17t15 17z', C.sign, OUTLINE),
    limb('M122 94L134 108L148 100', C.cream, 7),
    at(153, 97, box(-9, -5, 18, 10, C.amber, 3, OUTLINE), 'rotate(-20)'),
    way('M164 92Q188 76 212 104', '#9fe6ff', 7),
    way('M162 96Q184 90 206 108', '#9fe6ff', 5),
    snail(242, 114),
    snail(290, 114),
    burst(214, 104, 20, C.white),
    dots('M202 84h0M228 90h0M198 112h0', '#9fe6ff', 3.5),
    arrow(264, 78, 14, 180, C.sign),
  ].join(''),

  /* Crumpled drafts into an office bin while a fan blows. */
  'arc-toss': [
    sky('#3b4a80'),
    ground(138, '#273160'),
    /* The thrower at the desk. */
    shape('M20 118V96q2-20 26-20t26 20v22z', C.cyan, OUTLINE),
    dot(46, 60, 16, C.cream, OUTLINE) + shape('M30 58q0-18 19-17q15 2 14 14q-12-9-33 3z', C.earth) + eyes(52, 60, 10, 3, [1, -1]),
    limb('M62 92L80 86L90 66', C.cream, 8),
    box(10, 108, 92, 9, C.wood, 3, OUTLINE) + limb('M20 118v22M92 118v22', C.wood, 6),
    wad(32, 101, 7),
    way('M94 56C122 6 192 6 214 90', C.sign, 4),
    wad(146, 25, 12),
    /* The fan and its wind. */
    line('M284 92V138M270 140h28', C.rail, 6),
    dot(282, 70, 25, C.slate, OUTLINE),
    many([0, 120, 240], (turn) => oval(282, 59, 7, 12, C.cyan, `transform="rotate(${turn + 20} 282 70)"`)),
    dot(282, 70, 5, C.sign, OUTLINE),
    line('M250 58q-10-6-20 0t-20 0M250 72q-10-6-20 0t-20 0t-20 0M250 86q-10-6-20 0', C.white, 3, 'opacity=".65"'),
    /* The bin, moving. */
    wad(210, 100, 8),
    wad(226, 98, 8),
    shape('M194 102h48l-7 40h-34z', '#b9c3e0', OUTLINE) + box(190, 99, 56, 8, C.rail, 3, OUTLINE) + line('M206 111l3 25M218 111v25M230 111l-3 25', C.slate, 3),
    wad(264, 134, 8),
    arrow(178, 124, 8, 180, C.white) + arrow(258, 112, 8, 0, C.white),
  ].join(''),

  /* A beekeeper shoots pollen into a honeycomb of flowers. */
  'bubble-pop': [
    sky('#4f3411'),
    box(64, 6, 236, 7, C.wood, 3),
    comb([[96, 30], [130, 30], [164, 30], [198, 30], [232, 30], [266, 30], [113, 60], [147, 60], [249, 60]], '#b5771c'),
    comb([[181, 60], [215, 60], [198, 90]], '#d9921f', C.white),
    flowers(C.cyan, [[96, 30], [130, 30], [232, 30], [249, 60]]),
    flowers(C.white, [[164, 30], [266, 30], [113, 60], [147, 60]]),
    flowers(C.magenta, [[198, 30], [181, 60], [215, 60], [198, 90]]),
    /* The shot that makes three, and the one that drops. */
    burst(198, 68, 48, C.white),
    way('M94 102L170 92', C.sign, 4),
    at(266, 118, comb([[0, 0]], '#b5771c') + flowers(C.cyan, [[0, 0]]), 'rotate(22) scale(.8)'),
    line('M258 88v10M270 86v12', C.cream, 3),
    /* The beekeeper and the puffer. */
    ink(shape('M18 160v-30q4-20 26-20t26 20v30z', C.white) + dot(44, 92, 15, C.cream)),
    eyes(49, 92, 9, 3, [1, -0.5]),
    box(25, 77, 38, 34, '#dfe5f5', 8, `opacity=".3" stroke="${C.night}" stroke-width="2"`) + line('M34 79v30M44 79v30M54 79v30M26 88h36M26 100h36', C.night, 0.8, 'opacity=".45"'),
    ink(oval(44, 77, 29, 7, C.sign) + shape('M31 76q0-15 13-15t13 15z', C.sign)),
    limb('M64 126L78 114', C.white, 9),
    at(84, 108, ink(box(-12, -7, 26, 14, C.amber, 5) + box(12, -10, 7, 20, C.wood, 2)), 'rotate(-20)'),
  ].join(''),
};
