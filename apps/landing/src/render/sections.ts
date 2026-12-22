import type { Content } from '../content/en.ts';
import { REPO_URL } from '../site.ts';
import { car, noEntry, raceArt } from './art.ts';
import { each, esc } from './html.ts';
import { guide } from './guide.ts';
import { section } from './section.ts';

const pairs = (items: readonly { name: string; detail: string }[], className: string): string =>
  `<dl class="${className}">${each(items, (item) => `<div><dt>${esc(item.name)}</dt><dd>${esc(item.detail)}</dd></div>`)}</dl>`;

const start = ({ start: s }: Content): string =>
  section(
    'start',
    'light',
    s.title,
    s.lead,
    `<div class="pit">
      <div class="pit-yes">
        <h3>${esc(s.worksTitle)}</h3>
        <ul class="slots">${each(s.works, (name) => `<li>${esc(name)}</li>`)}</ul>
        <p>${esc(s.worksNote)}</p>
      </div>
      <div class="pit-wall" aria-hidden="true"></div>
      <div class="pit-no">
        <h3>${esc(s.cannotTitle)}</h3>
        <dl class="cannot">${each(s.cannot, (item) => `<div><dt>${noEntry}${esc(item.name)}</dt><dd>${esc(item.detail)}</dd></div>`)}</dl>
      </div>
    </div>
    <h3>${esc(s.alsoTitle)}</h3>
    ${pairs(s.also, 'also')}`,
  );

const parts = ({ parts: p }: Content): string =>
  section('parts', 'grass', p.title, p.lead, pairs(p.items, 'parts'));

const pay = ({ pay: p }: Content): string =>
  section(
    'pay',
    'light',
    p.title,
    p.lead,
    `<ol class="stops">${each(
      p.stops,
      (stop, index) => `<li><span class="num">${index + 1}</span><h3>${esc(stop.name)}</h3><p>${esc(stop.detail)}</p></li>`,
    )}</ol>
    <h3 class="words-title">${esc(p.wordsTitle)}</h3>
    <dl class="words">${each(p.words, (word) => `<div><dt>${esc(word.term)}</dt><dd>${esc(word.meaning)}</dd></div>`)}</dl>`,
  );

const game = ({ game: g }: Content): string =>
  section(
    'game',
    'night',
    g.title,
    g.lead,
    `<figure class="art">${raceArt(g.artAlt)}<figcaption>${esc(g.artNote)}</figcaption></figure>
    ${pairs(g.facts, 'facts')}`,
  );

const road = ({ road: r }: Content): string =>
  section(
    'publish',
    'grass',
    r.title,
    r.lead,
    `<table class="timing">
      <thead><tr><th scope="col">${esc(r.stepHeading)}</th><th scope="col">${esc(r.whoHeading)}</th></tr></thead>
      <tbody>${each(
        r.rows,
        (row) =>
          `<tr data-who="${row.who}"><th scope="row">${esc(row.step)}</th><td><span class="who">${esc(row.by)}</span></td></tr>`,
      )}</tbody>
    </table>`,
  );

const finish = ({ finish: f, hero: h }: Content): string =>
  section(
    'finish',
    'asphalt',
    f.title,
    f.lead,
    `<p class="finish-actions"><a class="btn" href="#open">${esc(h.start)}</a> <a href="${REPO_URL}">${esc(f.github)}</a></p>`,
  );

/** Everything below the hero, with the lane running down its left side. */
export const course = (c: Content): string => `
<div class="course">
  <div class="lane" aria-hidden="true"><svg class="lane-car" viewBox="-40 -20 80 40"><g>${car('#ffd21f')}</g></svg></div>
  ${guide(c)}${start(c)}${parts(c)}${pay(c)}${game(c)}${road(c)}${finish(c)}
</div>`;
