/** The 1200 x 630 social image, captured to `public/og-*.png`. Not part of the site. */
import { barrier, cityStyle, coin, PLAYER, racer } from './art.ts';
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
${cityStyle()}
<style>
  body { width: 1200px; height: 630px; overflow: hidden; position: relative; }
  body::before { content: ''; position: absolute; inset: 0; background: linear-gradient(115deg, rgb(6 9 24 / 0.85) 40%, rgb(6 9 24 / 0.35)); }
  .backdrop { position: absolute; inset: 0; }
  .card { position: absolute; left: 60px; top: 40px; width: 660px; }
  .name { display: flex; align-items: center; gap: 14px; width: max-content; padding: 9px 22px 9px 16px; background: var(--highway); border: 2px solid var(--highway-edge); border-radius: 999px; font: 800 26px var(--display); }
  .card h1 { font-size: 62px; line-height: 1.08; margin-top: 30px; }
  html[lang='vi'] .card h1 { font-size: 56px; line-height: 1.22; }
  .card h1 em { display: block; }
  .card .note { margin-top: 26px; font-size: 22px; font-weight: 700; color: var(--sign); }
  .agents-row { display: flex; gap: 8px; margin-top: 12px; list-style: none; white-space: nowrap; }
  .agents-row li { display: flex; align-items: center; gap: 8px; padding: 6px 14px 6px 6px; background: var(--ink); border-radius: 999px; font-size: 18px; font-weight: 700; }
  .agents-row .logo { width: 34px; height: 34px; }
  .mini { position: absolute; left: 740px; top: 70px; width: 284px; background: var(--night); border: 8px solid var(--rail); border-radius: 22px; overflow: hidden; }
  .mini svg.view { display: block; width: 100%; height: 300px; }
  .mini p { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 14px; padding: 10px 6px; background: var(--cyan); color: var(--ink); border-radius: 10px; font-weight: 700; font-size: 18px; white-space: nowrap; }
  .mini p .icon { width: 22px; height: 22px; }
</style>
</head>
<body>
<svg class="backdrop" width="1200" height="630" viewBox="0 0 1200 630" aria-hidden="true">
  <g fill="none">
    <path stroke="#d6ddf5" stroke-width="128" stroke-dasharray="4 52" d="${road}"/>
    <path stroke="#7d87ad" stroke-width="118" d="${road}"/>
    <path stroke="#2a3154" stroke-width="108" d="${road}"/>
    <path stroke="#ffb12e" stroke-width="92" d="${road}"/>
    <path stroke="#1f2745" stroke-width="83" d="${road}"/>
    <path stroke="#e8f0ff" stroke-opacity=".7" stroke-width="5" stroke-dasharray="30 34" d="${road}"/>
  </g>
  <g transform="translate(700 566) scale(1.5)">${racer(PLAYER)}</g>
</svg>
<div class="card">
  <p class="name"><img src="/hydraone-logo.png" alt="" width="38" height="36">HydraOne Game Devkit</p>
  <h1><span class="title-lead">${esc(c.hero.titleLead)}</span> <em>${esc(c.hero.titleAccent)}</em></h1>
  <p class="note">${esc(c.meta.ogNote)}</p>
  <ul class="agents-row">${each(AGENTS, (id) => `<li>${agentLogo(id)}${AGENT_NAMES[id]}</li>`)}</ul>
</div>
<div class="mini">
  <svg class="view" viewBox="0 0 240 300">
    <rect x="20" width="200" height="300" fill="#2a3154"/>
    <rect x="30" width="180" height="300" fill="#1f2745"/>
    <path d="M34 0v300M206 0v300" stroke="#ffb12e" stroke-width="4"/>
    <path d="M20 0v300M220 0v300" stroke="#7d87ad" stroke-width="4"/>
    <path d="M90 0v300M150 0v300" stroke="#e8f0ff" stroke-width="3" stroke-dasharray="20 20" opacity=".6"/>
    ${[40, 80, 120].map((y) => `<g transform="translate(120 ${y})">${coin(12)}</g>`).join('')}
    <g transform="translate(60 108)">${barrier(46, 16)}</g><g transform="translate(180 62)">${barrier(46, 16)}</g>
    <g transform="translate(120 222) rotate(-90) scale(1.15)">${racer(PLAYER)}</g>
  </svg>
  <p>${icon('ph:coin-fill')}${esc(c.screen.buy)}</p>
</div>
</body>
</html>`;
};
