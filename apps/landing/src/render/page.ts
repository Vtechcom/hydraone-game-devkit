import { en, type Content } from '../content/en.ts';
import { vi } from '../content/vi.ts';
import { REPO_URL, SITE_URL } from '../site.ts';
import { cityStyle } from './art.ts';
import { hero } from './hero.ts';
import { esc } from './html.ts';
import { icon } from './icons.ts';
import { course } from './sections.ts';

export type Lang = 'en' | 'vi';

export const PAGES: Record<Lang, { content: Content; path: string; toRoot: string; locale: string }> = {
  en: { content: en, path: '/', toRoot: './', locale: 'en_US' },
  vi: { content: vi, path: '/vi/', toRoot: '../', locale: 'vi_VN' },
};

/** Facts only: no ratings, prices beyond "free", or dates. */
const structuredData = (lang: Lang): string => {
  const { content: c, path } = PAGES[lang];
  const data = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'HydraOne Game Devkit',
    applicationCategory: 'DeveloperApplication',
    description: c.meta.description,
    inLanguage: c.lang,
    license: 'https://www.apache.org/licenses/LICENSE-2.0',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    sameAs: REPO_URL,
    ...(SITE_URL && { url: `${SITE_URL}${path}`, image: `${SITE_URL}/og-${lang}.png` }),
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
};

const head = (lang: Lang): string => {
  const { content: c, path, locale } = PAGES[lang];
  const other = lang === 'en' ? 'vi' : 'en';
  const image = `${SITE_URL}/og-${lang}.png`;
  // These need the production address; see `SITE_URL`.
  const addressed = SITE_URL
    ? `<link rel="canonical" href="${SITE_URL}${path}">
<link rel="alternate" hreflang="en" href="${SITE_URL}${PAGES.en.path}">
<link rel="alternate" hreflang="vi" href="${SITE_URL}${PAGES.vi.path}">
<link rel="alternate" hreflang="x-default" href="${SITE_URL}${PAGES.en.path}">
<meta property="og:url" content="${SITE_URL}${path}">`
    : '';

  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.meta.title)}</title>
<meta name="description" content="${esc(c.meta.description)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#0a0f24">
<meta property="og:type" content="website">
<meta property="og:site_name" content="HydraOne Game Devkit">
<meta property="og:locale" content="${locale}">
<meta property="og:locale:alternate" content="${PAGES[other].locale}">
<meta property="og:title" content="${esc(c.meta.title)}">
<meta property="og:description" content="${esc(c.meta.description)}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(c.meta.ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(c.meta.title)}">
<meta name="twitter:description" content="${esc(c.meta.description)}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${esc(c.meta.ogAlt)}">
${addressed}
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
${structuredData(lang)}
<link rel="stylesheet" href="/src/styles/main.css">
${cityStyle()}
<script type="module" src="/src/main.ts"></script>`;
};

const header = (lang: Lang): string => {
  const { content: c, toRoot } = PAGES[lang];
  const languages = (['en', 'vi'] as const)
    .map((other) => {
      const href = `${toRoot}${PAGES[other].path.slice(1)}`;
      return `<a href="${href}" hreflang="${other}" lang="${other}"${other === lang ? ' aria-current="true"' : ''}>${other.toUpperCase()}</a>`;
    })
    .join('');

  return `
<a class="skip" href="#main">${esc(c.nav.skip)}</a>
<header class="top">
  <a class="brand" href="#main"><img src="/hydraone-logo.png" alt="${esc(c.nav.logoAlt)}" width="34" height="32"><span>HydraOne Game Devkit</span></a>
  <nav aria-label="${esc(c.nav.label)}">
    <a href="#open">${esc(c.nav.open)}</a>
    <a href="#pay">${esc(c.nav.pay)}</a>
    <a href="#game">${esc(c.nav.game)}</a>
    <a href="#publish">${esc(c.nav.publish)}</a>
    <a class="repo" href="${REPO_URL}">${icon('ph:github-logo-fill')}<span class="visually-hidden">GitHub</span></a>
  </nav>
  <a class="btn top-cta" href="#open">${esc(c.nav.start)}</a>
  <div class="lang" role="group" aria-label="${esc(c.nav.languageLabel)}">${languages}</div>
</header>`;
};

const footer = (lang: Lang): string => {
  const { content: c, toRoot } = PAGES[lang];
  const files = ['saira-OFL.txt', 'barlow-OFL.txt', 'phosphor-MIT.txt'];
  const links = c.footer.licenceLinks
    .map((label, index) => `<a href="${toRoot}licenses/${files[index]}">${esc(label)}</a>`)
    .join('');
  return `
<footer class="bottom">
  <p>${esc(c.footer.license)} <a href="${REPO_URL}">GitHub</a></p>
  <p>${esc(c.footer.mark)}</p>
  <p>${esc(c.footer.credits)} ${links}</p>
</footer>`;
};

export const renderPage = (lang: Lang): string => {
  const { content } = PAGES[lang];
  return `<!doctype html>
<html lang="${content.lang}">
<head>
${head(lang)}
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
