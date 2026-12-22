import type { Content } from '../content/en.ts';
import { DOWNLOADS } from '../site.ts';
import * as art from './guide-art.ts';
import { AGENT_NAMES, AGENTS, each, esc } from './html.ts';
import { section } from './section.ts';

type Agent = (typeof AGENTS)[number];

/** One drawing per step, in the order of `guide.agents.<name>.steps`. */
const drawings: Record<Agent, (label: string) => string[]> = {
  claude: (label) => [art.download(label, 'Claude', DOWNLOADS.claude), art.claudeTab(label), art.claudeFolder(label)],
  codex: (label) => [art.download(label, 'ChatGPT', DOWNLOADS.codex), art.codexFolder(label), art.codexSelect(label)],
  antigravity: (label) => [
    art.download(label, 'Antigravity', DOWNLOADS.antigravity),
    art.antigravityProject(label),
    art.antigravityFolder(label),
  ],
  opencode: (label) => [
    art.download(label, 'OpenCode Desktop', DOWNLOADS.opencode),
    art.openCodeProject(label, 'project'),
    art.openCodeProject(label, 'local'),
  ],
};

export const guide = ({ guide: g, steps }: Content): string => {
  const radios = each(
    AGENTS,
    (id, index) =>
      `<span><input type="radio" name="guide" id="guide-${id}" value="${id}"${index === 0 ? ' checked' : ''}><label for="guide-${id}">${AGENT_NAMES[id]}</label></span>`,
  );

  const panels = each(AGENTS, (id) => {
    const agent = g.agents[id];
    const shots = drawings[id](g.click);
    return `
    <div class="guide-panel" data-guide="${id}">
      <p class="guide-note">${esc(agent.note)} <a href="https://${DOWNLOADS[id]}">${esc(g.download)}: ${DOWNLOADS[id]}</a></p>
      <ol class="guide-steps">${each(
        agent.steps,
        (step, index) =>
          `<li><h3><span class="num">${index + 1}</span>${esc(step.title)}</h3><p>${esc(step.body)}</p>${shots[index] ?? ''}</li>`,
      )}</ol>
    </div>`;
  });

  const sentence = (id: string, label: string, value: string, tag = ''): string => `
    <div class="say">
      <p class="say-top"><span>${esc(label)}${tag}</span><button type="button" class="copy" data-copy="${id}" data-done="${esc(g.paste.copied)}" data-selected="${esc(g.paste.selected)}" hidden>${esc(g.paste.copy)}</button></p>
      <p class="say-text" id="${id}">${esc(value)}</p>
    </div>`;

  return section(
    'open',
    'night',
    g.title,
    g.lead,
    `<div class="first-folder">
      <div><h3>${esc(g.folder.title)}</h3><p>${esc(g.folder.body)}</p></div>
      ${art.newFolder(g.click)}
    </div>
    <fieldset class="guide-pick"><legend>${esc(g.pickLabel)}</legend>${radios}</fieldset>
    ${panels}
    <p class="guide-drawn">${esc(g.drawn)}</p>
    <div class="paste">
      <h3>${esc(g.paste.title)}</h3>
      <p>${esc(g.paste.lead)}</p>
      ${sentence('say-install', g.paste.installLabel, g.paste.install, ` <span class="soon">${esc(steps.soon)}</span>`)}
      ${sentence('say-ask', g.paste.askLabel, g.paste.ask)}
    </div>`,
  );
};
