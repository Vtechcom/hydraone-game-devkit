/**
 * Progressive enhancement of the Gameplay Atlas: filters, search, picking up to
 * three, the message for the agent, and the address of an open card.
 */
import { wireCopyButtons } from './copy.ts';

const MOST = 3;
/** Picks survive a language switch, for this tab only. */
const PICKS_KEY = 'atlas-picks';

const $ = <T extends Element>(selector: string): T => document.querySelector<T>(selector)!;

const cards = [...document.querySelectorAll<HTMLElement>('.mech')];
const byId = new Map(cards.map((card) => [card.id, card]));
const groups = [...document.querySelectorAll<HTMLElement>('.atlas-group')];

/* Filters and search. Accents do not count, so "duong" finds "đường". */
const form = $<HTMLFormElement>('.atlas-filters');
const fields = {
  group: $<HTMLSelectElement>('#f-group'),
  players: $<HTMLSelectElement>('#f-players'),
  effort: $<HTMLSelectElement>('#f-effort'),
};
const search = $<HTMLInputElement>('#f-search');
const status = (): string => $<HTMLInputElement>('input[name="status"]:checked').value;
const count = $<HTMLElement>('.atlas-count');
const none = $<HTMLElement>('.atlas-none');

const plain = (text: string): string =>
  text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');

const haystack = new Map(
  cards.map((card) => [
    card,
    plain([card.dataset.name, card.id, ...[...card.querySelectorAll('[data-search]')].map((part) => part.textContent)].join(' ')),
  ]),
);

const filter = (): void => {
  const terms = plain(search.value).split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const card of cards) {
    const fits =
      (!status() || card.dataset.status === status()) &&
      Object.entries(fields).every(([key, field]) => !field.value || card.dataset[key] === field.value) &&
      terms.every((term) => haystack.get(card)!.includes(term));
    card.hidden = !fits;
    if (fits) shown++;
  }
  for (const group of groups) group.hidden = !group.querySelector('.mech:not([hidden])');
  none.hidden = shown > 0;
  count.textContent = count.dataset.template!.replace('{n}', String(shown)).replace('{total}', String(cards.length));
};

form.hidden = false;
form.addEventListener('input', filter);
form.addEventListener('submit', (event) => event.preventDefault());
// The fields are cleared after the event.
form.addEventListener('reset', () => setTimeout(filter));
filter();

/* The address keeps the open card. */
for (const card of cards) {
  const details = card.querySelector('details')!;
  details.addEventListener('toggle', () => {
    if (details.open) history.replaceState(null, '', `#${card.id}`);
    else if (location.hash === `#${card.id}`) history.replaceState(null, '', location.pathname + location.search);
  });
}

const show = (): void => {
  const card = byId.get(location.hash.slice(1));
  if (!card) return;
  // A link to a card that the filters hide clears them.
  if (card.hidden) {
    form.reset();
    for (const field of [...Object.values(fields), search]) field.value = '';
    filter();
  }
  card.querySelector('details')!.open = true;
  card.scrollIntoView();
};
window.addEventListener('hashchange', show);
show();

/* Picks and the message. */
const bar = $<HTMLElement>('.atlas-bar');
const chosen = $<HTMLUListElement>('.chosen');
const message = $<HTMLElement>('#atlas-message');
const barCount = $<HTMLElement>('.bar-count');
const full = $<HTMLElement>('#atlas-full');
const barLater = $<HTMLElement>('.bar-later');

const stored = (): string[] => {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(PICKS_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is string => byId.has(id as string)).slice(0, MOST) : [];
  } catch {
    return [];
  }
};
let picks = stored();

const pickButton = (id: string): HTMLButtonElement => byId.get(id)!.querySelector<HTMLButtonElement>('.pick')!;

const draw = (): void => {
  for (const card of cards) {
    const button = card.querySelector<HTMLButtonElement>('.pick')!;
    const on = picks.includes(card.id);
    button.setAttribute('aria-pressed', String(on));
    // Still focusable, so that a keyboard reader hears why it does nothing.
    button.setAttribute('aria-disabled', String(!on && picks.length === MOST));
    button.querySelector('span')!.textContent = (on ? button.dataset.picked : button.dataset.pick)!;
    card.classList.toggle('is-picked', on);
  }

  chosen.replaceChildren(
    ...picks.map((id) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${id}`;
      link.textContent = byId.get(id)!.dataset.name!;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `${chosen.dataset.remove}: ${link.textContent}`);
      remove.addEventListener('click', () => {
        toggle(id);
        // The button is gone: focus goes back to the card's own.
        const back = pickButton(id);
        if (!byId.get(id)!.hidden) back.focus();
      });
      item.append(link, remove);
      return item;
    }),
  );

  bar.hidden = picks.length === 0;
  barCount.textContent = `${picks.length}/${MOST}`;
  const names = (ids: string[]): string => ids.map((id) => byId.get(id)!.dataset.name).join(', ');
  const later = picks.filter((id) => byId.get(id)!.dataset.status === 'soon');
  barLater.hidden = later.length === 0;
  barLater.textContent = barLater.dataset.template!.replace('{names}', names(later));
  message.textContent = message.dataset
    .template!.replace('{later}', later.length ? barLater.dataset.message!.replace('{names}', names(later)) : '')
    .replace('{names}', names(picks))
    .replace('{ids}', picks.join(', '))
    .replace('{url}', message.dataset.url!);
  // Focused cards are not left behind the bar.
  document.documentElement.style.scrollPaddingBottom = bar.hidden ? '' : `${bar.offsetHeight + 16}px`;
};

const toggle = (id: string): void => {
  full.textContent = '';
  if (picks.includes(id)) picks = picks.filter((other) => other !== id);
  else if (picks.length < MOST) picks = [...picks, id];
  else {
    full.textContent = full.dataset.full!;
    return;
  }
  sessionStorage.setItem(PICKS_KEY, JSON.stringify(picks));
  draw();
};

for (const card of cards) {
  const button = pickButton(card.id);
  button.hidden = false;
  button.addEventListener('click', () => toggle(card.id));
}
draw();
wireCopyButtons();

// Switching language keeps the reader on the same card.
for (const link of document.querySelectorAll<HTMLAnchorElement>('.lang a')) {
  link.addEventListener('click', () => {
    link.hash = location.hash;
  });
}
