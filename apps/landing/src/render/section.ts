import { esc } from './html.ts';

export type Tone = 'light' | 'grass' | 'night' | 'asphalt';

export const section = (id: string, tone: Tone, title: string, body: string, lead = ''): string => `
<section class="sec sec-${tone}" id="${id}" aria-labelledby="${id}-title">
  <div class="wrap">
    <h2 id="${id}-title">${esc(title)}</h2>
    ${lead ? `<p class="lead">${esc(lead)}</p>` : ''}
    ${body}
  </div>
</section>`;
