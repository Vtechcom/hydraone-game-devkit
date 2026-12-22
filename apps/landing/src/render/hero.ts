import type { Content } from '../content/en.ts';
import { REPO_URL, SKILL_COMMAND } from '../site.ts';
import { cone, gameScreen, track } from './art.ts';
import { AGENT_NAMES, AGENTS, each, esc } from './html.ts';

const board = (step: number, title: string, body: string, extra = ''): string => `
<li class="board" data-step="${step}"${step === 4 ? ' aria-current="step"' : ''}>
  <h3><button type="button" class="board-title" aria-pressed="${step === 4}"><span class="num">${step}</span>${esc(title)}</button>${extra}</h3>
  ${body}
</li>`;

export const hero = (c: Content): string => {
  const { hero: h, screen: s, steps } = c;
  const agents = each(
    AGENTS,
    (id, index) =>
      `<span><input type="radio" name="agent" id="agent-${id}" value="${id}"${index === 0 ? ' checked' : ''}><label for="agent-${id}">${AGENT_NAMES[id]}</label></span>`,
  );
  const then = each(AGENTS, (id) => {
    const [before = '', command = '', after = ''] = steps.then[id];
    return `<span class="agent-only" data-agent="${id}">${esc(before)}${command ? `<code>${command}</code>` : ''}${esc(after)}</span>`;
  });
  const command = SKILL_COMMAND.replace(/(--skill \S+)$/, '<span class="nowrap">$1</span>');

  return `
<div class="stage">
  ${track}
  <div class="hero">
    <h1><span class="title-lead">${esc(h.titleLead)}</span> <em>${esc(h.titleAccent)}</em></h1>
    <p class="sub">${esc(h.sub)}</p>
    <div class="need">
      <svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="#ffd21f" stroke-width="3" stroke-linecap="round"><rect x="4" y="7" width="32" height="22" rx="3"/><path d="M11 14l5 4-5 4M20 23h9M14 35h12"/></svg>
      <p><b>${esc(h.needTitle)}</b> ${esc(h.needBody)}</p>
    </div>
    <div class="cta">
      <a class="btn" href="${REPO_URL}">${esc(h.follow)}</a>
      <p class="badge">${cone}<span>${esc(h.statusLine1)}<br>${esc(h.statusLine2)}</span></p>
    </div>
  </div>

  <figure class="screen" data-step="4">
    <figcaption class="visually-hidden">${esc(s.description)}</figcaption>
    <p class="screen-top"><span>Neon Racer Arena</span><span>${esc(s.note)}</span></p>
    <p class="screen-ask">${esc(s.ask)}</p>
    <div class="screen-view" aria-live="polite">
      ${gameScreen(c)}
      <p class="stagemsg" data-for="1">${esc(s.ready)}<small>${esc(s.readySmall)}</small></p>
      <p class="stagemsg" data-for="2">my-game/<small>${esc(s.folderSmall)}</small></p>
      <p class="stagemsg" data-for="3">hydraone-game<small>${esc(s.skillSmall)}</small></p>
    </div>
    <p class="screen-buy"><span>${esc(s.money)}</span><strong>${esc(s.buy)}</strong></p>
  </figure>

  <h2 class="visually-hidden" id="steps-title">${esc(steps.label)}</h2>
  <ol class="steps" id="steps" aria-labelledby="steps-title">
    ${board(1, steps.agentTitle, `<fieldset class="agents"><legend class="visually-hidden">${esc(steps.agentLegend)}</legend>${agents}</fieldset>`)}
    ${board(2, steps.folderTitle, `<p><code>mkdir my-game &amp;&amp; cd my-game</code></p><p>${then}</p>`)}
    ${board(3, steps.skillTitle, `<p><code>${command}</code></p>`, ` <span class="soon">${esc(steps.soon)}</span>`)}
    ${board(4, steps.describeTitle, `<p>${esc(steps.describeBody)}</p>`)}
  </ol>
</div>`;
};
