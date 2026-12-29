import { arrow, at, box, burst, C, coin, dot, eyes, ground, line, many, OUTLINE, oval, person, shape, sky, way } from './kit.ts';

/* One dark outline round everything inside, instead of one on each shape. */
const ink = (...parts: string[]): string => `<g ${OUTLINE}>${parts.join('')}</g>`;

/* An ant seen from above, facing right before it is turned. */
const ant = (x: number, y: number, turn: number): string =>
  at(x, y, line('M-3 0l-5-9M-3 0l-5 9M1 0v-10M1 0v10M4 0l5-9M4 0l5 9M12-2l5-5M12 2l5 5', '#3a1414', 1.8) + oval(-10, 0, 7.5, 5.5, '#4a1c18') + oval(0, 0, 5, 4, '#4a1c18') + dot(9, 0, 5, '#4a1c18') + dot(11, -2, 1.3, C.white) + dot(11, 2, 1.3, C.white), `rotate(${turn})`);

const castle = (x: number, y: number): string =>
  at(x, y, ink(shape('M-21 22V-10h8v7h9v-7h8v7h9v-7h8v32z', '#f2c46d')) + shape('M-7 22V12a7 7 0 0 1 14 0v10z', '#8a5a2a') + line('M0-4v-20', C.night, 2) + shape('M1-24l15 5-15 6z', C.red));

/* A customer: the face says how long the wait has been. */
const guest = (x: number, shirt: string, cross: boolean): string =>
  ink(shape(`M${x - 17} 140v-26a17 16 0 0 1 34 0v26z`, shirt), dot(x, 86, 14, C.cream)) + eyes(x - 3, 84, 9, 3, [-1, 0]) + line(cross ? `M${x - 11} 77l7 3M${x + 5} 77l-7 3M${x - 8} 95q5-4 9 0` : `M${x - 8} 92q5 4 9 0`, C.night, 2);

/* What a customer wants, and the patience that is left. */
const order = (x: number, topping: string, left: number, color: string): string =>
  box(x - 22, 14, 44, 36, C.white, 11) + shape(`M${x - 5} 49l5 9 5-9z`, C.white) + shape(`M${x - 14} 30h28q-2 15-14 15t-14-15z`, C.red) + topping + box(x - 20, 62, 40, 8, C.night, 4) + box(x - 18, 64, left, 4, color, 2);

/* A striped awning with a scalloped edge: every stripe and scallop of one colour is one path. */
const awning = (x: number, y: number, w: number, color: string): string => {
  const scallops = (from: number): string => Array.from({ length: Math.floor((w - from) / 20) }, (_, i) => `M${x + from + i * 20} ${y + 16}a5 5 0 0 0 10 0z`).join('');
  return box(x, y, w, 16, C.cream, 3) + shape(Array.from({ length: Math.floor(w / 20) }, (_, i) => `M${x + 3 + i * 20} ${y}h10v16h-10z`).join('') + scallops(0), color) + shape(scallops(10), C.cream);
};

const tile = (x: number, y: number, fill: string): string => shape(`M${x} ${y - 14}l32 14-32 14-32-14z`, fill, 'stroke="#2c6b37" stroke-width="1.5"');
const house = (x: number, y: number, roof: string): string =>
  ink(box(x - 12, y - 18, 24, 22, C.cream, 2), shape(`M${x - 17} ${y - 17}l17-16 17 16z`, roof), box(x - 4, y - 8, 8, 12, C.wood, 1));
const tree = (x: number, y: number): string => ink(box(x - 2, y - 10, 5, 14, C.wood, 1), dot(x - 6, y - 14, 9, '#1f8a4c'), dot(x + 7, y - 15, 8, '#2aa35a'), dot(x + 1, y - 24, 10, '#35b866'));
const verdict = (x: number, y: number, up: boolean): string => dot(x, y, 11, C.white, OUTLINE) + arrow(x, y, 6, up ? -90 : 90, up ? '#14925a' : C.red);

