import { en, type Content } from '../content/en.ts';
import { vi } from '../content/vi.ts';
import { REPO_URL, SITE_URL } from '../site.ts';
import { esc } from './html.ts';
import { hero } from './hero.ts';
import { course } from './sections.ts';

export type Lang = 'en' | 'vi';

const PAGES: Record<Lang, { content: Content; path: string; toRoot: string }> = {
  en: { content: en, path: '/', toRoot: './' },
  vi: { content: vi, path: '/vi/', toRoot: '../' },
};

const head = (lang: Lang): string => {
  const { content: c, path } = PAGES[lang];
  const image = `${SITE_URL}/og-${lang}.png`;
  const canonical = SITE_URL
    ? `<link rel="canonical" href="${SITE_URL}${path}">
<link rel="alternate" hreflang="en" href="${SITE_URL}${PAGES.en.path}">
<link rel="alternate" hreflang="vi" href="${SITE_URL}${PAGES.vi.path}">
<meta property="og:url" content="${SITE_URL}${path}">`
    : '';

  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.meta.title)}</title>
<meta name="description" content="${esc(c.meta.description)}">
<meta name="theme-color" content="#14603a">
<meta property="og:type" content="website">
<meta property="og:site_name" content="HydraOne Game Devkit">
<meta property="og:title" content="${esc(c.meta.title)}">
<meta property="og:description" content="${esc(c.meta.description)}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(c.meta.ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
${canonical}
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="stylesheet" href="/src/styles/main.css">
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
  <p class="brand"><img src="/hydraone-logo.png" alt="${esc(c.nav.logoAlt)}" width="34" height="32"><span>HydraOne Game Devkit</span></p>
  <nav aria-label="${esc(c.nav.label)}">
    <a href="#steps">${esc(c.nav.steps)}</a>
    <a href="#start">${esc(c.nav.start)}</a>
    <a href="#pay">${esc(c.nav.pay)}</a>
    <a href="#status">${esc(c.nav.status)}</a>
    <a href="${REPO_URL}">GitHub</a>
  </nav>
  <div class="lang" role="group" aria-label="${esc(c.nav.languageLabel)}">${languages}</div>
</header>`;
};

const footer = (lang: Lang): string => {
  const { content: c, toRoot } = PAGES[lang];
  const [saira = '', barlow = ''] = c.footer.fontLicences;
  return `
<footer class="bottom">
  <p>${esc(c.footer.license)} <a href="${REPO_URL}">GitHub</a></p>
  <p>${esc(c.footer.mark)}</p>
  <p>${esc(c.footer.fonts)} <a href="${toRoot}licenses/saira-OFL.txt">${esc(saira)}</a> <a href="${toRoot}licenses/barlow-OFL.txt">${esc(barlow)}</a></p>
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
