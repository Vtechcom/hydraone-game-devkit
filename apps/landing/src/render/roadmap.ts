/**
 * How far the kit goes, in eight stages on one road. The ids are shared with the
 * Gameplay Atlas, which links to `#roadmap-<id>`. A stage with `coming` does not
 * exist yet: it carries the version it is planned for, and no command or
 * template name.
 */
import type { Content } from '../content/en.ts';
import { MILESTONES_URL, SITE_URL } from '../site.ts';
import { each, esc } from './html.ts';
import { icon } from './icons.ts';
import { sentence } from './say.ts';
import { section } from './section.ts';

type StageId = keyof Content['roadmap']['stages'];

/** `minimal` is the version of a part that is still coming inside a stage that works. */
type Status = { template?: 'payment' | 'prizes'; minimal?: string } | { coming: string };

/** In the order of the road. */
const STAGES: readonly (readonly [StageId, Status])[] = [
  ['start', {}],
  ['pay', { template: 'payment', minimal: '0.7.0' }],
  ['payout', { template: 'prizes' }],
  ['token', { coming: '0.9.0' }],
  ['contract', { coming: '0.7.0' }],
  ['onchain', { coming: '0.9.0' }],
  ['data', { coming: '0.8.0' }],
  ['live', { coming: '0.10.0' }],
];

const comingBadge = (r: Content['roadmap'], version: string): string =>
  `<span class="badge coming">${icon('ph:clock-fill')}${esc(r.soon)} · ${version}</span>`;

const stage = (r: Content['roadmap'], id: StageId, status: Status, number: number): string => {
  const copy = r.stages[id];
  const coming = 'coming' in status;
  const labels = coming ? r.later : r.ready;
  const badge = coming
    ? comingBadge(r, status.coming)
    : `<span class="badge">${icon('ph:check-circle-fill')}${esc(r.available)}${status.template ? ` · template ${status.template}` : ''}</span>`;
  const more =
    !coming && status.minimal ? `<p class="road-minimal">${esc(r.minimal)} ${comingBadge(r, status.minimal)}</p>` : '';

  return `
  <li class="road-stage${coming ? ' is-coming' : ''}">
    <details>
      <summary>
        <span class="road-num"><span class="visually-hidden">${esc(r.stage)} </span>${number}</span>
        <h3>${esc(copy.name)}</h3>
        <span class="road-line">${esc(copy.line)}</span>
        ${badge}
        ${icon('ph:caret-down-bold', 'icon caret')}
      </summary>
      <div class="road-body" id="roadmap-${id}">
        <dl>${each(
          [
            [labels.learn, copy.learn],
            [labels.build, copy.build],
            [r.example, copy.example],
          ] as const,
          ([term, text]) => `<div><dt>${esc(term)}</dt><dd>${esc(text)}</dd></div>`,
        )}</dl>
        ${more}
      </div>
    </details>
  </li>`;
};

export const roadmap = ({ lang, roadmap: r, guide: g }: Content): string => {
  const url = `${SITE_URL}${lang === 'vi' ? '/vi/' : '/'}#roadmap`;
  return section(
    'roadmap',
    'night',
    r.title,
    `<ol class="road-map">${each(STAGES, ([id, status], number) => stage(r, id, status, number))}</ol>
    <p class="milestones"><a href="gameplay-atlas/">${icon('ph:compass-fill')}${esc(r.ideas)}</a></p>
    <p class="milestones"><a href="${MILESTONES_URL}">${icon('ph:flag-checkered-fill')}${esc(r.milestones)}</a></p>
    <div class="way-ask">
      <h3>${esc(r.ask.title)}</h3>
      <p>${esc(r.ask.line)}</p>
      <p class="ask-what">${esc(r.ask.what)}</p>
      ${sentence(g.paste, 'say-roadmap', 'ph:chat-circle-dots-fill', r.ask.label, r.ask.text.replace('{url}', url))}
    </div>`,
    r.lead,
  );
};
