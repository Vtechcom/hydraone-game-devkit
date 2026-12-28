// The messages of the versus WebSocket, shared by the browser and the server. A browser only says
// what its driver wants to do: every position, item, coin and place is decided by the server.
import type { Direction } from '../game/sim.ts';
import type { Standing } from '../game/versus.ts';

export const SOCKET_PATH = '/api/match/socket';

/** Close codes of the server. */
export const CLOSE_REPLACED = 4001;
export const CLOSE_UNAUTHORIZED = 4002;
/** Closed because nobody was using it. The browser opens another when the player does something. */
export const CLOSE_IDLE = 4003;

/** The server simulates this many ticks behind its clock, so that inputs have time to arrive. */
export const LATE_TICKS = 30;
/** An input cannot be further ahead of the server's clock than this. */
export const AHEAD_TICKS = 30;

/** Longest name a player may choose, in characters. */
export const MAX_NAME_LENGTH = 12;

export type Command =
  /** Always first. `matchId` asks how a race ended that the browser lost sight of. */
  | { type: 'hello'; token: string; matchId?: string }
  | { type: 'create' }
  | { type: 'join'; code: string }
  | { type: 'quick' }
  /** Chooses the name other drivers see. Answered with `named` or an error. */
  | { type: 'name'; name: string }
  /** The host of a code room starts the race. */
  | { type: 'start' }
  /** Asks how far the running race is, to set the clock of the page by the server's. */
  | { type: 'time'; id: number }
  /** A lane change, or dropping the held oil, on the step that produces `tick`. */
  | { type: 'input'; seq: number; tick: number; direction: Direction; use: boolean }
  /**
   * Leaves the room. Giving up a running race takes its `matchId`: a `leave` that was meant for the
   * room and arrives after the start costs nothing, and is answered with the race.
   */
  | { type: 'leave'; matchId?: string };

/** The answer to a `ping`. Not a command: only the sockets of the server read it. */
export interface Pong {
  type: 'pong';
  id: string;
}

export interface Driver {
  slot: number;
  name: string;
  skin: string | null;
  host: boolean;
}

export interface Room {
  /** Null for a quick match. */
  code: string | null;
  drivers: Driver[];
  /** The receiver's slot. */
  you: number;
  /** True during the countdown, when nobody can join any more. */
  starting: boolean;
  /** Time until the race starts, or null while a code room waits for its host. */
  startsInMs: number | null;
}

export interface Car {
  slot: number;
  /** Null for a bot. */
  name: string | null;
  skin: string | null;
  bot: boolean;
}

export interface Race {
  matchId: string;
  seed: number;
  /** Ticks since the start: 0 when the race begins, more after a reconnect. */
  tick: number;
  you: number;
  cars: Car[];
  /** Every accepted input so far as `[slot, tick, direction, use]`. */
  inputs: [number, number, Direction, boolean][];
  /** The drivers who gave up, as `[slot, tick]`. */
  left: [number, number][];
}

export interface Result {
  matchId: string;
  you: number;
  standings: Standing[];
  /** Name of the driver of each slot, null for a bot. */
  names: (string | null)[];
  coinsAwarded: number;
  coins: number;
  rating: number;
  ratingChange: number;
  /** The receiver's prize in ADA, where the game pays one. `paid` once it is in their balance. */
  prize?: { lovelace: string; paid: boolean };
}

export type ServerEvent =
  | { type: 'welcome'; rating: number; name: string }
  | { type: 'named'; name: string }
  | ({ type: 'room' } & Room)
  /** Ticks since the start of the race, parts of one included, when the server read the `time`. */
  | { type: 'time'; id: number; tick: number }
  /** The receiver is no longer in a room or a race. */
  | { type: 'left' }
  | ({ type: 'race' } & Race)
  /** The tick the server applies an input on, or null when it ignores it. */
  | { type: 'ack'; seq: number; tick: number | null }
  /** The receiver's prize of this race has reached their balance. */
  | { type: 'paid'; matchId: string }
  /** An input of another driver. */
  | { type: 'input'; slot: number; tick: number; direction: Direction; use: boolean }
  | { type: 'gone'; slot: number; tick: number }
  | ({ type: 'result' } & Result)
  /**
   * The server could not finish the race. The turn is given back: already when `refunded`,
   * otherwise as soon as the database takes it, which a second event reports.
   */
  | { type: 'aborted'; matchId: string; refunded: boolean }
  | { type: 'error'; code: string; message: string }
  /** Sent where the server cannot ping with the WebSocket protocol; answered with a `pong`. */
  | { type: 'ping'; id: string };
