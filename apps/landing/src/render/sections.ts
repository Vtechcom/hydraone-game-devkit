import type { Content } from '../content/en.ts';
import { REPO_URL } from '../site.ts';
import { flag, laneCar, raceArt } from './art.ts';
import { guide } from './guide.ts';
import { each, esc } from './html.ts';
import { icon, type IconName } from './icons.ts';
import { road } from './road.ts';
import { section } from './section.ts';

/* Icons are listed in the order of the copy they go with. */
const PARTS: IconName[] = [
  'ph:puzzle-piece-fill',
  'ph:terminal-window-fill',
  'ph:game-controller-fill',
  'ph:graduation-cap-fill',
];
const STOPS: IconName[] = ['ph:shopping-cart-simple-fill', 'ph:signature-bold', 'ph:shield-check-fill', 'ph:play-fill'];
/** In the order of `game.versus.facts`. */
const VERSUS: IconName[] = ['ph:gift-fill', 'ph:car-profile-fill', 'ph:gauge-fill'];
const FACTS: IconName[] = ['ph:game-controller-fill', 'ph:coin-fill', 'ph:users-three-fill', 'ph:shopping-cart-simple-fill'];
const parts = ({ parts: p }: Content): string =>
  section(
    'parts',
    'city',
    p.title,
    `<ul class="parts">${each(
      p.items,
      (item, index) => `<li>${icon(PARTS[index] ?? 'ph:package-fill')}<h3>${esc(item.name)}</h3><p>${esc(item.line)}</p></li>`,
    )}</ul>`,
  );

const stop = (mark: IconName, name: string, line: string, extra = ''): string =>
  `<span class="stop-icon">${icon(mark)}</span><h3>${esc(name)}</h3><p>${esc(line)}</p>${extra}`;

/** A way in or out of the head, on Cardano: it takes minutes, and the time is the first thing read. */
const ramp = (way: 'in' | 'out', mark: IconName, leg: Content['pay']['deposit']): string => `
  <li class="leg ramp ${way}">
    <p class="leg-time">${icon('ph:clock-fill')}${esc(leg.time)}</p>
    <div class="leg-stop">${stop(mark, leg.name, leg.line, `<p class="cost">${esc(leg.cost)}</p>`)}</div>
  </li>`;

const pay = ({ pay: p }: Content): string =>
  section(
    'pay',
    'sign',
    p.title,
    `<ol class="money">
    ${ramp('in', 'ph:arrow-fat-lines-right-fill', p.deposit)}
    <li class="leg inside">
      <p class="leg-time">${icon('ph:lightning-fill')}${esc(p.inside.time)} <span>${esc(p.inside.where)}</span></p>
      <ol class="stops">${each(
        p.inside.stops,
        (row, index) => `<li>${stop(STOPS[index] ?? 'ph:play-fill', row.name, row.line)}</li>`,
      )}</ol>
    </li>
    ${ramp('out', 'ph:wallet-fill', p.withdraw)}
    </ol>
    <details class="words">
      <summary>${icon('ph:book-open-fill')}${esc(p.wordsTitle)}${icon('ph:caret-down-bold', 'icon caret')}</summary>
      <dl>${each(p.words, (word) => `<div><dt>${esc(word.term)}</dt><dd>${esc(word.meaning)}</dd></div>`)}</dl>
    </details>`,
    p.lead,
  );

const game = ({ game: g, finish: f }: Content): string =>
  section(
    'game',
    'night',
    g.title,
    `<figure class="art">${raceArt(g.artAlt, f.line)}<figcaption>${esc(g.artNote)}</figcaption></figure>
    <ul class="facts">${each(g.facts, (fact, index) => `<li>${icon(FACTS[index] ?? 'ph:check-circle-fill')}${esc(fact)}</li>`)}</ul>
    <h3 class="versus">${esc(g.versus.label)}</h3>
    <ul class="facts">${each(g.versus.facts, (fact, index) => `<li>${icon(VERSUS[index] ?? 'ph:check-circle-fill')}${esc(fact)}</li>`)}</ul>`,
  );

const finish = ({ finish: f, hero: h }: Content): string =>
  section(
    'finish',
    'finish',
    f.title,
    `<p class="finish-flag">${flag}<span>${esc(f.flag)}</span>${flag}</p>
    <p class="finish-actions"><a class="btn" href="#open">${icon('ph:rocket-launch-fill')}${esc(h.start)}</a> <a class="quiet" href="${REPO_URL}">${icon('ph:github-logo-fill')}${esc(f.github)}</a></p>`,
  );

/** Everything below the hero, with the lane running down its left side. */
export const course = (c: Content): string => `
<div class="course">
  <div class="lane" aria-hidden="true"><div class="lane-car">${laneCar()}</div></div>
  ${guide(c)}${parts(c)}${pay(c)}${game(c)}${road(c)}${finish(c)}
</div>`;
