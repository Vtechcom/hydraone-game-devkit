/**
 * The Game Atlas: every mechanic is in the HTML, open to read without
 * JavaScript. `src/atlas.ts` adds the filters, the picks and the message.
 */
import type { Content } from '../content/en.ts';
import { EFFORTS, GROUPS, MECHANICS, PLAYERS, STAGES, stageOf, type Mechanic, type StageId } from '../content/mechanics.ts';
import { SITE_URL } from '../site.ts';
import { groupArt } from './atlas-art.ts';
import { each, esc } from './html.ts';
import { icon } from './icons.ts';
import { mechArt } from './mech-art/index.ts';
import { ATLAS_DIR, footer, head, header, jsonLd, PAGES, type Lang } from './page.ts';
import { copyButton } from './say.ts';

const CREDIT_URL = 'https://gameplayatlas.loopyhop.com/';
const JSON_FILE = 'mechanics.json';

type Words = Content['atlas'];

const nameOf = new Map(MECHANICS.map((m) => [m.id, m]));

const option = (value: string, label: string): string => `<option value="${value}">${esc(label)}</option>`;

const select = (id: string, label: string, all: string, options: string): string => `
  <label for="${id}"><span>${esc(label)}</span><select id="${id}">${option('', all)}${options}</select></label>`;

const radio = (value: string, label: string): string =>
  `<label><input type="radio" name="status" value="${value}"${value ? '' : ' checked'}><span>${esc(label)}</span></label>`;

const availability = (id: StageId): 'today' | 'soon' => (stageOf(id).status === 'available' ? 'today' : 'soon');

/** "Works today", or "Coming soon" with the version that brings the stage. */
const badge = (w: Words, id: StageId): string =>
  `<span class="badge badge-${availability(id)}">${esc(
    availability(id) === 'today' ? w.status.today : `${w.status.soon} · ${stageOf(id).version}`,
  )}</span>`;

const filters = (lang: Lang, w: Words): string => `
<form class="atlas-filters" role="search" aria-label="${esc(w.filtersLabel)}" hidden>
  <fieldset class="atlas-status"><legend>${esc(w.status.label)}</legend>
    ${radio('today', w.status.today)}${radio('soon', w.status.soon)}${radio('', w.all)}
  </fieldset>
  ${select('f-group', w.group, w.all, each(GROUPS, (g) => option(g.id, g[lang])))}
  ${select('f-players', w.players, w.all, each(PLAYERS, (p) => option(p, w.playersOf[p])))}
  ${select('f-effort', w.effort, w.all, each(EFFORTS, (e) => option(e, w.effortOf[e])))}
  <label for="f-search" class="atlas-search"><span>${esc(w.search)}</span><input type="search" id="f-search" autocomplete="off"></label>
  <p class="atlas-count" role="status" data-template="${esc(w.count)}"></p>
  <button type="reset" class="atlas-clear">${esc(w.clear)}</button>
</form>`;

const row = (term: string, value: string): string => `<div><dt>${esc(term)}</dt><dd>${value}</dd></div>`;

const card = (lang: Lang, w: Words, m: Mechanic): string => {
  const words = m[lang];
  const combines = m.combines
    .map((id) => `<a href="#${id}">${esc(nameOf.get(id)![lang].name)}</a>`)
    .join(', ');
  const hydra = [
    row(w.turn, esc(words.turn)),
    'sell' in words
      ? row(w.sell, `<ul>${each(words.sell, (item) => `<li>${esc(item)}</li>`)}</ul>`)
      : row(w.rules, esc(words.rules)),
    'prize' in words ? row(w.prize, esc(words.prize)) : '',
    m.later ? row(w.further, `${esc(m.later[lang])} ${badge(w, m.later.stage)}`) : '',
  ].join('');
  const stage = stageOf(m.stage);

  return `
<article class="mech" id="${m.id}" data-group="${m.group}" data-players="${m.players}" data-effort="${m.effort}" data-status="${availability(m.stage)}" data-name="${esc(words.name)}">
  ${mechArt(m.id)}
  <h3>${esc(words.name)}</h3>
  <p class="mech-stage">${badge(w, m.stage)} <a href="../#roadmap-${m.stage}">${esc(w.stage)}: ${esc(stage[lang])}</a></p>
  <p class="mech-tags"><span class="tag-${m.players}">${esc(w.playersOf[m.players])}</span><span>${esc(w.effortTag[m.effort])}</span>${m.apps ? `<span>${esc(w.apps)}</span>` : ''}</p>
  <p data-search>${esc(words.what)}</p>
  <details>
    <summary>${icon('ph:caret-down-bold', 'icon caret')}${esc(w.open)}<span class="visually-hidden">: ${esc(words.name)}</span></summary>
    <h4>${esc(w.loop)}</h4>
    <ol class="mech-loop" data-search>${each(words.loop, (step) => `<li>${esc(step)}</li>`)}</ol>
    <dl data-search>${row(w.fun, esc(words.fun))}${row(w.watch, esc(words.watch))}${row(w.example, esc(words.example))}</dl>
    <h4>${esc(w.hydra)}</h4>
    <dl data-search>${hydra}</dl>
    <p class="mech-combines"><b>${esc(w.combines)}:</b> ${combines}</p>
  </details>
  <button type="button" class="pick" aria-pressed="false" data-pick="${esc(w.pick)}" data-picked="${esc(w.picked)}" hidden>${icon('ph:plus-bold', 'icon off')}${icon('ph:check-bold', 'icon on')}<span>${esc(w.pick)}</span><span class="visually-hidden">: ${esc(words.name)}</span></button>
</article>`;
};

