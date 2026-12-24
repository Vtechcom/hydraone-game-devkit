import type { Content } from '../content/en.ts';
import { CHANGELOG_URL, COMMANDS, DOWNLOADS } from '../site.ts';
import * as art from './guide-art.ts';
import { AGENT_NAMES, AGENTS, each, esc } from './html.ts';
import { agentLogo, icon, type IconName } from './icons.ts';
import { section } from './section.ts';
import { SKILL_VERSION } from './skill-version.ts';

type Agent = (typeof AGENTS)[number];

/** One drawing per step, in the order of `guide.agents.<name>.steps`. */
const drawings: Record<Agent, (click: string) => string[]> = {
  claude: (click) => [art.download(click, 'Claude', DOWNLOADS.claude), art.claudeCodeButton(click), art.claudeFolderMenu(click)],
  codex: (click) => [
    art.download(click, 'ChatGPT', DOWNLOADS.codex),
    art.codexSwitch(click),
    art.codexProject(click),
    art.codexCreate(click),
  ],
  antigravity: (click) => [
    art.download(click, 'Antigravity', DOWNLOADS.antigravity),
    art.antigravityProject(click),
    art.antigravityFolder(click),
  ],
  opencode: (click) => [
    art.download(click, 'OpenCode Desktop', DOWNLOADS.opencode),
    art.openCodeAddProject(click),
    art.openCodeReady(),
  ],
};

/** Icons in the order of `guide.needs` and `guide.nots`. */
const NEEDS: IconName[] = ['ph:desktop-fill', 'logos:nodejs-icon', 'logos:docker-icon'];
const NOTS: IconName[] = ['ph:chat-circle-dots-fill', 'ph:cloud-fill'];

const chips = (labels: readonly string[], icons: readonly IconName[], className: string): string =>
  `<ul class="chips ${className}">${each(labels, (label, index) => `<li>${icon(icons[index] ?? 'ph:check-circle-fill')}${esc(label)}</li>`)}</ul>`;

