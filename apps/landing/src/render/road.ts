/**
 * From a game on the reader's computer to a demo seen inside HydraOne: five
 * signs with a road between them, then what it takes for players to pay. The
 * facts are the ones of the skill's `references/deploy.md`, `hydraone-preview.md`
 * and `shared-head.md`.
 */
import type { Content, Who } from '../content/en.ts';
import { COMMANDS } from '../site.ts';
import * as art from './guide-art.ts';
import { each, esc } from './html.ts';
import { icon, type IconName } from './icons.ts';
import { command, sentence } from './say.ts';
import { section } from './section.ts';

const WHO = {
  you: 'ph:user-fill',
  agent: 'ph:robot-fill',
  together: 'ph:users-fill',
  hydraone: 'ph:buildings-fill',
} as const satisfies Record<Who, IconName>;

/** In the order of `road.later.items`. None of them is a check mark: the reader has not done them. */
const LATER: IconName[] = ['ph:coins-fill', 'ph:paper-plane-tilt-fill', 'ph:flag-checkered-fill'];

const by = (row: { who: Who; by: string }): string => `<p class="who">${icon(WHO[row.who])}${esc(row.by)}</p>`;

export const road = ({ road: r, guide: g }: Content): string => {
  const { preview, address, later } = r;
  const facts = (
    [
      ['ph:lock-simple-fill', preview.only],
      ['ph:game-controller-fill', preview.with],
      ['ph:identification-badge-fill', preview.needs],
    ] as const
  )
    .map(([mark, line]) => `<li>${icon(mark)}${esc(line)}</li>`)
    .join('');

  /* What each sign holds under its sentence, in the order of `road.steps`. */
  const inside: string[] = [
    art.myComputer(),
    art.cloudflareSignUp(g.click),
    `${command(g.paste, 'cmd-deploy', COMMANDS.deploy)}
      ${art.gameAddress(address)}
      <p class="visually-hidden">${esc(address.alt)}</p>`,
    art.sharedDemo(g.click),
    `<ul class="facts-list">${facts}</ul>
      <p class="stop-sign">${icon('ph:hand-palm-fill')}${esc(preview.noReview)}</p>`,
  ];

  return section(
    'publish',
    'city',
    r.title,
    `<ol class="guide-steps way">${each(r.steps, (row, index) => {
      const head = `<h3><span class="num">${index + 1}</span>${esc(row.step)}</h3>${by(row)}<p>${esc(row.hint)}</p>`;
      // The last step says the most, so its drawing stands beside its words.
      return index === r.steps.length - 1
        ? `<li class="wide" data-who="${row.who}"><div>${head}${inside[index] ?? ''}</div>${art.insideHydraOne()}</li>`
        : `<li data-who="${row.who}">${head}${inside[index] ?? ''}</li>`;
    })}</ol>
    <p class="guide-drawn">${esc(g.drawn)}</p>
    <div class="way-ask">
      <p>${esc(r.ask.lead)}</p>
      ${sentence(g.paste, 'say-online', 'ph:chat-circle-dots-fill', r.ask.label, r.ask.text)}
    </div>
    <div class="later">
      <h3>${icon('ph:coins-fill')}${esc(later.title)}</h3>
      <ul>${each(
        later.items,
        (row, index) =>
          `<li><span class="later-icon">${icon(LATER[index] ?? 'ph:hourglass-medium-fill')}</span><h4>${esc(row.step)}</h4>${by(row)}</li>`,
      )}</ul>
      <p class="later-note">${icon('ph:info-fill')}${esc(later.note)}</p>
    </div>`,
    r.lead,
  );
};
