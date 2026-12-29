import { arrow, at, box, burst, C, coin, dot, eyes, ground, line, many, moon, OUTLINE, oval, shape, sky, star, way } from './kit.ts';

/* One dark outline round everything inside, instead of one on each shape. */
const ink = (...parts: string[]): string => `<g ${OUTLINE}>${parts.join('')}</g>`;

/* Somebody with a face: head, shoulders and what is on the head. */
const friend = (x: number, y: number, shirt: string, look: number, hat: string): string =>
  at(x, y, ink(shape('M-26 60V34a26 22 0 0 1 52 0v26z', shirt), dot(0, 0, 19, C.cream)) + eyes(look * 5, -1, 11, 3.8, [look * 1.4, 0]) + line(`M${look * 5 - 6} 9q6 5 12 0`, C.night, 2.2) + hat);
const straw = ink(oval(0, -14, 31, 7, C.sign), shape('M-16-15q1-19 16-19t16 19z', C.sign));

/* A moth: the fore wings and hind wings carry their own colour and marks. */
const moth = (x: number, y: number, s: number, fore: string, hind: string, foreMark: string, hindMark: string): string =>
  at(x, y, ink(shape('M3 0C24-2 40 10 34 24C26 36 8 26 3 8ZM-3 0C-24-2-40 10-34 24C-26 36-8 26-3 8Z', hind)) + hindMark + ink(shape('M3-6C16-36 52-34 48-14C46 4 22 6 3 2ZM-3-6C-16-36-52-34-48-14C-46 4-22 6-3 2Z', fore)) + foreMark + ink(shape('M-2-21Q-20-22-21-39Q-5-36-2-21ZM2-21Q20-22 21-39Q5-36 2-21Z', C.sign), oval(0, 3, 7, 18, C.cream), dot(0, -16, 8, C.cream)) + line('M-6 1h12M-6 9h12', C.wood, 2.5) + dot(-3, -17, 2, C.night) + dot(3, -17, 2, C.night), `scale(${s})`);
/* Marks, the same on both sides. */
const spots = many([-1, 1], (k) => dot(32 * k, -17, 7, C.white) + dot(20 * k, -8, 4, C.white) + dot(32 * k, -17, 3, C.night));
const stripes = line('M12 8l18 8M10 17l14 9M-12 8l-18 8M-10 17l-14 9', C.night, 4);
const bars = line('M18-18l8 18M30-24l8 20M-18-18l-8 18M-30-24l-8 20', C.night, 4);
const pips = many([-1, 1], (k) => dot(22 * k, 18, 4.5, C.white) + dot(13 * k, 25, 3, C.white));

const sail = (x: number, color: string): string => line(`M${x - 18} 46h36M${x} 88v6`, C.wood, 4) + ink(shape(`M${x - 15} 48h30q-2 24 4 40-20 8-38 0 6-18 4-40z`, color), box(x - 12, 93, 24, 15, C.cream, 4)) + line(`M${x - 13} 64q13 5 26 0`, C.white, 2.5) + coin(x, 100.5, 5.5);

/* A festival poster: a tent, and fireworks on the one in front. */
const tent = box(-34, -52, 68, 80, '#1b2342', 3) + shape('M-28 28V6L0-14 28 6v22z', C.red) + shape('M-9 28V6L0-14 9 6v22z', C.cream) + shape('M0-14v-9l12 4-12 5z', C.sign);
const poster = (x: number, y: number, turn: number, inner: string): string => `<g transform="translate(${x} ${y}) rotate(${turn})">${ink(box(-41, -59, 82, 118, C.cream, 5))}${inner}</g>`;
/* Those behind show only an edge of the same picture. */
const edge = (side: 1 | -1): string => box(-34, -52, 68, 80, '#1b2342', 3) + shape(`M${side * -28} 28V6l${side * 20}-20v42z`, C.red) + dot(side * -18, -34, 6, side < 0 ? C.cyan : C.magenta);

