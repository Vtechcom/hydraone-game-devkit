// Versus play as the rest of the app sees it: the state of the Versus tab and what its buttons do.
import { text } from '../text.ts';
import { openLink, type Link } from './link.ts';
import { showRace, type RaceScreen } from './play.ts';
import type { Command, Race, Result, Room, ServerEvent } from './protocol.ts';

export type Phase =
  | { name: 'idle' }
  | { name: 'room'; room: Room; startsAt: number | null }
  | { name: 'race' }
  | { name: 'result'; result: Result };

export interface VersusState {
  /** `idle`: the server closed a connection nobody was using, and the next command opens one. */
  link: 'connecting' | 'online' | 'replaced' | 'idle';
  rating: number | null;
  /** The name other drivers see. */
  name: string | null;
  phase: Phase;
  notice: string | null;
  /** What is typed into the room code and name fields. */
  code: string;
  nameDraft: string;
}

export interface VersusActions {
  quick(): void;
  create(): void;
  join(): void;
  typeCode(code: string): void;
  typeName(name: string): void;
  saveName(): void;
  startRace(): void;
  leave(): void;
  done(): void;
  useHere(): void;
}

export interface Versus {
  readonly state: VersusState;
  readonly actions: VersusActions;
  connect(): void;
  disconnect(): void;
}

export interface VersusHost {
  stage: HTMLElement;
  token(): string | null;
  changed(): void;
  raceStarted(): void;
  raceEnded(): void;
  /** Money of a race reached the player's balance, where a game pays any. */
  paid?(): void;
  signedOut(): void;
}

/** How late the start of a race may be before the connection counts as dead. */
const START_GRACE_MS = 5000;

export function createVersusController(host: VersusHost): Versus {
  const fresh = (): VersusState => ({
    link: 'connecting',
    rating: null,
    name: null,
    phase: { name: 'idle' },
    notice: null,
    code: '',
    nameDraft: '',
  });
  const state = fresh();
  let link: Link | null = null;
  let screen: RaceScreen | null = null;
  /** The race this page is in, until the server says how it ended. */
  let race: Race | null = null;
  /** Reconnects if the start of a counted down race never arrives. */
  let startWatch: number | undefined;
  /** What the player asked for while there was no connection, to send once there is one. */
  let held: Command | null = null;

  function endRace(phase: Phase): void {
    const running = screen !== null;
    screen?.destroy();
    screen = null;
    race = null;
    state.phase = phase;
    if (running) host.raceEnded();
  }

  function onEvent(event: ServerEvent): void {
    if (event.type === 'room' || event.type === 'left' || event.type === 'race') window.clearTimeout(startWatch);
    switch (event.type) {
      case 'welcome':
        state.link = 'online';
        state.rating = event.rating;
        state.name = event.name;
        if (held) link?.send(held);
        held = null;
        break;
      case 'named':
        state.name = event.name;
        state.nameDraft = '';
        break;
      case 'room': {
        const startsAt = event.startsInMs === null ? null : Date.now() + event.startsInMs;
        state.phase = { name: 'room', room: event, startsAt };
        state.notice = null;
        if (event.startsInMs !== null) {
          startWatch = window.setTimeout(() => link?.reset(), event.startsInMs + START_GRACE_MS);
        }
        break;
      }
      case 'left':
        // A result on screen stays there until the player closes it.
        if (state.phase.name !== 'result') endRace({ name: 'idle' });
        break;
      case 'race':
        screen?.destroy();
        race = event;
        state.phase = { name: 'race' };
        state.notice = null;
        host.raceStarted();
        screen = showRace(
          host.stage,
          event,
          (command) => link?.send(command),
          () => link?.send({ type: 'leave', matchId: event.matchId }),
          () => link?.reset(),
        );
        break;
      case 'time':
        return screen?.time(event.id, event.tick);
      case 'ack':
        return screen?.ack(event.seq, event.tick);
      case 'input':
        return screen?.input(event.slot, event.tick, { direction: event.direction, use: event.use });
      case 'gone':
        return screen?.input(event.slot, event.tick, { direction: 0, leave: true });
      case 'result':
        state.rating = event.rating;
        endRace({ name: 'result', result: event });
        break;
      case 'paid': {
        const shown = state.phase.name === 'result' ? state.phase.result : null;
        if (shown?.matchId === event.matchId && shown.prize) {
          state.phase = { name: 'result', result: { ...shown, prize: { ...shown.prize, paid: true } } };
        }
        host.paid?.();
        break;
      }
      case 'aborted':
        state.notice = event.refunded ? text.versus.aborted : text.versus.abortedPending;
        // The report of a late refund must not close whatever the player is doing by then.
        if (race?.matchId === event.matchId) endRace({ name: 'idle' });
        break;
      case 'error':
        state.notice = event.message;
        break;
    }
    host.changed();
  }

  function connect(): void {
    held = null;
    link?.close();
    state.link = 'connecting';
    link = openLink({
      token: () => host.token(),
      matchId: () => race?.matchId ?? null,
      onEvent,
      onClosed(reason) {
        if (reason === 'signedOut') return host.signedOut();
        state.link = reason === 'down' ? 'connecting' : reason;
        // A command from before a failed attempt would arrive long after it was meant.
        if (reason === 'down') held = null;
        // Outside a room an idle connection is closed without anything to show for it: drawing the
        // screen again would only take the focus from a field.
        if (reason === 'idle' && state.phase.name !== 'room') return;
        screen?.setOnline(false);
        // The other tab has the race now. A room does not survive a lost connection.
        if (reason === 'replaced') endRace({ name: 'idle' });
        else if (state.phase.name === 'room') {
          if (reason === 'idle') state.notice = text.versus.roomClosed;
          state.phase = { name: 'idle' };
        }
        host.changed();
      },
    });
  }

  const send = (command: Command) => {
    state.notice = null;
    if (state.link !== 'idle') return link?.send(command);
    connect();
    held = command;
    host.changed();
  };

  return {
    state,
    connect,
    disconnect() {
      window.clearTimeout(startWatch);
      link?.close();
      link = null;
      held = null;
      screen?.destroy();
      screen = null;
      race = null;
      Object.assign(state, fresh());
    },
    actions: {
      quick: () => send({ type: 'quick' }),
      create: () => send({ type: 'create' }),
      join() {
        if (state.code.trim()) send({ type: 'join', code: state.code.trim() });
      },
      typeCode(code) {
        state.code = code;
      },
      typeName(name) {
        state.nameDraft = name;
      },
      saveName() {
        if (state.nameDraft.trim()) send({ type: 'name', name: state.nameDraft });
      },
      startRace: () => send({ type: 'start' }),
      leave: () => send({ type: 'leave' }),
      done() {
        state.phase = { name: 'idle' };
        host.changed();
      },
      useHere() {
        connect();
        host.changed();
      },
    },
  };
}
