/** The 1200 x 630 social image, captured to `public/og-*.png`. Not part of the site. */
import { car } from './art.ts';
import { AGENT_NAMES, AGENTS, each, esc } from './html.ts';
import { agentLogo, icon } from './icons.ts';
import { PAGES, type Lang } from './page.ts';

export const renderSocial = (lang: Lang): string => {
  const c = PAGES[lang].content;
  const road = 'M1085 -80V440C1085 520 1030 566 950 566H-80';
  return `<!doctype html>
<html lang="${c.lang}">
<head>
<meta charset="utf-8">
<title>Social card</title>
<link rel="stylesheet" href="/src/styles/main.css">
<style>
  body { width: 1200px; height: 630px; overflow: hidden; position: relative; }
  .backdrop { position: absolute; inset: 0; }
  .card { position: absolute; left: 60px; top: 40px; width: 660px; }
  .name { display: flex; align-items: center; gap: 14px; width: max-content; padding: 9px 22px 9px 16px; background: #fff; color: var(--ink); border-radius: 999px; font: 800 26px var(--display); }
  .card h1 { font-size: 62px; line-height: 1.08; margin-top: 30px; }
  html[lang='vi'] .card h1 { font-size: 56px; line-height: 1.22; }
  .card h1 em { display: block; }
  .card .note { margin-top: 26px; font-size: 22px; font-weight: 700; color: var(--sign); }
  .agents-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; list-style: none; width: 640px; }
  .agents-row li { display: flex; align-items: center; gap: 8px; padding: 6px 16px 6px 6px; background: var(--ink); border-radius: 999px; font-size: 20px; font-weight: 700; }
  .agents-row .logo { width: 34px; height: 34px; }
  .mini { position: absolute; left: 740px; top: 70px; width: 284px; background: var(--night); border: 8px solid #fff; border-radius: 22px; overflow: hidden; }
  .mini svg.view { display: block; width: 100%; height: 300px; }
  .mini p { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 14px; padding: 10px 6px; background: #37e0c2; color: var(--ink); border-radius: 10px; font-weight: 700; font-size: 18px; white-space: nowrap; }
  .mini p .icon { width: 22px; height: 22px; }
</style>
</head>
<body>
<svg class="backdrop" width="1200" height="630" viewBox="0 0 1200 630" aria-hidden="true">
  <g fill="none">
    <path stroke="#fff" stroke-width="112" d="${road}"/>
    <path stroke="#d8232f" stroke-width="112" stroke-dasharray="28 28" d="M1085 440C1085 520 1030 566 950 566"/>
    <path stroke="#262a31" stroke-width="92" d="${road}"/>
    <path stroke="#fff" stroke-opacity=".6" stroke-width="5" stroke-dasharray="30 34" d="${road}"/>
  </g>
  <g transform="translate(700 566) scale(1.9)">${car('#ffd21f')}</g>
</svg>
<div class="card">
  <p class="name"><img src="/hydraone-logo.png" alt="" width="38" height="36">HydraOne Game Devkit</p>
  <h1><span class="title-lead">${esc(c.hero.titleLead)}</span> <em>${esc(c.hero.titleAccent)}</em></h1>
  <p class="note">${esc(c.meta.ogNote)}</p>
  <ul class="agents-row">${each(AGENTS, (id) => `<li>${agentLogo(id)}${AGENT_NAMES[id]}</li>`)}</ul>
</div>
<div class="mini">
  <svg class="view" viewBox="0 0 240 300">
    <rect x="30" width="180" height="300" fill="#262a31"/>
    <path d="M30 0v300M210 0v300" stroke="#37e0c2" stroke-width="5"/>
    <path d="M90 0v300M150 0v300" stroke="#fff" stroke-width="3" stroke-dasharray="20 20" opacity=".6"/>
    <g fill="#ffd21f" stroke="#fff" stroke-width="3"><circle cx="120" cy="40" r="11"/><circle cx="120" cy="80" r="11"/><circle cx="120" cy="120" r="11"/></g>
    <rect x="40" y="96" width="40" height="24" rx="6" fill="#ff5ab3"/><rect x="160" y="50" width="40" height="24" rx="6" fill="#ff5ab3"/>
    <g transform="translate(120 222) rotate(-90) scale(1.4)">${car('#37e0c2')}</g>
  </svg>
  <p>${icon('ph:coin-fill')}${esc(c.screen.buy)}</p>
</div>
</body>
</html>`;
};