/* The round ends every stroke of the kit repeats are said once for the whole scene. */
const ROUND = ' stroke-linecap="round" stroke-linejoin="round"';
const compact = <K extends string>(scenes: Record<K, string>): Record<K, string> =>
  Object.fromEntries(Object.entries<string>(scenes).map(([key, svg]) => [key, `<g${ROUND}>${svg.replaceAll(ROUND, '').replaceAll(' stroke-linejoin="round"', '')}</g>`])) as Record<K, string>;

export const owning = compact({
  /* A rare seed for a painted pot, both across the table at once. */
  'trade-with-a-friend': [
    sky('#56803c'),
    ground(140, '#3d5c2a'),
    friend(40, 68, C.cyan, 1, straw),
    friend(280, 68, C.magenta, -1, straw),
    box(78, 108, 164, 12, C.wood, 4, OUTLINE) + box(92, 120, 9, 30, C.wood, 2, OUTLINE) + box(219, 120, 9, 30, C.wood, 2, OUTLINE),
    line('M52 112l38-10M268 112l-38-10', C.cream, 9),
    /* The seed, and the pot. */
    dot(114, 88, 25, C.sign, 'opacity=".4"') + shape('M114 68q22 18 14 32-14 14-28 0-8-14 14-32z', '#b5652f', OUTLINE) + line('M110 80q-8 10-4 18', C.cream, 3) + line('M114 68q0-12 12-12', '#b6ff5c', 4),
    shape('M186 82h40l-7 26h-26z', '#e8663c', OUTLINE) + box(182, 74, 48, 11, '#e8663c', 3, OUTLINE) + line('M190 94l6-5 6 5 6-5 6 5 6-5', C.white, 3) + dot(198, 101, 2.5, C.sign) + dot(214, 101, 2.5, C.sign),
    line('M118 50C134 18 186 18 200 56', C.sign, 6),
    arrow(200, 56, 10, 70),
    line('M186 58C174 38 146 38 136 58', C.white, 6),
    arrow(136, 58, 10, 120, C.white),
  ].join(''),

  /* Two moths, an egg and a child with the wings of both. */
  'breed-creatures': [
    sky('#1d1f52'),
    line('M120 14h.1M202 18h.1M296 110h.1M30 128h.1M76 96h.1M250 140h.1M226 100h.1', C.white, 3, 'opacity=".7"'),
    moth(60, 50, 1, C.magenta, '#ff8fe3', spots, pips),
    moth(260, 50, 1, C.lime, C.cyan, bars, stripes),
    dot(160, 40, 27, C.sign, 'opacity=".3"') + shape('M160 18q18 16 16 32-2 14-16 14t-16-14q-2-16 16-32z', C.cream, OUTLINE) + line('M148 44l7-5 6 6 6-6 6 5', C.amber, 2.5),
    way('M112 46H134', C.white, 4),
    way('M208 46H186', C.white, 4),
    arrow(132, 46, 8, 0, C.white),
    arrow(188, 46, 8, 180, C.white),
    arrow(160, 76, 8, 90),
    /* Fore wings from one parent, hind wings from the other. */
    moth(160, 118, 1.1, C.magenta, C.cyan, spots, stripes),
    star(214, 130, 9) + star(106, 130, 9),
  ].join(''),

  /* Glass, brass and a wick, hammered into a lantern. */
  'craft-from-parts': [
    sky('#46202a'),
    ground(142, '#2a1018'),
    many([30, 80, 130], (y) => dot(32, y, 22, '#6b3a46', OUTLINE)),
    box(22, 17, 20, 26, '#bfeeff', 3, OUTLINE) + line('M27 33l9-11', C.white, 3),
    dot(32, 80, 11, 'none', `stroke="${C.amber}" stroke-width="7"`),
    line('M24 140q4-14 12-10t4-12', C.cream, 5) + shape('M40 120q-7-6 1-14 7 8-1 14z', C.amber),
    way('M58 34Q94 48 108 80', C.white, 3.5),
    way('M58 80Q78 84 96 92', C.white, 3.5),
    way('M58 126Q76 120 92 108', C.white, 3.5),
    /* Anvil and hammer. */
    shape('M86 100h70v10q-18 2-20 14l10 18h-40l10-18q-4-14-30-18z', '#8d94ad', OUTLINE) + line('M106 104h46', '#c9d2e8', 3),
    box(122, 90, 28, 10, C.amber, 3, OUTLINE),
    line('M184 36l-36 36', C.wood, 9) + at(146, 74, box(-19, -11, 38, 22, '#c9d2e8', 4, OUTLINE), 'rotate(45)'),
    burst(132, 80, 24),
    line('M188 70q-6-20-24-24', C.white, 3, 'opacity=".7"'),
    arrow(196, 100, 12),
    dot(264, 80, 46, C.sign, 'opacity=".22"'),
    dot(264, 32, 10, 'none', `stroke="${C.amber}" stroke-width="5"`) + shape('M240 58l10-16h28l10 16z', C.amber, OUTLINE) + box(246, 58, 36, 54, '#ffe9a0', 4, OUTLINE) + line('M255 58v54M273 58v54', C.amber, 3) + shape('M264 100q-13-10 0-30 13 20 0 30z', '#ff6b3d', OUTLINE) + box(238, 112, 52, 14, C.amber, 4, OUTLINE),
    star(300, 48, 8, C.white),
    star(226, 40, 6, C.white),
  ].join(''),

  /* The sailor's boat goes out with somebody else and comes back. */
  'rent-it-out': [
    sky('#f4ac6c'),
    dot(160, 110, 34, C.sign, 'opacity=".8"'),
    ground(110, '#17678c'),
    line('M112 124q8-5 16 0t16 0M184 118q8-5 16 0t16 0M286 140q8-5 16 0t16 0', '#8fd3ff', 2.5),
    box(10, 112, 8, 40, C.earth, 2) + box(68, 112, 8, 40, C.earth, 2) + box(0, 104, 90, 12, C.wood, 2, OUTLINE),
    friend(40, 62, '#24508f', 1, ink(shape('M-22-19q2-11 22-11t22 11l-4 6h-36z', C.white), box(-19, -15, 38, 7, '#1b2342', 2)) + shape('M2-9h22q2 7-10 6z', C.night) + dot(3, -16, 4, C.sign)),
    line('M54 98l20-10', C.cream, 8) + coin(82, 80, 12),
    /* The boat, with the borrower. */
    line('M244 112V24', C.earth, 4) + shape('M248 26l48 68h-48z', C.white, OUTLINE) + shape('M240 34l-28 60h28z', C.red, OUTLINE) + shape('M244 22l18 5-18 6z', C.sign),
    ink(shape('M214 104v-6q12-10 24 0v6z', C.lime), dot(226, 84, 11, C.cream), shape('M215 81q1-12 11-12t11 12z', C.lime)) + dot(222, 85, 1.8, C.night) + dot(230, 85, 1.8, C.night),
    shape('M200 102h104l-18 24h-68z', '#2a3154', OUTLINE) + line('M206 110h90', C.cyan, 4),
    way('M92 46C124 18 168 18 204 46', C.night, 4.5),
    arrow(206, 48, 9, 40, C.night),
    way('M210 140C176 156 132 152 104 130', C.white, 4.5),
    arrow(101, 128, 9, -142, C.white),
    /* The time that is agreed. */
    box(136, 50, 40, 6, C.wood, 3, OUTLINE) + shape('M141 57h30q0 14-12 21 12 7 12 21h-30q0-14 12-21-12-7-12-21z', '#dff6ff', OUTLINE) + shape('M146 62h20q-3 8-10 13-7-5-10-13zM146 98q4-12 10-12t10 12z', C.amber) + box(136, 100, 40, 6, C.wood, 3, OUTLINE),
  ].join(''),

  /* A sail is bought at the stall while its seller sleeps. */
  'player-market': [
    sky('#3d2a6b'),
    moon(292, 30, 13),
    line('M214 120V36M240 120V62M306 120V66M214 44l20 52M306 72l-16 40', '#6d5aa8', 3),
    ground(140, '#1f1540'),
    box(16, 30, 6, 90, C.wood, 2) + box(182, 30, 6, 90, C.wood, 2),
    box(10, 16, 184, 20, C.cream, 4, OUTLINE) + many([0, 1, 2, 3, 4], (i) => box(24 + i * 36, 17, 18, 18, C.red, 0)),
    sail(48, C.lime),
    sail(96, C.cyan),
    /* The seller, asleep on the counter. */
    at(150, 100, shape('M-24 20q0-24 24-24t24 24z', '#2f7fd0', OUTLINE) + dot(0, -8, 16, C.cream, OUTLINE) + line('M-11-9q4 4 8 0M3-9q4 4 8 0M-3 1h6', C.night, 2.2) + shape('M-15-15q6-20 30-8l10 14q-8 2-10-6z', C.magenta, OUTLINE), 'rotate(-8)'),
    dot(170, 72, 3, C.white, 'opacity=".8"') + dot(176, 61, 4.5, C.white, 'opacity=".8"') + dot(172, 47, 6, C.white, 'opacity=".8"'),
    box(10, 114, 184, 34, C.wood, 4, OUTLINE) + line('M16 130h172', '#7c4a26', 3),
    /* The buyer pays and takes a sail. */
    friend(278, 90, '#14925a', -1, shape('M-19-7q-2-23 19-23t19 23l-10-9h-18z', C.earth, OUTLINE)),
    at(228, 66, shape('M-15-20h30q-2 24 4 40-20 8-38 0 6-18 4-40z', C.magenta, OUTLINE) + line('M-13-4q13 5 26 0', C.white, 2.5) + line('M-18-22h36', C.wood, 4), 'rotate(14)'),
    way('M130 56Q170 24 206 44', C.sign, 4.5),
    arrow(208, 46, 8, 40),
    coin(222, 130, 11),
    way('M250 130h-14M208 130h-6', C.white, 4),
    arrow(201, 130, 7, 180, C.white),
  ].join(''),

  /* One poster of a numbered run goes to its owner. */
  'numbered-editions': [
    sky('#14615f'),
    poster(70, 78, -11, edge(1)),
    poster(150, 78, 11, edge(-1)),
    /* This one says which it is: seven of fifty. */
    poster(110, 80, 0, tent + burst(-15, -34, 13, C.magenta) + burst(17, -26, 11, C.cyan) + ink(box(-31, 33, 62, 22, C.sign, 5)) + line('M-23 37h9l-6 14M-7 52l7-16M16 37h-8l-1 6q10-2 9 3 0 6-9 5', C.night, 3) + oval(24, 44, 4.5, 7, 'none', `stroke="${C.night}" stroke-width="3"`)),
    way('M192 40Q222 22 244 48', C.white, 4.5),
    arrow(245, 50, 9, 52, C.white),
    friend(260, 86, C.magenta, -1, ink(shape('M-20-9q-4-24 22-22t18 20q-6-10-20-8t-20 10z', C.earth))),
    at(250, 128, ink(box(-21, -26, 42, 52, C.cream, 4)) + box(-16, -21, 32, 34, '#1b2342', 2) + shape('M-12 13V4L0-5 12 4v9z', C.red) + many([[-7, -12, C.magenta], [7, -10, C.cyan]] as const, ([x, y, c]) => star(x, y, 6, c)) + box(-12, 16, 24, 6, C.sign, 2), 'rotate(-8)'),
    line('M224 132h8M270 126h8', C.cream, 9),
    star(204, 100, 9) + star(296, 40, 7) + star(208, 128, 6, C.white),
  ].join(''),
});
