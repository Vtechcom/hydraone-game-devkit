/** The sentences and commands a reader copies, each with its button. */
import type { Content } from '../content/en.ts';
import { esc } from './html.ts';
import { icon, type IconName } from './icons.ts';

type CopyLabels = Pick<Content['guide']['paste'], 'copy' | 'copied' | 'selected'>;

/** Hidden until the script shows it; `describe` names the source for a button that has no label beside it. */
export const copyButton = (labels: CopyLabels, id: string, describe = false): string =>
  `<button type="button" class="copy" data-copy="${id}" data-done="${esc(labels.copied)}" data-selected="${esc(labels.selected)}"${describe ? ` aria-describedby="${id}"` : ''} hidden>${icon('ph:copy-bold')}<span>${esc(labels.copy)}</span></button>`;

/** A sentence to paste. `aside` sits beside the label; `more` is HTML under the sentence. */
export const sentence = (
  labels: CopyLabels,
  id: string,
  mark: IconName,
  label: string,
  value: string,
  aside = '',
  more = '',
): string => `
    <div class="say">
      <p class="say-top"><span>${icon(mark)}${esc(label)}${aside}</span>${copyButton(labels, id)}</p>
      <p class="say-text" id="${id}">${esc(value)}</p>
      ${more}
    </div>`;

/** A line to type. */
export const command = (labels: CopyLabels, id: string, value: string): string => `
    <div class="cmd"><code id="${id}">${esc(value)}</code>${copyButton(labels, id, true)}</div>`;
