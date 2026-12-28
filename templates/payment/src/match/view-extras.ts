// What a game adds to the screens of versus play. This template adds nothing to them; a game that
// pays prizes in ADA replaces this file.
import type { Catalog } from '../platform/types.ts';
import { text } from '../text.ts';
import type { Result, Room } from './protocol.ts';

/** What a race is for, at the top of the lobby. */
export const tagline = (catalog: Catalog): string => text.versus.intro(catalog.pvpWinnerCoins);

/** What a room says about the race to come, beside its drivers. */
export const roomNote: (room: Room, catalog: Catalog) => HTMLElement | null = () => null;

/** Whether the host of a room can start it yet. */
export const mayStart: (room: Room, catalog: Catalog) => boolean = () => true;

/** What the result says about anything won beside coins. */
export const resultNote: (result: Result) => HTMLElement | null = () => null;
