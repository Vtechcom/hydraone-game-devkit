/**
 * The Gameplay Atlas: every mechanic is in the HTML, open to read without
 * JavaScript. `src/atlas.ts` adds the filters, the picks and the message.
 */
import type { Content } from '../content/en.ts';
import { GROUPS, MECHANICS, type Mechanic } from '../content/mechanics.ts';
import { SITE_URL } from '../site.ts';
import { groupArt } from './atlas-art.ts';
import { each, esc } from './html.ts';
import { icon } from './icons.ts';
import { ATLAS_DIR, footer, head, header, jsonLd, PAGES, type Lang } from './page.ts';
import { copyButton } from './say.ts';

const CREDIT_URL = 'https://gameplayatlas.loopyhop.com/';
const JSON_FILE = 'mechanics.json';

type Words = Content['atlas'];

const nameOf = new Map(MECHANICS.map((m) => [m.id, m]));

const option = (value: string, label: string): string => `<option value="${value}">${esc(label)}</option>`;

const select = (id: string, label: string, all: string, options: string): string => `
  <label for="${id}"><span>${esc(label)}</span><select id="${id}">${option('', all)}${options}</select></label>`;

const filters = (lang: Lang, w: Words): string => `
<form class="atlas-filters" role="search" aria-label="${esc(w.filtersLabel)}" hidden>
  ${select('f-group', w.group, w.all, each(GROUPS, (g) => option(g.id, g[lang])))}
  ${select('f-players', w.players, w.all, each(['solo', 'versus'] as const, (p) => option(p, w.playersOf[p])))}
  ${select('f-effort', w.effort, w.all, each(['small', 'medium'] as const, (e) => option(e, w.effortOf[e])))}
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
    row(w.sell, `<ul>${each(words.sell, (item) => `<li>${esc(item)}</li>`)}</ul>`),
    m.players === 'versus' ? row(w.prize, esc(m[lang].prize)) : '',
  ].join('');

  return `
<article class="mech" id="${m.id}" data-group="${m.group}" data-players="${m.players}" data-effort="${m.effort}" data-name="${esc(words.name)}">
  <h3>${esc(words.name)}</h3>
  <p class="mech-tags"><span class="tag-${m.players}">${esc(w.playersOf[m.players])}</span><span>${esc(w.effortTag[m.effort])}</span></p>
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
  <p class="visually-hidden">${esc(w.bar.label)}</p>
  <p class="say-text" id="atlas-message" data-template="${esc(w.bar.message)}" data-url="${url}"></p>
</aside>
<p class="visually-hidden" role="status" id="atlas-full" data-full="${esc(w.bar.full)}"></p>`;

export const renderAtlas = (lang: Lang): string => {
  const { content, path } = PAGES[lang];
  const w = content.atlas;
  const url = `${SITE_URL}/${ATLAS_DIR}${JSON_FILE}`;
  const address = `${SITE_URL}${path}${ATLAS_DIR}`;

  return `<!doctype html>
<html lang="${content.lang}">
<head>
${head(lang, {
  ...w.meta,
  dir: ATLAS_DIR,
  structured: jsonLd({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: w.title,
    description: w.meta.description,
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
  <p class="lead">${esc(w.lead)}</p>
  <h2 class="visually-hidden">${esc(w.stepsLabel)}</h2>
  <ol class="atlas-steps">${each(
    w.steps,
    (step, index) => `<li><h3><span class="num">${index + 1}</span>${esc(step.title)}</h3><p>${esc(step.line)}</p></li>`,
  )}</ol>
  <p class="atlas-credit">${esc(w.credit)} <a href="${CREDIT_URL}" rel="noopener">${esc(w.creditLink)}</a></p>
</div>
<div class="atlas-body">
  ${filters(lang, w)}
  <p class="atlas-note">${icon('ph:coin-fill')}<span>${esc(w.hydraNote)}</span></p>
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
      name: 'Gameplay Atlas',
      pages: { en: `${SITE_URL}${PAGES.en.path}${ATLAS_DIR}`, vi: `${SITE_URL}${PAGES.vi.path}${ATLAS_DIR}` },
      notes: { en: PAGES.en.content.atlas.hydraNote, vi: PAGES.vi.content.atlas.hydraNote },
      groups: GROUPS,
      mechanics: MECHANICS,
    },
    null,
    1,
  )}\n`;