const group = (lang: Lang, w: Words, { id, ...names }: (typeof GROUPS)[number]): string => `
<section class="atlas-group" aria-labelledby="group-${id}">
  <div class="atlas-group-head">
    ${groupArt(id)}
    <h2 id="group-${id}">${esc(names[lang])}</h2>
  </div>
  <div class="mechs">${each(
    MECHANICS.filter((m) => m.group === id),
    (m) => card(lang, w, m),
  )}</div>
</section>`;

const bar = (w: Words, labels: Content['guide']['paste'], url: string): string => `
<aside class="atlas-bar" aria-labelledby="bar-title" hidden>
  <div class="atlas-bar-top">
    <h2 id="bar-title">${esc(w.bar.title)} <span class="bar-count">0/3</span></h2>
    ${copyButton(labels, 'atlas-message')}
  </div>
  <ul class="chosen" data-remove="${esc(w.bar.remove)}"></ul>
  <p class="bar-later" data-template="${esc(w.bar.notReady)}" data-message="${esc(w.bar.laterMessage)}" hidden></p>
  <p class="visually-hidden">${esc(w.bar.label)}</p>
  <p class="say-text" id="atlas-message" data-template="${esc(w.bar.message)}" data-url="${url}"></p>
</aside>
<p class="visually-hidden" role="status" id="atlas-full" data-full="${esc(w.bar.full)}"></p>`;

export const renderAtlas = (lang: Lang): string => {
  const { content, path } = PAGES[lang];
  const w = content.atlas;
  const withTotal = (text: string): string => text.replace('{total}', String(MECHANICS.length));
  const url = `${SITE_URL}/${ATLAS_DIR}${JSON_FILE}`;
  const address = `${SITE_URL}${path}${ATLAS_DIR}`;

  return `<!doctype html>
<html lang="${content.lang}">
<head>
${head(lang, {
  title: withTotal(w.meta.title),
  description: withTotal(w.meta.description),
  dir: ATLAS_DIR,
  structured: jsonLd({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: w.title,
    description: withTotal(w.meta.description),
    inLanguage: content.lang,
    url: address,
    isPartOf: { '@type': 'WebSite', name: 'HydraOne Game Devkit', url: `${SITE_URL}${path}` },
  }),
  assets: '<link rel="stylesheet" href="/src/styles/atlas.css">\n<script type="module" src="/src/atlas.ts"></script>',
})}
</head>
<body class="atlas">
${header(lang, ATLAS_DIR)}
<main id="main">
<div class="atlas-hero">
  <h1>${esc(w.title)}</h1>
  <p class="lead">${esc(withTotal(w.lead))}</p>
  <h2 class="visually-hidden">${esc(w.stepsLabel)}</h2>
  <ol class="atlas-steps">${each(
    w.steps,
    (step, index) => `<li><h3><span class="num">${index + 1}</span>${esc(step.title)}</h3><p>${esc(step.line)}</p></li>`,
  )}</ol>
  <p class="atlas-credit">${esc(w.credit)} <a href="${CREDIT_URL}" rel="noopener">${esc(w.creditLink)}</a></p>
</div>
<div class="atlas-body">
  ${filters(lang, w)}
  <div class="atlas-words">
    <h2>${esc(w.words.title)}</h2>
    <dl>${each(w.words.list, (word) => row(word.term, esc(word.line)))}</dl>
  </div>
  <p class="atlas-note">${icon('ph:coin-fill')}<span>${esc(w.hydraNote)}</span></p>
  <p class="atlas-note">${icon('ph:clock-fill')}<span>${esc(w.laterNote)}</span></p>
  <p class="atlas-none" hidden>${esc(w.none)}</p>
  ${each(GROUPS, (g) => group(lang, w, g))}
  <p class="atlas-json">${esc(w.json)} <a href="${lang === 'en' ? './' : '../../gameplay-atlas/'}${JSON_FILE}">${JSON_FILE}</a></p>
</div>
${bar(w, content.guide.paste, url)}
</main>
${footer(lang, ATLAS_DIR)}
</body>
</html>`;
};

/** The same entries for agents, both languages in one file. */
export const atlasJson = (): string =>
  `${JSON.stringify(
    {
      name: 'Game Atlas',
      pages: { en: `${SITE_URL}${PAGES.en.path}${ATLAS_DIR}`, vi: `${SITE_URL}${PAGES.vi.path}${ATLAS_DIR}` },
      notes: {
        en: `${PAGES.en.content.atlas.hydraNote} ${PAGES.en.content.atlas.laterNote}`,
        vi: `${PAGES.vi.content.atlas.hydraNote} ${PAGES.vi.content.atlas.laterNote}`,
      },
      stages: STAGES,
      groups: GROUPS,
      mechanics: MECHANICS,
    },
    null,
    1,
  )}\n`;
