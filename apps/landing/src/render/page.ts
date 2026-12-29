import { en, type Content } from '../content/en.ts';
import { vi } from '../content/vi.ts';
import { CHANGELOG_URL, NPM_URL, REPO_URL, SITE_URL } from '../site.ts';
import { cityStyle } from './art.ts';
import { hero } from './hero.ts';
import { esc } from './html.ts';
import { icon } from './icons.ts';
import { course } from './sections.ts';
import { SKILL_VERSION } from './skill-version.ts';

export type Lang = 'en' | 'vi';

export const PAGES: Record<Lang, { content: Content; path: string; toRoot: string; locale: string }> = {
  en: { content: en, path: '/', toRoot: './', locale: 'en_US' },
  vi: { content: vi, path: '/vi/', toRoot: '../', locale: 'vi_VN' },
};

/** The Game Atlas sits one level below the landing page of the same language. */
export const ATLAS_DIR = 'gameplay-atlas/';

export const SITEMAP_PATHS: readonly string[] = Object.values(PAGES).flatMap(({ path }) => [path, `${path}${ATLAS_DIR}`]);

const jsonLd = (data: object): string =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

/** Facts only: no ratings, prices beyond "free", or dates. */
const structuredData = (lang: Lang): string => {
  const { content: c, path } = PAGES[lang];
  return jsonLd({
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'HydraOne Game Devkit',
    applicationCategory: 'DeveloperApplication',
    description: c.meta.description,
    inLanguage: c.lang,
    license: 'https://www.apache.org/licenses/LICENSE-2.0',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    sameAs: REPO_URL,
    url: `${SITE_URL}${path}`,
    image: `${SITE_URL}/og-${lang}.png`,
  });
};

/** What differs between the landing page and the atlas in `<head>`. */
interface Meta {
  title: string;
  description: string;
  /** Below the home of the language: `''` for the landing page itself. */
  dir: string;
  structured: string;
  /** Stylesheet and script of this page only. */
  assets: string;
}

export const head = (lang: Lang, meta: Meta): string => {
  const { content: c, locale } = PAGES[lang];
  const path = `${PAGES[lang].path}${meta.dir}`;
  const other = lang === 'en' ? 'vi' : 'en';
  const image = `${SITE_URL}/og-${lang}.png`;
  const addressed = `<link rel="canonical" href="${SITE_URL}${path}">
<link rel="alternate" hreflang="en" href="${SITE_URL}${PAGES.en.path}${meta.dir}">
<link rel="alternate" hreflang="vi" href="${SITE_URL}${PAGES.vi.path}${meta.dir}">
<link rel="alternate" hreflang="x-default" href="${SITE_URL}${PAGES.en.path}${meta.dir}">
<meta property="og:url" content="${SITE_URL}${path}">`;

  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(meta.title)}</title>
<meta name="description" content="${esc(meta.description)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#0a0f24">
<meta property="og:type" content="website">
<meta property="og:site_name" content="HydraOne Game Devkit">
<meta property="og:locale" content="${locale}">
<meta property="og:locale:alternate" content="${PAGES[other].locale}">
<meta property="og:title" content="${esc(meta.title)}">
<meta property="og:description" content="${esc(meta.description)}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(c.meta.ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(meta.title)}">
<meta name="twitter:description" content="${esc(meta.description)}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${esc(c.meta.ogAlt)}">
${addressed}
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
${meta.structured}
<link rel="stylesheet" href="/src/styles/main.css">
${cityStyle()}
${meta.assets}`;
};

/** `dir` is the page below the home of the language, so the section links lead back to the landing page. */
export const header = (lang: Lang, dir = ''): string => {
  const { content: c } = PAGES[lang];
  const toRoot = dir ? `../${PAGES[lang].toRoot}` : PAGES[lang].toRoot;
  const home = dir ? '../' : '';
  const languages = (['en', 'vi'] as const)
    .map((other) => {
      const href = `${toRoot}${PAGES[other].path.slice(1)}${dir}`;
      return `<a href="${href}" hreflang="${other}" lang="${other}"${other === lang ? ' aria-current="true"' : ''}>${other.toUpperCase()}</a>`;
    })
    .join('');

  return `
