/**
 * From a game on the reader's computer to the same game published on HydraOne:
 * five signs with a road between them, then five more so that players can pay
 * through HydraOne's shared head, and prizes for those who want them. The facts
 * are the ones of the skill's `references/deploy.md`, `release.md`,
 * `shared-head.md` and `prizes.md`.
 */
import type { Content, Who } from '../content/en.ts';
import * as art from './guide-art.ts';
import { each, esc } from './html.ts';
import { icon, type IconName } from './icons.ts';
import { sentence } from './say.ts';
import { section } from './section.ts';

const WHO = {
  you: 'ph:user-fill',
  agent: 'ph:robot-fill',
  together: 'ph:users-fill',
  hydraone: 'ph:buildings-fill',
} as const satisfies Record<Who, IconName>;

/** In the order of `road.later.terms`, `road.later.test`, `road.later.prizes.facts` and `road.later.notes`. */
const TERMS: IconName[] = ['ph:flask-fill', 'ph:warning-fill', 'ph:identification-badge-fill', 'ph:buildings-fill'];
const TEST: IconName[] = ['ph:coin-fill', 'ph:signature-bold', 'ph:clock-fill', 'ph:shopping-cart-simple-fill'];
const PRIZES: IconName[] = ['ph:flag-checkered-fill', 'ph:wallet-fill', 'ph:shield-check-fill', 'ph:scales-fill'];
const NOTES: IconName[] = ['ph:game-controller-fill', 'ph:eye-fill'];
/** What step 5 needs and goes through, in this order. */
const RELEASE: IconName[] = [
  'ph:identification-badge-fill',
  'ph:seal-check-fill',
  'ph:paper-plane-tilt-fill',
  'ph:buildings-fill',
];

const by = (row: { who: Who; by: string }): string => `<p class="who">${icon(WHO[row.who])}${esc(row.by)}</p>`;

const list = (rows: readonly (readonly [IconName, string])[], className = 'facts-list', tag: 'ul' | 'ol' = 'ul'): string =>
  `<${tag} class="${className}">${each(rows, ([mark, line]) => `<li>${icon(mark)}${esc(line).replace('/games/', '/games/<wbr>')}</li>`)}</${tag}>`;

const rows = (marks: readonly IconName[], lines: readonly string[]): [IconName, string][] =>
  lines.map((line, index) => [marks[index] ?? 'ph:check-circle-fill', line]);

/**
 * The signs of one stretch of road, numbered on from `first`. The last one says
 * the most, so its drawing stands beside its words.
 */
const signs = (
  steps: Content['road']['steps'],
  inside: readonly string[],
  wideArt: string,
  first: number,
  heading: 'h3' | 'h4',
): string =>
  `<ol class="guide-steps way" start="${first}">${each(steps, (row, index) => {
    const head = `<${heading}><span class="num">${first + index}</span>${esc(row.step)}</${heading}>${by(row)}<p>${esc(row.hint)}</p>`;
    return index === steps.length - 1
      ? `<li class="wide" data-who="${row.who}"><div>${head}${inside[index] ?? ''}</div>${wideArt}</li>`
      : `<li data-who="${row.who}">${head}${inside[index] ?? ''}</li>`;
  })}</ol>`;

const stopSign = (line: string): string => `<p class="stop-sign">${icon('ph:hand-palm-fill')}${esc(line)}</p>`;

export const road = ({ road: r, guide: g }: Content): string => {
  const { release, address, later } = r;

  /* What each sign holds under its sentence, in the order of `road.steps`. */
  const demo: string[] = [
    art.myComputer(),
    art.cloudflareSignUp(g.click),
    `${art.gameAddress(address)}
      <p class="visually-hidden">${esc(address.alt)}</p>`,
    art.sharedDemo(g.click),
    `${list(rows(RELEASE, [release.needs, release.app, release.submit, release.approved]))}
      <p class="next-release">${icon('ph:arrows-clockwise-bold')}${esc(release.next)}</p>
      <p class="visually-hidden">${esc(release.alt)}</p>`,
  ];

  /* The same for `road.later.steps`. */
  const sales: string[] = [
    `${list([['ph:key-fill', later.portal.keep]])}
      ${art.portalHead(g.click, later.portal.once)}
      <p class="visually-hidden">${esc(later.portal.alt)}</p>`,
    `${stopSign(later.never)}
      ${art.secretsFolder(later.secrets.outside)}
      <p class="visually-hidden">${esc(later.secrets.alt)}</p>`,
    `${list([['ph:lock-simple-fill', later.settings.key]])}
      ${art.settingsFile(later.settings.fromPortal)}
      <p class="visually-hidden">${esc(later.settings.alt)}</p>`,
    `${art.sellingSummary(later.read, later.deploy)}
      <p class="visually-hidden">${esc(later.deploy.alt)}</p>`,
    `${list(rows(TEST, later.test), 'facts-list', 'ol')}
      ${stopSign(later.done)}`,
  ];

  return section(
    'publish',
    'city',
    r.title,
    `${signs(r.steps, demo, art.releaseForm(g.click), 1, 'h3')}
    <p class="guide-drawn">${esc(g.drawn)}</p>
    <div class="way-ask">
      <p>${esc(r.ask.lead)}</p>
      ${sentence(g.paste, 'say-online', 'ph:chat-circle-dots-fill', r.ask.label, r.ask.text)}
    </div>
    <div class="later">
      <h3>${icon('ph:coins-fill')}${esc(later.title)}</h3>
      <p class="later-lead">${esc(later.lead)}</p>
      <ul class="chips later-terms">${each(rows(TERMS, later.terms), ([mark, line]) => `<li>${icon(mark)}${esc(line)}</li>`)}</ul>
      ${signs(later.steps, sales, art.tryDeposit(g.click), r.steps.length + 1, 'h4')}
      <p class="guide-drawn">${esc(g.drawn)}</p>
      <div class="way-ask">
        <p>${esc(later.ask.lead)}</p>
        ${sentence(g.paste, 'say-sell', 'ph:chat-circle-dots-fill', later.ask.label, later.ask.text)}
      </div>
      ${list(rows(NOTES, later.notes), 'later-notes')}
      <div class="prizes">
        <h4>${icon('ph:trophy-fill')}${esc(later.prizes.title)}</h4>
        <p class="later-lead">${esc(later.prizes.lead)}</p>
        ${list(rows(PRIZES, later.prizes.facts))}
        <div class="way-ask">
          <p>${esc(later.prizes.ask.lead)}</p>
          ${sentence(g.paste, 'say-prizes', 'ph:chat-circle-dots-fill', later.prizes.ask.label, later.prizes.ask.text)}
        </div>
      </div>
    </div>`,
    r.lead,
  );
};
