import { arrow, at, box, burst, C, card, dot, eyes, ground, line, many, moon, OUTLINE, oval, shape, sky, stars, tick, way } from './kit.ts';

/** An arm or leg with the dark outline. */
const limb = (d: string, color: string, width: number): string => line(d, C.night, width + 4) + line(d, color, width);

/** Draws what is inside with the dark outline. */
const ink = (inner: string): string => `<g ${OUTLINE}>${inner}</g>`;

/** Dots of one size and colour, as one path. */
const dots = (points: string, color: string, r: number): string => line(points, color, r * 2);

/** The ingredients on the cook's tiles, each drawn around its own centre. */
const FOOD = {
  tomato: dot(0, 2, 14, C.red) + shape('M0-8l-8-3 6-1 2-6 2 6 6 1z', '#2f9e44') + oval(-5, -1, 2.5, 4, '#ff9aa0', 'stroke="none"'),
  egg: shape('M0-16q13 4 13 18q-2 14-13 14t-13-14q0-14 13-18z', '#fffdf4') + oval(-4, -4, 2.5, 5, '#e8dcc0', 'stroke="none"'),
  carrot: shape('M-10-6h20L1 18z', '#ff8a1f') + line('M0-8l-6-8M0-8v-9M0-8l6-8', '#2f9e44', 3.5),
  mushroom: box(-5, -1, 10, 16, C.cream, 4) + shape('M-16 2q0-18 16-18t16 18z', '#a8683a') + dots('M-6-6h0M5-9h0', C.cream, 2.5),
  leaf: shape('M-14 13q-2-27 29-28q1 30-29 28z', C.lime) + line('M-14 13L7-7', '#4f8a1e', 2),
} as const;
type Food = keyof typeof FOOD;

/** What grows from what when two tiles join. */
const seed = (x: number, y: number): string => oval(x, y + 3, 7, 10, '#e2b36a', `transform="rotate(30 ${x} ${y + 3})" ${OUTLINE}`);
const sprout = (x: number, y: number): string =>
  line(`M${x} ${y + 14}v-16`, '#7ed63f', 4) +
  ink(shape(`M${x} ${y - 1}q-17 2-17-12q16-3 17 12zM${x} ${y - 1}q17 2 17-12q-16-3-17 12z`, C.lime));
const bush = (x: number, y: number): string =>
  ink(shape(`M${x - 17} ${y + 13}q-7-16 8-16q0-14 13-12q13 2 11 13q11 2 3 15z`, '#3fae5a')) + dots(`M${x - 6} ${y + 2}h0M${x + 7} ${y - 3}h0M${x + 8} ${y + 8}h0`, C.magenta, 2.5);

/** A piece of wire across a tile, lit or not. */
const wire = (d: string, lit: boolean): string => line(d, C.night, 11) + line(d, lit ? C.sign : C.rail, 6);

const SQUARE = 'style="stroke-linecap:butt"';

/** A library cart with its books, seen from the side; `x` is its left edge. */
const bookCart = (x: number): string =>
  ink(box(x, 66, 6, 60, C.rail, 2) + box(x + 66, 76, 6, 50, C.rail, 2)) +
  line(`M${x + 14} 90v-20M${x + 51} 90v-20M${x + 21} 115v-19M${x + 62} 115v-15`, C.red, 8, SQUARE) +
  line(`M${x + 23} 90v-24M${x + 46} 115v-18`, C.cyan, 8, SQUARE) +
  line(`M${x + 32} 90v-18M${x + 58} 115v-16`, C.sign, 8, SQUARE) +
  line(`M${x + 41} 90v-23M${x + 12} 115v-16`, C.lime, 8, SQUARE) +
  line(`M${x + 33} 115v-14`, C.magenta, 8, SQUARE) +
  ink(box(x + 2, 92, 68, 7, C.amber, 2) + box(x + 2, 118, 68, 8, C.amber, 2)) +
  dots(`M${x + 14} 134h0M${x + 58} 134h0`, C.night, 8) + dots(`M${x + 14} 134h0M${x + 58} 134h0`, C.cream, 3);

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

