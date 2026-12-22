import type { Content } from '../content/en.ts';
import { REPO_URL, SKILL_COMMAND } from '../site.ts';
import { car, cone, noEntry, raceArt } from './art.ts';
import { AGENTS, each, esc } from './html.ts';

const section = (id: string, tone: 'light' | 'grass' | 'night' | 'asphalt', title: string, lead: string, body: string): string => `
<section class="sec sec-${tone}" id="${id}" aria-labelledby="${id}-title">
  <div class="wrap">
    <h2 id="${id}-title">${esc(title)}</h2>
    <p class="lead">${esc(lead)}</p>
    ${body}
  </div>
</section>`;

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

const status = ({ status: s }: Content): string =>
  section(
    'status',
    'grass',
    s.title,
    s.lead,
    `<div class="lane-cones" aria-hidden="true">${cone.repeat(5)}</div>
    <table class="timing">
      <thead><tr><th scope="col">${esc(s.itemHeading)}</th><th scope="col">${esc(s.stateHeading)}</th></tr></thead>
      <tbody>${each(
        s.rows,
        (row) =>
          `<tr data-state="${row.state}"><th scope="row">${esc(row.item)}</th><td><span class="state">${row.state === 'building' || row.state === 'planned' ? cone : ''}${esc(s.states[row.state])}</span></td></tr>`,
      )}</tbody>
    </table>`,
  );

const finish = ({ finish: f, hero: h, steps }: Content): string => {
  const open = each(AGENTS, (id) => `<span class="agent-only" data-agent="${id}">${esc(f.open[id])}</span>`);
  return section(
    'finish',
    'asphalt',
    f.title,
    f.lead,
    `<p><a class="btn" href="${REPO_URL}">${esc(h.follow)}</a></p>
    <figure class="preview">
      <figcaption><span>${esc(f.previewTitle)}</span><span class="soon">${esc(steps.soon)}</span></figcaption>
<pre tabindex="0"><code><i>${esc(f.commentFolder)}</i>
mkdir my-game &amp;&amp; cd my-game
<i>${esc(f.commentSkill)}</i>
${SKILL_COMMAND}
<i>${esc(f.commentAsk)}</i>
${open}
<b>${esc(f.prompt)}</b></code></pre>
    </figure>`,
  );
};

/** Everything below the hero, with the lane running down its left side. */
export const course = (c: Content): string => `
<div class="course">
  <div class="lane" aria-hidden="true"><svg class="lane-car" viewBox="-40 -20 80 40"><g>${car('#ffd21f')}</g></svg></div>
  ${start(c)}${parts(c)}${pay(c)}${game(c)}${status(c)}${finish(c)}
</div>`;
