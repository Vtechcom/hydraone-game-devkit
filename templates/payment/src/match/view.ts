// Builds the Versus tab from its state. No requests happen here.
import { gameText } from '../game/index.ts';
import { raceColors } from '../game/skins.ts';
import { CARS } from '../game/versus.ts';
import { button, h } from '../platform/ui/dom.ts';
import { text } from '../text.ts';
import type { Catalog } from '../platform/types.ts';
import type { VersusActions, VersusState } from './controller.ts';
import { MAX_NAME_LENGTH, type Result, type Room } from './protocol.ts';
import { mayStart, resultNote, roomNote, tagline } from './view-extras.ts';

export interface VersusViewContext {
  turns: number;
  /** False where no pack is sold: there is nothing to get more runs with. */
  sales: boolean;
  catalog: Catalog;
  getTurns(): void;
}

export function versusTab(state: VersusState, actions: VersusActions, context: VersusViewContext): HTMLElement[] {
  const notice = state.notice && h('p', { className: 'banner warn', role: 'status' }, state.notice);
  const content = (): HTMLElement[] => {
    if (state.phase.name === 'result') return [resultCard(state.phase.result, actions)];
    if (state.link === 'replaced') {
      return [
        h(
          'section',
          { className: 'hero' },
          h('p', {}, text.versus.replaced),
          button(text.versus.useHere, () => actions.useHere()),
        ),
      ];
    }
    if (state.link === 'connecting') return [h('p', { className: 'loading', role: 'status' }, text.versus.connecting)];
    if (state.phase.name === 'room') {
      return [roomCard(state.phase.room, state.phase.startsAt, actions, context.catalog)];
    }
    return [lobbyCard(state, actions, context)];
  };
  return [...(notice ? [notice] : []), ...content()];
}

function lobbyCard(state: VersusState, actions: VersusActions, context: VersusViewContext): HTMLElement {
  const section = h(
    'section',
    { className: 'hero' },
    h('p', { className: 'tagline' }, tagline(context.catalog)),
    h('p', { className: 'muted' }, gameText.versusHowToPlay),
    h('p', { className: 'muted' }, text.versus.noUpgrades),
    state.rating !== null && h('p', {}, text.versus.rating(state.rating)),
    state.name !== null && nameField(state, actions),
  );
  if (context.turns < 1) {
    section.append(h('h2', {}, text.race.noTurns));
    if (context.sales) {
      section.append(
        h('p', {}, text.race.noTurnsBody),
        button(text.race.getTurns, () => context.getTurns(), 'primary big'),
      );
    } else section.append(h('p', {}, text.race.freeTomorrow));
    return section;
  }
  const code = h('input', {
    className: 'code',
    value: state.code,
    maxLength: 5,
    autocomplete: 'off',
    spellcheck: false,
    ariaLabel: text.versus.code,
    placeholder: text.versus.code,
    oninput: () => actions.typeCode(code.value),
    onkeydown: (event: KeyboardEvent) => {
      if (event.key === 'Enter') actions.join();
    },
  });
  section.append(
    button(text.versus.quick, () => actions.quick(), 'primary big'),
    button(text.versus.create, () => actions.create(), 'secondary'),
    h('div', { className: 'join' }, code, button(text.versus.join, () => actions.join(), 'secondary')),
    h('p', { className: 'muted' }, text.versus.cost),
  );
  return section;
}

function nameField(state: VersusState, actions: VersusActions): HTMLElement {
  const input = h('input', {
    id: 'driver-name',
    className: 'name',
    value: state.nameDraft,
    maxLength: MAX_NAME_LENGTH,
    autocomplete: 'off',
    spellcheck: false,
    placeholder: state.name ?? '',
    oninput: () => actions.typeName(input.value),
    onkeydown: (event: KeyboardEvent) => {
      if (event.key === 'Enter') actions.saveName();
    },
  });
  return h(
    'div',
    { className: 'join' },
    h('label', { htmlFor: 'driver-name' }, text.versus.nameLabel),
    input,
    button(text.versus.saveName, () => actions.saveName(), 'secondary'),
  );
}