export const puzzles = {
  /* A cook swaps two ingredients to make a line of three. */
  'swap-three': [
    sky('#17414d'),
    many([0, 1, 2], (r) => many([0, 1, 2], (c) => box(137 + c * 49, 8 + r * 49, 45, 45, '#dfe5f5', 9))),
    ink(
      many(
        ['carrot', 'tomato', 'mushroom', 'tomato', 'leaf', 'tomato', 'egg', 'carrot', 'egg'] as const satisfies readonly Food[],
        (name, i) => at(159.5 + (i % 3) * 49, 30.5 + Math.floor(i / 3) * 49, FOOD[name]),
      ),
    ),
    box(135, 55, 147, 49, 'none', 10, `stroke="${C.sign}" stroke-width="4" stroke-dasharray="9 5"`),
    line('M191 30q-19 24 0 49M226 30q19 24 0 49', C.night, 10) + line('M191 30q-19 24 0 49M226 30q19 24 0 49', C.magenta, 5),
    arrow(190, 80, 7, 50, C.magenta) + arrow(227, 29, 7, 230, C.magenta),
    /* The cook. */
    ink(shape('M26 152v-36q4-20 36-20t36 20v36z', C.white) + dot(62, 76, 20, C.cream)),
    dots('M62 116h0M62 132h0', C.night, 3),
    eyes(69, 75, 12, 3.8, [1, 0]) + line('M58 87q8 6 15 0', C.night, 2),
    ink(shape('M44 60q-15-4-8-17t19-6q7-10 17-3q15-4 17 9t-11 17z', C.white) + box(45, 54, 34, 11, C.white, 2)),
  ].join(''),

  /* The board slides, and two sprouts join into a bush. */
  'slide-and-merge': [
    sky('#4d8a38'),
    ink(box(12, 16, 158, 128, C.earth, 9)),
    many([0, 1, 2], (r) => many([0, 1, 2], (c) => box(18 + c * 50, 22 + r * 40, 46, 36, '#7d5138', 5))),
    seed(141, 37),
    sprout(91, 80),
    sprout(141, 80),
    seed(91, 117),
    bush(141, 119),
    line('M50 76h18M56 88h14M54 122h14', C.cream, 3, 'opacity=".75"'),
    arrow(186, 80, 11, 0, C.sign),
    /* Two of a kind make the next one up. */
    ink(box(204, 12, 48, 46, '#7d5138', 8) + box(262, 12, 48, 46, '#7d5138', 8)),
    sprout(228, 36) + sprout(286, 36),
    line('M228 62l29 18l29-18', C.sign, 5),
    arrow(257, 83, 8, 90, C.sign),
    burst(257, 118, 40),
    at(257, 116, bush(0, 0), 'scale(1.75)'),
  ].join(''),

  /* A mover packs an odd piece of furniture into the last gap of a van. */
  'fit-the-shapes': [
    sky('#2f3a68'),
    ground(140, '#4a5178'),
    ink(box(94, 14, 168, 118, '#dfe5f5', 6) + shape('M262 56h28l20 32v44h-48z', C.cyan)),
    box(100, 20, 156, 104, C.slate, 2),
    line('M126 20v104M152 20v104M178 20v104M204 20v104M230 20v104M100 46h156M100 72h156M100 98h156', C.rail, 1, 'opacity=".5"'),
    shape('M268 64h18l13 22h-31z', C.night),
    dots('M122 139h0M232 139h0M286 139h0', C.night, 12) + dots('M122 139h0M232 139h0M286 139h0', C.rail, 5),
    /* What is packed already: wardrobe, sofa, fridge, table, lamp. */
    ink(box(231, 47, 24, 76, C.wood, 3) + box(101, 100, 102, 23, '#d61fa8', 7) + box(206, 73, 23, 50, '#eaf6ff', 4) + box(155, 72, 46, 8, C.amber, 2) + shape('M235 36l4-13h12l4 13z', C.sign)),
    line('M243 50v70', C.night, 1.5) + dots('M239 84h0M247 84h0', C.sign, 2),
    box(109, 108, 41, 11, C.magenta, 4) + box(154, 108, 41, 11, C.magenta, 4),
    line('M207 90h21M224 78v7M224 95v10', C.rail, 2.5) + line('M160 82v16M196 82v16', C.amber, 5) + line('M245 36v10', C.sign, 3),
    /* The gap, and the chair that fits it. */
    shape('M101 47h25v26h26v25h-51z', 'none', `stroke="${C.sign}" stroke-width="3" stroke-dasharray="7 5"`),
    ink(shape('M22 20h25v26h26v25H22z', C.lime)) + line('M30 28v34h34', '#4f8a1e', 3),
    way('M72 34Q104 8 115 40', C.white, 4) + arrow(116, 45, 7, 85, C.white),
    /* The mover, holding it up. */
    limb('M40 132v16M56 132v16', C.slate, 10),
    ink(shape('M32 134v-22q2-12 16-12t16 12v22z', C.amber)),
    limb('M36 114L28 74M60 114L66 74', C.cream, 7),
    ink(dot(48, 92, 13, C.cream)) + eyes(52, 92, 9, 2.8, [1, -1]) + ink(shape('M35 88q0-13 13-13t14 11h7v4z', C.red)),
  ].join(''),

  /* A librarian pushes a book cart back to its alcove. */
  'push-the-crates': [
    sky('#52312a'),
    box(14, 42, 88, 6, C.wood, 2) + box(112, 42, 88, 6, C.wood, 2),
    line('M21 41V18M63 41V22M119 41V20M161 41V16', C.cyan, 8, 'opacity=".55" style="stroke-linecap:butt"') +
      line('M32 41V22M84 41V18M130 41V24M182 41V20', C.sign, 8, 'opacity=".55" style="stroke-linecap:butt"') +
      line('M43 41V16M95 41V24M141 41V18M192 41V22', C.magenta, 8, 'opacity=".55" style="stroke-linecap:butt"'),
    ground(142, '#2f1a16'),
    /* The alcove marked for the cart. */
    shape('M220 142V56a44 44 0 0 1 88 0v86z', '#1c0f10', `stroke="${C.wood}" stroke-width="7"`),
    box(228, 70, 72, 70, 'none', 5, `stroke="${C.sign}" stroke-width="3" stroke-dasharray="9 7"`),
    oval(264, 143, 36, 5, C.sign, 'opacity=".55"'),
    bookCart(112),
    way('M192 108H238', C.white, 5) + arrow(248, 108, 10, 0, C.white),
    /* The librarian, leaning into the push. */
    limb('M60 112L38 142h-10M68 112L76 142h10', C.slate, 10),
    limb('M62 110L80 78', '#2f8a8a', 30),
    ink(dot(90, 50, 16, C.cream) + shape('M74 52q-4-22 16-22q17 1 16 15q-14-6-32 7z', '#c9d2ea') + dot(72, 38, 9, '#c9d2ea')),
    line('M88 53a6 6 0 1 0 12 0a6 6 0 1 0-12 0M102 53a4 4 0 1 0 8 0a4 4 0 1 0-8 0M92 63l8-1', C.night, 2) + dot(95, 53, 1.8, C.night),
    limb('M80 76L96 90L112 84', C.cream, 7),
    line('M14 104h16M10 120h20', C.cream, 3, 'opacity=".7"'),
  ].join(''),

  /* An electrician turns one junction after another to light a dark street. */
  'rotate-the-pipes': [
    sky('#0e1433'),
    stars([[20, 18], [68, 14], [150, 12], [204, 20], [300, 24]]),
    moon(250, 16, 8),
    shape('M6 160v-44l24-18 24 18v44zM262 160v-32l24-18 24 18v32z', '#232b57'),
    box(18, 120, 10, 12, C.sign, 1) + box(34, 120, 10, 12, C.sign, 1) + box(274, 134, 10, 12, C.night, 1) + box(292, 134, 10, 12, C.night, 1),
    many([0, 1], (r) => many([0, 1, 2, 3], (c) => box(68 + c * 48, 32 + r * 48, 46, 46, C.slate, 6))),
    /* The way of the current, lit as far as it is joined. */
    wire('M50 55H139V103H162M139 55V24', true),
    wire('M187 80V126M212 103H235V80M235 78V55H290M212 55H235M91 80v23h23', false),
    /* The source. */
    box(16, 40, 36, 32, C.cyan, 6, OUTLINE) + shape('M37 43l-12 15h8l-3 12 13-16h-8z', C.sign, OUTLINE),
    /* The tile in turn. */
    box(164, 80, 46, 46, C.white, 6, 'fill-opacity=".16" stroke="#fff" stroke-width="3"'),
    line('M166 72q21-22 42 0', C.white, 4) + arrow(208, 71, 7, 55, C.white),
    hand(199, 131, -32, C.amber),
    /* A lamp that is on already, and the one that waits. */
    line('M139 32V20', C.sign, 4) + dot(139, 17, 17, C.sign, 'opacity=".3"') + dot(139, 17, 9, C.sign, OUTLINE),
    line('M290 140V40q0-8-12-8', C.rail, 5) + shape('M266 42q0-12 12-12t12 12z', C.rail, OUTLINE) + dot(278, 45, 5, C.dusk, OUTLINE),
  ].join(''),

  /* A ranger matches the tracks to the animal that made them. */
  'memory-pairs': [
    sky('#5f3c2a'),
    line('M0 40H320M0 80H320M0 120H320', '#4a2c20', 2),
    ink(many([[21, 9], [151, 9], [216, 9], [21, 81], [86, 81], [216, 81]] as const, ([x, y]) => box(x, y, 52, 68, '#1f7a52', 5))),
    many([[47, 43], [177, 43], [242, 43], [47, 115], [112, 115], [242, 115]] as const, ([x, y]) => at(x, y, shape('M-11 11q-2-24 23-23q1 26-23 23z', C.mint) + line('M-14 14L5-6', '#1f7a52', 2))),
    /* The two that are turned: paw prints and a bear. */
    card(112, 42, C.cream, -5, shape('M-13 17q-2-16 13-16t13 16q-5 8-13 3q-8 5-13-3z', C.earth) + dots('M-17-1h0M-7-14h0M7-14h0M17-1h0', C.earth, 6), 52, 68),
    card(
      177,
      115,
      C.cream,
      5,
      ink(dot(-15, -15, 8, C.wood) + dot(15, -15, 8, C.wood) + dot(0, 2, 22, C.wood) + oval(0, 11, 12, 10, C.cream)) +
        dots('M-8-4h0M8-4h0', C.night, 3) + oval(0, 6, 5, 3.5, C.night) + line('M0 9v4q-4 4-7 1M0 13q4 4 7 1', C.night, 2),
      52,
      68,
    ),
    box(84, 6, 56, 72, 'none', 7, `stroke="${C.sign}" stroke-width="3" transform="rotate(-5 112 42)"`),
    box(149, 79, 56, 72, 'none', 7, `stroke="${C.sign}" stroke-width="3" transform="rotate(5 177 115)"`),
    way('M140 58Q174 62 176 80', C.sign, 4),
    dot(150, 76, 13, '#2f9e44', OUTLINE) + tick(150, 76, 6),
    burst(177, 115, 47),
  ].join(''),
};