export const guide = ({ guide: g }: Content): string => {
  const radios = each(
    AGENTS,
    (id, index) =>
      `<span><input type="radio" name="guide" id="guide-${id}" value="${id}"${index === 0 ? ' checked' : ''}><label for="guide-${id}">${agentLogo(id)}${AGENT_NAMES[id]}</label></span>`,
  );

  const panels = each(AGENTS, (id) => {
    const agent = g.agents[id];
    const shots = drawings[id](g.click);
    return `
    <div class="guide-panel" data-guide="${id}">
      <p class="guide-note">
        <span>${icon('ph:info-fill')}${esc(agent.note)}</span>
        <a href="https://${DOWNLOADS[id]}">${icon('ph:download-simple-bold')}${esc(g.download)}<span class="visually-hidden"> ${DOWNLOADS[id]}</span></a>
      </p>
      <ol class="guide-steps">${each(
        agent.steps,
        (step, index) =>
          `<li><h3><span class="num">${index + 1}</span>${esc(step.title)}</h3><p>${esc(step.hint)}</p>${shots[index] ?? ''}</li>`,
      )}</ol>
    </div>`;
  });

  const copy = (id: string): string =>
    `<button type="button" class="copy" data-copy="${id}" data-done="${esc(g.paste.copied)}" data-selected="${esc(g.paste.selected)}" aria-describedby="${id}" hidden>${icon('ph:copy-bold')}<span>${esc(g.paste.copy)}</span></button>`;

  /* `aside` sits beside the label; `more` is HTML under the sentence. */
  const sentence = (id: string, mark: IconName, label: string, value: string, aside = '', more = ''): string => `
    <div class="say">
      <p class="say-top"><span>${icon(mark)}${esc(label)}${aside}</span><button type="button" class="copy" data-copy="${id}" data-done="${esc(g.paste.copied)}" data-selected="${esc(g.paste.selected)}" hidden>${icon('ph:copy-bold')}<span>${esc(g.paste.copy)}</span></button></p>
      <p class="say-text" id="${id}">${esc(value)}</p>
      ${more}
    </div>`;

  const command = (id: string, value: string): string => `
    <div class="cmd"><code id="${id}">${esc(value)}</code>${copy(id)}</div>`;

  const version = `<a class="skill-version" href="${CHANGELOG_URL}">${esc(g.paste.version)} ${esc(SKILL_VERSION)}<span class="visually-hidden">: ${esc(g.paste.changes)}</span></a>`;

  /* For readers who have the skill already: closed, under the two sentences of a first visit. */
  const { upgrade } = g.paste;
  const upgrading = `
    <details class="upgrade">
      <summary>${icon('ph:arrows-clockwise-bold')}<span>${esc(upgrade.title)}</span>${icon('ph:caret-down-bold', 'icon caret')}</summary>
      <p>${esc(upgrade.lead)}</p>
      ${sentence(
        'say-upgrade',
        'ph:puzzle-piece-fill',
        upgrade.label,
        upgrade.ask,
        '',
        `<p class="learn-step">${esc(upgrade.terminal)}</p>
      ${command('cmd-upgrade', COMMANDS.updateSkill)}`,
      )}
      <p>${esc(upgrade.keeps)}</p>
    </details>`;

  /* In the order of `guide.head.steps`: what to type, then the drawing. */
  const { head } = g;
  const headSteps: [commands: string, ...drawings: string[]][] = [
    ['', art.openTerminal(g.click)],
    [
      command('cmd-install', COMMANDS.installHexcore) + command('cmd-start', COMMANDS.startHexcore),
      art.hexcoreLink(head.openLink),
    ],
    ['', art.hexcoreCreate(g.click, head.ui)],
    ['', art.hexcoreOpen(g.click, head.ui), art.hexcoreToken(g.click, head.ui)],
    [command('cmd-connect', COMMANDS.connectHead), art.connectHead(head.pasteHere)],
  ];
  /** A step that goes through two screens shows both, and takes a wider sign. */
  const headStep = (step: { title: string; hint: string }, index: number): string => {
    const [commands = '', ...shots] = headSteps[index] ?? [];
    const two = shots.length > 1;
    return `<li${two ? ' class="two-shots"' : ''}><h4><span class="num">${index + 1}</span>${esc(step.title)}</h4><p>${esc(step.hint)}</p>${commands}${two ? `<div class="shot-pair">${shots.join('')}</div>` : shots.join('')}</li>`;
  };

  return section(
    'open',
    'night',
    g.title,
    `<div class="needs">
      <div><p>${esc(g.needsLabel)}</p>${chips(g.needs, NEEDS, 'yes')}</div>
      <div><p>${esc(g.notsLabel)}</p>${chips(g.nots, NOTS, 'no')}</div>
    </div>
    <div class="first-folder">
      <div><h3>${icon('ph:folder-plus-fill')}${esc(g.folder.title)}</h3><p>${esc(g.folder.hint)}</p></div>
      ${art.newFolder(g.click)}
    </div>
    <fieldset class="guide-pick"><legend>${esc(g.pickLabel)}</legend>${radios}</fieldset>
    ${panels}
    <p class="guide-drawn">${esc(g.drawn)}</p>
    <div class="paste">
      <h3>${esc(g.paste.title)}</h3>
      <p>${esc(g.paste.lead)}</p>
      ${sentence('say-install', 'ph:puzzle-piece-fill', g.paste.installLabel, g.paste.install, version)}
      ${sentence('say-ask', 'ph:chat-circle-dots-fill', g.paste.askLabel, g.paste.ask)}
      ${upgrading}
    </div>
    <div class="first-head">
      <h3>${esc(head.title)}</h3>
      <p>${esc(head.lead)}</p>
      <p>${esc(head.who)}</p>
      <div class="say learn">
        <p class="say-top"><span>${icon('ph:graduation-cap-fill')}${esc(head.learn.label)}</span></p>
        <p>${esc(head.learn.hint)}</p>
        <p class="learn-step">${esc(head.learn.add)}</p>
        ${command('cmd-learn', COMMANDS.addLearnHydra)}
        <p class="learn-step">${esc(head.learn.then)}</p>
        <div class="cmd"><p class="say-text" id="say-learn">${esc(head.learn.ask)}</p>${copy('say-learn')}</div>
      </div>
      <ol class="guide-steps head-steps">${each(head.steps, headStep)}</ol>
      <p class="guide-drawn">${esc(g.drawn)}</p>
    </div>`,
    g.lead,
  );
};
