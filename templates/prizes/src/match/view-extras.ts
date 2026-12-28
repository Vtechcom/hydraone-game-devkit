// Versus play of a game that pays the winner in test ADA: what the lobby, a room and the result say
// about the prize. With nothing on sale there is no prize, and the texts of the first template stay.
import { formatAda } from '../platform/amounts.ts';
import type { Catalog } from '../platform/types.ts';
import { h } from '../platform/ui/dom.ts';
import { text } from '../text.ts';
import { MIN_DRIVERS } from './prize.ts';
import type { Result, Room } from './protocol.ts';

const testAda = (lovelace: string | bigint) => `${formatAda(lovelace)} test ADA`;

const words = {
  intro: (perDriver: string) =>
    `Race 2 to 4 drivers on one track. Bots fill the empty places. The winner gets ${perDriver} for each driver in the race, and a race takes at least ${MIN_DRIVERS} drivers.`,
  needDrivers: (prize: string) => `A race takes ${MIN_DRIVERS} drivers. With ${MIN_DRIVERS}, the winner gets ${prize}.`,
  prize: (drivers: number, prize: string) =>
    `${drivers} drivers: the winner gets ${prize}. A race takes at least ${MIN_DRIVERS}.`,
  onItsWay: 'On its way',
  paid: 'In your balance',
};

/** What a race is for, at the top of the lobby. */
export const tagline = (catalog: Catalog): string =>
  catalog.prizes
    ? words.intro(testAda(catalog.prizes.perDriverLovelace))
    : text.versus.intro(catalog.pvpWinnerCoins);

/** The prize for the drivers who are in the room now. */
export function roomNote(room: Room, catalog: Catalog): HTMLElement | null {
  if (!catalog.prizes) return null;
  const perDriver = BigInt(catalog.prizes.perDriverLovelace);
  const prizeFor = (drivers: number) => testAda(perDriver * BigInt(drivers));
  const drivers = room.drivers.length;
  return h(
    'p',
    { role: 'status' },
    drivers < MIN_DRIVERS ? words.needDrivers(prizeFor(MIN_DRIVERS)) : words.prize(drivers, prizeFor(drivers)),
  );
}

/** Whether the host of a room can start it yet. */
export const mayStart = (room: Room, catalog: Catalog): boolean =>
  !catalog.prizes || room.drivers.length >= MIN_DRIVERS;

/** The driver's own prize, and whether it has reached their balance. */
export function resultNote(result: Result): HTMLElement | null {
  if (!result.prize) return null;
  return h(
    'p',
    { className: 'finish-place first', role: 'status' },
    h('strong', {}, `+${testAda(result.prize.lovelace)}`),
    ` ${result.prize.paid ? words.paid : words.onItsWay}`,
  );
}
