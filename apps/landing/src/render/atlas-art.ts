/** One drawing for each group of the Gameplay Atlas, in the colours of the site's own drawings. */
import type { GroupId } from '../content/mechanics.ts';
import { PLAYER, RIVALS } from './art.ts';

const [amber, magenta, lime] = RIVALS;
const sign = '#ffd21f';
const white = '#fff';
const rail = '#7d87ad';

const lines = (d: string, color: string, width = 4, more = ''): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const block = (x: number, y: number, width: number, height: number, fill: string, radius = 4): string =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}"/>`;
const dot = (x: number, y: number, r: number, fill: string): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

const DRAWINGS: Record<GroupId, string> = {
  /* A dot weaving between barriers. */
  movement: [
    block(38, 14, 40, 12, white),
    block(82, 40, 40, 12, white),
    block(38, 66, 40, 12, white),
    lines('M118 82C96 82 96 62 102 62M102 62C106 62 66 56 62 46S90 30 96 20', PLAYER, 3, 'stroke-dasharray="2 8"'),
    dot(100, 18, 9, PLAYER),
  ].join(''),
  /* Notes falling to the line. */
  timing: [
    lines('M50 8v74M80 8v74M110 8v74', rail, 2),
    lines('M34 66h92', sign, 5),
    block(38, 18, 24, 11, magenta),
    block(68, 38, 24, 11, lime),
    block(98, 60, 24, 11, PLAYER),
  ].join(''),
  /* A target and the arc of a shot. */
  aiming: [
    dot(122, 36, 26, white),
    dot(122, 36, 18, magenta),
    dot(122, 36, 9, white),
    lines('M20 76Q64 2 112 34', sign, 3, 'stroke-dasharray="3 8"'),
    dot(20, 76, 8, sign),
  ].join(''),
  /* A board with one row lined up. */
  puzzles: [0, 1, 2]
    .flatMap((row) =>
      [0, 1, 2, 3].map((col) => {
        const colors = [
          [PLAYER, magenta, lime, amber],
          [sign, sign, sign, sign],
          [magenta, lime, amber, PLAYER],
        ] as const;
        return block(38 + col * 22, 13 + row * 22, 18, 18, colors[row]![col]!);
      }),
    )
    .join(''),
  /* Three cards in a fan. */
  cards: [
    ['rotate(-18 80 110)', PLAYER],
    ['rotate(0 80 110)', white],
    ['rotate(18 80 110)', sign],
  ]
    .map(([turn, fill]) => `<g transform="${turn}"><rect x="61" y="16" width="38" height="56" rx="6" fill="${fill}" stroke="#0a0f24" stroke-width="3"/></g>`)
    .join('') + '<path d="M80 30l8 12-8 12-8-12z" fill="#d8232f"/>',
  /* A town that gets taller. */
  building: [
    block(28, 54, 26, 26, PLAYER),
    block(60, 36, 26, 44, lime),
    block(92, 16, 26, 64, amber),
    lines('M35 62h4M43 62h4M67 46h4M76 46h4M99 28h4M108 28h4M99 42h4M108 42h4', '#0a0f24'),
    lines('M18 80h124', rail),
    lines('M132 34v-20M124 22l8-8 8 8', sign),
  ].join(''),
  /* Two cars on a road, one ahead. */
  racing: [
    block(10, 14, 140, 62, '#2a3154', 8),
    lines('M16 45h128', white, 2, 'stroke-dasharray="10 9"'),
    block(84, 21, 38, 17, magenta, 7),
    block(40, 52, 38, 17, PLAYER, 7),
    lines('M16 56h16M20 64h12', PLAYER, 3),
    lines('M70 26h8M64 34h10', magenta, 3),
  ].join(''),
  /* Coins piling up beside a warning. */
  risk: [
    ...[0, 1, 2, 3].map((n) => `<ellipse cx="54" cy="${74 - n * 13}" rx="24" ry="8" fill="${sign}" stroke="#a86a00" stroke-width="2"/>`),
    '<path d="M114 22l30 54H84z" fill="#d8232f" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>',
    lines('M114 42v14', white, 5),
    dot(114, 66, 3.5, white),
  ].join(''),
  /* Two items changing places. */
  owning: [
    block(22, 28, 36, 36, PLAYER, 8),
    block(102, 28, 36, 36, magenta, 8),
    lines('M66 34h28M86 26l8 8-8 8', sign),
    lines('M94 60H66M74 52l-8 8 8 8', sign),
  ].join(''),
  /* Two cards face down, facing each other. */
  duels: [
    block(30, 18, 36, 54, PLAYER, 6),
    block(94, 18, 36, 54, magenta, 6),
    lines('M41 37a7 7 0 1 1 7 7v5M105 37a7 7 0 1 1 7 7v5', white),
    dot(48, 58, 3, white),
    dot(112, 58, 3, white),
    lines('M76 37l8 8-8 8', sign),
  ].join(''),
  /* Coins falling into one jar. */
  pots: [
    '<path d="M52 40h56l-7 38a6 6 0 0 1-6 5H65a6 6 0 0 1-6-5z" fill="#2a3154" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>',
    dot(70, 68, 8, sign),
    dot(88, 70, 8, sign),
    dot(80, 58, 8, sign),
    dot(46, 20, 8, sign),
    dot(114, 20, 8, sign),
    lines('M54 26l10 10M106 26L96 36M80 10v18', rail, 3, 'stroke-dasharray="2 7"'),
  ].join(''),
  /* A sheet with a seal and a tick. */
  proof: [
    block(40, 12, 62, 68, white, 6),
    lines('M52 28h38M52 40h38M52 52h20', rail),
    dot(108, 60, 20, lime),
    lines('M99 60l7 7 12-13', '#0a0f24', 5),
  ].join(''),
};

export const groupArt = (id: GroupId): string =>
  `<svg class="group-art" viewBox="0 0 160 90" aria-hidden="true"><rect width="160" height="90" rx="10" fill="#1f2745"/>${DRAWINGS[id]}</svg>`;