function swatch(color: string): HTMLElement {
  const element = h('span', { className: 'swatch', ariaHidden: 'true' });
  element.style.setProperty('--swatch', color);
  return element;
}

const driverName = (name: string, slot: number, you: number) =>
  slot === you ? `${name} (${text.versus.you})` : name;

function roomCard(room: Room, startsAt: number | null, actions: VersusActions, catalog: Catalog): HTMLElement {
  const seats = Array.from({ length: CARS }, (_, slot) => room.drivers.find((driver) => driver.slot === slot));
  // The paint each driver will have in the race; a free seat goes to a bot.
  const colors = raceColors(seats.map((driver) => (driver ? driver.skin : undefined)));
  const places = seats.map((driver, slot) => {
    if (!driver) return h('li', { className: 'muted' }, text.versus.open);
    return h(
      'li',
      {},
      swatch(colors[slot]!),
      h('span', {}, driverName(driver.name, slot, room.you)),
      driver.host && room.code !== null && h('span', { className: 'tag' }, ` ${text.versus.host}`),
    );
  });
  const host = room.drivers.find((driver) => driver.host)?.slot === room.you;
  return h(
    'section',
    { className: 'card room' },
    h('h2', {}, room.code === null ? text.versus.quickRoom : text.versus.room(room.code)),
    room.code !== null && !room.starting && h('p', { className: 'muted' }, text.versus.share),
    h('ul', { className: 'drivers' }, ...places),
    roomNote(room, catalog),
    startsAt !== null
      ? h('p', { className: 'countdown', role: 'status', data: { starts: String(startsAt) } })
      : !host && h('p', { role: 'status' }, text.versus.waitingHost),
    room.code !== null &&
      host &&
      !room.starting &&
      mayStart(room, catalog) &&
      button(text.versus.start, () => actions.startRace(), 'primary big'),
    button(text.versus.leave, () => actions.leave(), 'secondary'),
  );
}

function resultCard(result: Result, actions: VersusActions): HTMLElement {
  const row = (label: string, value: string) =>
    h('div', { className: 'row' }, h('span', {}, label), h('strong', {}, value));
  const signed = (value: number) => (value > 0 ? `+${value}` : String(value));
  // Bots are numbered in slot order, as in the race.
  const bots = result.standings.filter((standing) => standing.bot).map((standing) => standing.slot);
  bots.sort((a, b) => a - b);
  const name = (slot: number) => result.names[slot] ?? text.versus.botName(bots.indexOf(slot) + 1);
  const own = result.standings.find((standing) => standing.slot === result.you)?.place;
  return h(
    'section',
    { className: 'card room' },
    h('h2', {}, text.versus.result),
    own != null &&
      h(
        'p',
        { className: own === 1 ? 'finish-place first' : 'finish-place' },
        h('strong', {}, gameText.ordinal(own)),
        ` ${gameText.ofCars(result.standings.length)}`,
      ),
    h(
      'ol',
      { className: 'standings' },
      ...result.standings.map((standing) =>
        h(
          'li',
          { className: standing.slot === result.you ? 'you' : '' },
          h('strong', {}, standing.place === null ? text.versus.left : text.versus.place(standing.place)),
          h('span', {}, driverName(name(standing.slot), standing.slot, result.you)),
          h('span', { className: 'muted' }, standing.bot ? '' : text.versus.trackCoins(standing.coins)),
        ),
      ),
    ),
    resultNote(result),
    row(text.versus.coinsAdded, signed(result.coinsAwarded)),
    row(text.versus.coinsNow, String(result.coins)),
    row(text.versus.ratingNow, `${result.rating} (${signed(result.ratingChange)})`),
    button(text.versus.again, () => actions.done()),
  );
}
