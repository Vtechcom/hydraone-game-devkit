import type { Content } from '../content/en.ts';
import { gameScreen, track } from './art.ts';
import { AGENT_NAMES, AGENTS, each, esc } from './html.ts';
import { agentLogo, icon, type IconName } from './icons.ts';

const board = (step: number, mark: IconName, title: string, body = ''): string => `
<li class="board" data-step="${step}"${step === 4 ? ' aria-current="step"' : ''}>
  <h3><button type="button" class="board-title" aria-pressed="${step === 4}"><span class="num">${step}</span>${esc(title)}</button></h3>
  ${body || icon(mark, 'board-icon')}
</li>`;

export const hero = (c: Content): string => {
  const { hero: h, screen: s, steps } = c;
  const agents = each(
    AGENTS,
    (id, index) =>
      `<span><input type="radio" name="agent" id="agent-${id}" value="${id}"${index === 0 ? ' checked' : ''}><label for="agent-${id}">${agentLogo(id)}${AGENT_NAMES[id]}</label></span>`,
  );

  return `
<div class="stage">
  ${track()}
  <div class="hero">
    <h1><span class="title-lead">${esc(h.titleLead)}</span> <em>${esc(h.titleAccent)}</em></h1>
    <p class="sub">${esc(h.sub)}</p>
    <div class="need">
      ${icon('ph:desktop-fill')}
      <p><b>${esc(h.needTitle)}</b> ${esc(h.needBody)}</p>
    </div>
    <div class="cta">
      <a class="btn" href="#open">${icon('ph:rocket-launch-fill')}${esc(h.start)}</a>
      <ul class="badges">
        <li>${icon('ph:code-bold')}${esc(h.badgeSource)}</li>
        <li>${icon('ph:coin-fill')}${esc(h.badgeMoney)}</li>
      </ul>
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
    ${board(1, 'ph:robot-fill', steps.agentTitle, `<fieldset class="agents"><legend class="visually-hidden">${esc(steps.agentLegend)}</legend>${agents}</fieldset>`)}
    ${board(2, 'ph:folder-plus-fill', steps.folderTitle)}
    ${board(3, 'ph:puzzle-piece-fill', steps.skillTitle)}
    ${board(4, 'ph:chat-circle-dots-fill', steps.describeTitle)}
  </ol>
  <button type="button" class="motion-toggle" data-state="playing" data-pause="${esc(steps.pause)}" data-play="${esc(steps.play)}" hidden>${icon('ph:pause-fill', 'icon on-playing')}${icon('ph:play-fill', 'icon on-paused')}</button>
</div>`;
};