/* The round ends every stroke of the kit repeats are said once for the whole scene. */
const ROUND = ' stroke-linecap="round" stroke-linejoin="round"';
const compact = <K extends string>(scenes: Record<K, string>): Record<K, string> =>
  Object.fromEntries(Object.entries<string>(scenes).map(([key, svg]) => [key, `<g${ROUND}>${svg.replaceAll(ROUND, '').replaceAll(' stroke-linejoin="round"', '')}</g>`])) as Record<K, string>;

export const building = compact({
  /* Sandcastles between a column of ants and the picnic. */
  'tower-defence': [
    sky('#3f8f4a'),
    line('M-8 44C60 44 70 116 140 116S220 62 272 80', '#e8cc92', 30),
    box(262, 60, 48, 42, C.white, 4, OUTLINE) + many([0, 1, 2, 3, 4, 5], (i) => box(262 + (i % 3) * 16 + (i > 2 ? 8 : 0), 60 + (i > 2 ? 21 : 0), 8, 21, C.red, 0)),
    line('M274 76q11-20 22 0', C.wood, 4) + shape('M270 76h30l-4 18h-22z', '#c98a45', OUTLINE),
    many([[14, 47, 14], [44, 62, 38], [74, 89, 46], [106, 109, 20]] as const, ([x, y, turn]) => ant(x, y, turn)),
    castle(46, 118),
    castle(150, 62),
    way('M140 44C118 40 106 66 106 92', C.white, 4),
    burst(107, 106, 17),
    dot(106, 92, 4.5, C.white, OUTLINE),
    shape('M204 144v-32h8v7h9v-7h8v7h9v-7h8v32z', '#fff', 'opacity=".22"') + line('M204 144v-32h8v7h9v-7h8v7h9v-7h8v32z', C.sign, 2.5, 'stroke-dasharray="5 5"') + line('M225 123v14M218 130h14', C.sign, 4),
  ].join(''),

  /* A noodle stall and the line of night workers. */
  'serve-the-queue': [
    sky('#2b1e4a'),
    ground(140, '#1a1233'),
    box(16, 30, 6, 80, C.wood, 2) + box(116, 30, 6, 80, C.wood, 2),
    awning(10, 14, 120, C.red),
    shape('M34 106V92a22 18 0 0 1 44 0v14z', C.cyan, OUTLINE) + dot(56, 66, 15, C.cream, OUTLINE) + eyes(59, 66, 9, 3.2) + line('M54 74q5 4 10 0', C.night, 2) + shape('M42 56q-6-14 8-14 6-9 14 0 14 0 8 14z', C.white, OUTLINE),
    box(10, 104, 122, 40, C.wood, 4, OUTLINE) + line('M14 118h114', '#7c4a26', 3),
    shape('M80 90h48q-4 22-24 22t-24-22z', C.red, OUTLINE) + line('M85 90q5-10 10 0t10 0 10 0 10 0', '#ffd873', 4) + oval(113, 86, 8, 5, C.white) + dot(113, 86, 2.5, C.amber) + line('M92 76q-5-7 0-13t0-12M108 74q-5-7 0-13', C.white, 2.5, 'opacity=".7"'),
    arrow(145, 100, 10),
    order(180, dot(180, 30, 6, C.white) + dot(180, 30, 3, C.amber), 8, C.red) + guest(180, C.amber, true),
    order(232, line('M224 28q4-8 8 0t8 0', '#2aa35a', 3.5), 20, C.amber) + guest(232, C.magenta, false),
    order(284, line('M278 29q6-10 13-1', '#ff8a6b', 5), 36, '#14925a') + guest(284, C.lime, false),
  ].join(''),

  /* A tap on the lemonade, and the stand it turns into. */
  'tap-and-upgrade': [
    sky('#c4553f'),
    dot(168, 130, 56, C.amber, 'opacity=".55"'),
    ground(136, '#5c2a44'),
    ink(shape('M30 78h56l-9 62H39z', '#dff6ff'), shape('M35 92h46l-6.5 44h-33z', '#ffd83d'), dot(32, 80, 13, '#ffe45c')) + line('M70 108l14-44', C.magenta, 5) + line('M32 70v20M22 80h20', C.white, 2),
    burst(56, 80, 24, C.white),
    /* A hand with one finger down, the others curled. */
    box(30, -6, 30, 22, C.sea, 3) + ink(shape('M28 16h36q8 8 8 20 0 10-9 10-1 8-10 6-4 6-11 2v18a7 7 0 0 1-14 0V48Q18 42 18 32q0-12 10-16z', C.cream)) + line('M42 40v14M53 40v12M63 38v8', C.night, 2),
    coin(92, 52, 9) + coin(108, 36, 8) + coin(100, 76, 7),
    ink(box(126, 68, 5, 46, C.wood, 1), box(177, 68, 5, 46, C.wood, 1)) + person(154, 102, C.cyan, 1.25) + eyes(155, 87, 7, 2.6) + awning(119, 52, 70, '#14925a') + ink(box(122, 108, 64, 32, C.wood, 3), dot(154, 124, 9, '#ffe45c')),
    ink(box(222, 62, 80, 78, C.cream, 3)) + many([232, 256, 280], (x) => box(x, 72, 12, 14, C.sea, 2)) + awning(216, 92, 90, '#14925a') + box(234, 116, 20, 24, C.wood, 2) + box(266, 116, 26, 16, C.sea, 2),
    ink(shape('M244 62l-4-36h44l-4 36z', '#dff6ff'), shape('M244 38h36l-3 22h-30z', '#ffd83d'), dot(242, 28, 9, '#ffe45c')) + line('M268 40l10-28', C.magenta, 4),
    way('M140 40Q170 16 214 30', C.white, 4),
    arrow(216, 31, 8, 16, C.white),
  ].join(''),

  /* A small fish between its dinner and a hungry pike. */
  'eat-and-grow': [
    sky('#0f5c63'),
    many([[36, 14, 26], [268, 14, 30], [196, 10, 18]] as const, ([x, y, r]) => shape(`M${x} ${y}l${r} -3a${r} ${r * 0.4} 0 1 1-${r * 0.5}-5z`, '#4fae4a')),
    line('M292 160q-6-30 2-48M306 160q4-24-2-36M272 160q2-18-6-28', '#2f9a55', 6),
    /* The hungry one, behind. */
    at(86, 92, shape('M-26 0L-46-18Q-38 0-46 18Z', '#8b3fa8', OUTLINE) + shape('M-12-18Q0-34 12-18Z', '#8b3fa8', OUTLINE) + oval(0, 0, 33, 21, '#b257d1', OUTLINE) + shape('M34-4L4 4 30 16Q35 6 34-4Z', C.night) + shape('M28-2l-3 8-5-6zM18 1l-3 7-5-5zM25 14l-4-7-4 4z', C.white) + dot(10, -9, 6, C.white) + dot(12, -9, 3, C.night) + line('M2-20l17 6', C.night, 3), 'scale(1.55)'),
    oval(192, 76, 48, 32, 'none', `stroke="${C.sign}" stroke-width="2.5" stroke-dasharray="4 7" stroke-linecap="round"`),
    at(192, 76, shape('M-22 0L-40-15Q-33 0-40 15Z', C.amber, OUTLINE) + shape('M-8-14Q0-27 10-14Z', C.amber, OUTLINE) + oval(0, 0, 27, 17, C.amber, OUTLINE) + shape('M28-5L8 2 25 10Q29 4 28-5Z', C.night) + dot(9, -6, 6, C.white) + dot(11, -6, 3, C.night) + line('M-8-4q6 6 0 12', '#c9700a', 3)),
    ink(many([[256, 68], [284, 94], [260, 118]] as const, ([x, y]) => shape(`M${x - 7} ${y}l-11-8v16z`, C.mint) + oval(x, y, 11, 7.5, C.mint))) + many([[256, 68], [284, 94], [260, 118]] as const, ([x, y]) => dot(x + 5, y - 2, 2, C.night)),
    way('M224 76Q232 68 238 68', C.white, 4),
    line('M128 56h16M134 126h22M162 118h14', C.white, 3, 'opacity=".5"'),
  ].join(''),

  /* The next house over the tiny island. */
  'place-the-town': [
    sky(C.sea),
    line('M18 36q8-5 16 0t16 0M262 34q8-5 16 0t16 0M24 140q8-5 16 0t16 0', '#8fd3ff', 2.5, 'opacity=".6"'),
    shape('M48 90l128 56 96-42v9l-96 42-128-56z', C.earth),
    many([[144, 62], [112, 76], [80, 90], [176, 76], [112, 104], [208, 90], [144, 118], [240, 104], [176, 104], [208, 118], [176, 132]] as const, ([x, y]) => tile(x, y, '#6cbf55')),
    tile(144, 90, C.sign),
    /* Houses, parks, a smoky works and a mill. */
    house(112, 74, C.red),
    tree(178, 76),
    tree(80, 90),
    ink(box(100, 100, 26, 18, '#8d94ad', 2), box(102, 86, 8, 16, '#8d94ad', 1)) + dot(105, 78, 5, '#c9cede') + dot(97, 70, 7, '#c9cede'),
    house(176, 130, C.amber),
    ink(shape('M231 106l4-30h12l4 30z', C.cream)) + line('M226 62l30 30M256 62l-30 30', C.white, 5) + dot(241, 77, 4, C.red),
    house(144, 46, C.magenta),
    way('M144 58V82', C.white, 4),
    arrow(144, 82, 7, 90, C.white),
    verdict(204, 44, true),
    verdict(80, 122, false),
  ].join(''),

  /* Sow, water, pick: three beds on a roof. */
  'plant-and-harvest': [
    sky('#8fd0ee'),
    shape('M0 118V72h34v18h22V56h40v62h30V80h36v38h44V64h30v26h22V46h34v30h28v42z', '#6b8fc0'),
    ground(126, '#8a4a3c'),
    line('M0 127h320', '#c2735c', 5),
    many([10, 116, 222], (x) => box(x, 114, 88, 32, C.wood, 4, OUTLINE) + box(x + 4, 112, 80, 9, '#4a2b1c', 4) + line(`M${x + 6} 133h76`, '#7c4a26', 3)),
    /* Seeds from a packet. */
    at(40, 50, box(-15, -19, 30, 38, C.cream, 4, OUTLINE) + dot(0, -3, 8, C.red) + line('M0-11q2-5 7-5', '#14925a', 3), 'rotate(120)'),
    many([[56, 66], [62, 80], [52, 90], [66, 98], [48, 108], [62, 110], [36, 110]] as const, ([x, y]) => oval(x, y, 3, 4, '#6a3d1f')),
    /* Sprouts under the can. */
    line('M140 112V98M164 112V98M188 112V98', '#1f8a4c', 4),
    shape([140, 164, 188].map((x) => `M${x} 99q-4-9-14-6 4 9 14 6q4-9 14-6-4 9-14 6z`).join(''), '#35b866'),
    line('M136 46q-6-22 24-18', '#1f9fc4', 6) + box(130, 44, 36, 30, C.cyan, 6, OUTLINE) + shape('M164 62l22-14 5 8-25 16z', C.cyan, OUTLINE),
    line('M190 66l-3 9M198 60l3 10M196 76l-2 9', C.white, 4),
    /* Ripe tomatoes. */
    line('M266 112V46M266 92q-18-2-24-16M266 74q18-2 24-16', '#1f8a4c', 5),
    ink(many([[256, 104], [240, 76], [278, 96], [292, 58], [258, 50]] as const, ([x, y]) => dot(x, y, 11, C.red))),
    shape('M250 94l6 3 6-3-3 6h-6zM234 66l6 3 6-3-3 6h-6zM272 86l6 3 6-3-3 6h-6zM286 48l6 3 6-3-3 6h-6zM252 40l6 3 6-3-3 6h-6z', '#1f8a4c'),
    line('M252 102h.1M236 74h.1M274 94h.1M288 56h.1M254 48h.1', C.white, 5, 'opacity=".7"'),
    arrow(107, 98, 7, 0, C.night),
    arrow(213, 98, 7, 0, C.night),
  ].join(''),
});