<a class="skip" href="#main">${esc(c.nav.skip)}</a>
<header class="top">
  <a class="brand" href="${home || '#main'}"><img src="/hydraone-logo.png" alt="${esc(c.nav.logoAlt)}" width="34" height="32"><span>HydraOne Game Devkit</span></a>
  <a class="kit-version" href="${CHANGELOG_URL}">v${esc(SKILL_VERSION)}<span class="visually-hidden">: ${esc(c.guide.paste.changes)}</span></a>
  <nav aria-label="${esc(c.nav.label)}">
    <a href="${home}#open">${esc(c.nav.open)}</a>
    <a href="${home}#pay">${esc(c.nav.pay)}</a>
    <a href="${home}#game">${esc(c.nav.game)}</a>
    <a href="${home}#publish">${esc(c.nav.publish)}</a>
    <a href="${home}#roadmap">${esc(c.nav.roadmap)}</a>
    <a href="${dir ? './' : ATLAS_DIR}"${dir === ATLAS_DIR ? ' aria-current="page"' : ''}>${esc(c.nav.atlas)}</a>
    <a class="repo" href="${REPO_URL}">${icon('ph:github-logo-fill')}<span class="visually-hidden">GitHub</span></a>
  </nav>
  <a class="btn top-cta" href="${home}#open">${esc(c.nav.start)}</a>
  <div class="lang" role="group" aria-label="${esc(c.nav.languageLabel)}">${languages}</div>
</header>`;
};

export const footer = (lang: Lang, dir = ''): string => {
  const { content: c, path } = PAGES[lang];
  const toRoot = dir ? `../${PAGES[lang].toRoot}` : PAGES[lang].toRoot;
  return `
<footer class="bottom">
  <p>${esc(c.footer.copyright)}</p>
  <p class="links"><a href="${REPO_URL}">GitHub</a><a href="${NPM_URL}">npm</a><a href="${toRoot}${path.slice(1)}licenses/">${esc(c.footer.licenses)}</a></p>
</footer>`;
};

export { jsonLd };

export const renderPage = (lang: Lang): string => {
  const { content } = PAGES[lang];
  return `<!doctype html>
<html lang="${content.lang}">
<head>
${head(lang, {
  ...content.meta,
  dir: '',
  structured: structuredData(lang),
  assets: '<script type="module" src="/src/main.ts"></script>',
})}
</head>
<body>
${header(lang)}
<main id="main">
${hero(content)}
${course(content)}
</main>
${footer(lang)}
</body>
</html>`;
};

/** The notices behind the footer link: a plain page, without the script of the landing page. */
export const renderLicenses = (lang: Lang): string => {
  const { content, path } = PAGES[lang];
  const c = content.licenses;
  const other = lang === 'en' ? 'vi' : 'en';
  // One level below the landing page of the same language.
  const toRoot = lang === 'en' ? '../' : '../../';
  const text = (file: string, name: string): string =>
    `<li><a href="${toRoot}licenses/${file}">${name}</a></li>`;

  return `<!doctype html>
<html lang="${content.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.title)} | HydraOne Game Devkit</title>
<meta name="description" content="${esc(c.code)}">
<meta name="theme-color" content="#0a0f24">
<link rel="canonical" href="${SITE_URL}${path}licenses/">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="stylesheet" href="/src/styles/main.css">
${cityStyle()}
</head>
<body>
<main class="notices">
  <p><a href="../">${esc(c.back)}</a> · <a href="${toRoot}${PAGES[other].path.slice(1)}licenses/" hreflang="${other}" lang="${other}">${other.toUpperCase()}</a></p>
  <h1>${esc(c.title)}</h1>
  <p>${esc(c.code)} <a href="${REPO_URL}/blob/main/LICENSE">${esc(c.fullText)}</a></p>
  <p>${esc(c.logo)}</p>
  <h2>${esc(c.fonts)}</h2>
  <ul>
    ${text('saira-OFL.txt', 'Saira (OFL 1.1)')}
    ${text('barlow-OFL.txt', 'Barlow (OFL 1.1)')}
  </ul>
  <h2>${esc(c.icons)}</h2>
  <ul>
    ${text('phosphor-MIT.txt', 'Phosphor (MIT)')}
    <li><a href="https://github.com/gilbarbara/logos">SVG Logos (CC0)</a></li>
  </ul>
</main>
</body>
</html>`;
};
