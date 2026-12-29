/** The picture of every mechanic, by its id. The build fails when one is missing or left over. */
import { MECHANICS } from '../../content/mechanics.ts';
import { H, W } from './kit.ts';
import { aiming } from './aiming.ts';
import { building } from './building.ts';
import { cards } from './cards.ts';
import { duels } from './duels.ts';
import { movement } from './movement.ts';
import { owning } from './owning.ts';
import { pots } from './pots.ts';
import { proof } from './proof.ts';
import { puzzles } from './puzzles.ts';
import { racing } from './racing.ts';
import { risk } from './risk.ts';
import { timing } from './timing.ts';

const SCENES: Record<string, string> = { ...movement, ...timing, ...aiming, ...puzzles, ...cards, ...building, ...racing, ...risk, ...owning, ...duels, ...pots, ...proof };

const ids = new Set(MECHANICS.map((m) => m.id));
const odd = [...[...ids].filter((id) => !SCENES[id]), ...Object.keys(SCENES).filter((id) => !ids.has(id))];
if (odd.length > 0) throw new Error(`Game Atlas: no picture, or a picture too many: ${odd.join(', ')}.`);

export const mechArt = (id: string): string =>
  `<svg class="mech-art" viewBox="0 0 ${W} ${H}" aria-hidden="true">${SCENES[id]!}</svg>`;
