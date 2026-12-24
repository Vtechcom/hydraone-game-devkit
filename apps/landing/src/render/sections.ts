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
const FACTS: IconName[] = ['ph:game-controller-fill', 'ph:coin-fill', 'ph:users-three-fill', 'ph:prohibit-fill'];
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

const pay = ({ pay: p }: Content): string =>
  section(
    'pay',
    'sign',
    p.title,
    `<ol class="stops">${each(
      p.stops,
      (stop, index) =>
        `<li><span class="stop-icon">${icon(STOPS[index] ?? 'ph:play-fill')}</span><h3>${esc(stop.name)}</h3><p>${esc(stop.line)}</p></li>`,
    )}</ol>
    <details class="words">
      <summary>${icon('ph:book-open-fill')}${esc(p.wordsTitle)}${icon('ph:caret-down-bold', 'icon caret')}</summary>
      <dl>${each(p.words, (word) => `<div><dt>${esc(word.term)}</dt><dd>${esc(word.meaning)}</dd></div>`)}</dl>
    </details>`,
  );

const game = ({ game: g, finish: f }: Content): string =>
  section(
    'game',
    'night',
    g.title,
    `<figure class="art">${raceArt(g.artAlt, f.line)}<figcaption>${esc(g.artNote)}</figcaption></figure>
    <ul class="facts">${each(g.facts, (fact, index) => `<li>${icon(FACTS[index] ?? 'ph:check-circle-fill')}${esc(fact)}</li>`)}</ul>`,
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
