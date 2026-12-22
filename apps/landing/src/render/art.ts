/** All illustrations on the page are drawn here: no screenshots, no raster art. */
import type { Content } from '../content/en.ts';
import { esc } from './html.ts';

/** Top-down car pointing right, centred on the origin, 74 x 36 units. */
export const car = (body: string, cockpit = '#111635'): string => `
  <g fill="#0b0d10"><rect x="-27" y="-18" width="12" height="9" rx="3"/><rect x="-27" y="9" width="12" height="9" rx="3"/><rect x="12" y="-18" width="12" height="9" rx="3"/><rect x="12" y="9" width="12" height="9" rx="3"/></g>
  <path d="M-32-11h38l24 6q6 5 0 10l-24 6h-38q-4 0-4-4v-14q0-4 4-4z" fill="${body}"/>
  <path d="M-10-7h14q8 7 0 14h-14z" fill="${cockpit}"/><rect x="-37" y="-15" width="7" height="30" rx="2" fill="#fff"/>`;

export const flag = `<svg class="flag" viewBox="0 0 32 32" aria-hidden="true"><path d="M6 3v27" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M8 4h21v16H8z" fill="#fff"/><path d="M8 4h7v5.33H8zM22 4h7v5.33h-7zM15 9.33h7v5.34h-7zM8 14.67h7V20H8zM22 14.67h7V20h-7z" fill="#10151a"/></svg>`;

export const noEntry = `<svg class="no-entry" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#d8232f"/><rect x="5" y="10" width="14" height="4" rx="1" fill="#fff"/></svg>`;

const CURVES =
  'M1240 790C1326 790 1380 736 1380 650M1380 130C1380 62 1332 36 1268 36M870 36C802 36 758 74 758 142M758 456C758 524 716 560 646 560M150 560C86 560 50 606 50 675C50 744 86 790 150 790';

const LOOP =
  'M150 790L1240 790C1326 790 1380 736 1380 650L1380 130C1380 62 1332 36 1268 36L870 36C802 36 758 74 758 142L758 456C758 524 716 560 646 560L150 560C86 560 50 606 50 675C50 744 86 790 150 790Z';

/** The lane leaves the loop here and runs down the rest of the page. */
const EXIT = 'M50 675V836';

const road = (path: string): string => `
  <path stroke="#fff" stroke-width="72" d="${path}"/>
  <path stroke="#262a31" stroke-width="64" d="${path}"/>
  <path stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-dasharray="18 22" d="${path}"/>`;

const checkers = Array.from({ length: 8 }, (_, row) => `M${(row % 2) * 8} ${row * 8}h8v8h-8z`).join('');

/** x centres of the four step boards, in track units. Kept in step with `.steps` in the CSS. */
export const CHECKPOINTS = [275, 569, 864, 1158] as const;

export const track = `
<svg class="track" viewBox="0 0 1440 836" aria-hidden="true">
  <g fill="none">
    <path stroke="#fff" stroke-width="88" d="${CURVES}"/>
    <path stroke="#d8232f" stroke-width="88" stroke-dasharray="20 20" d="${CURVES}"/>
    ${road(EXIT)}
    ${road(LOOP)}
    <path class="lap" d="${LOOP}"/>
  </g>
  <g fill="#fff">
    <path transform="translate(172 758)" d="${checkers}"/>
    ${CHECKPOINTS.map((x) => `<rect x="${x - 2}" y="758" width="5" height="64"/>`).join('')}
  </g>
  <g class="hero-car" style="transform: translate(${CHECKPOINTS[3]}px, 790px)">${car('#ffd21f')}</g>
</svg>`;

export const gameScreen = (c: Content): string => `
<svg class="game" viewBox="0 0 500 270" aria-hidden="true">
  <!-- The road runs past the viewBox so that it fills any screen shape; the parent clips it. -->
  <g class="g-road">
  <rect x="90" y="-200" width="320" height="670" fill="#262a31"/>
  <path d="M90-200v670M410-200v670" stroke="#37e0c2" stroke-width="6"/>
  </g>
  <path class="g-lanes" d="M197-200v670M303-200v670" stroke="#fff" stroke-width="4" stroke-dasharray="26 24" opacity=".6"/>
  <g class="g-play">
  <g fill="#ffd21f" stroke="#fff" stroke-width="3"><circle cx="250" cy="34" r="11"/><circle cx="250" cy="74" r="11"/><circle cx="250" cy="114" r="11"/><circle cx="356" cy="196" r="11"/></g>
  <g fill="#ff5ab3"><rect x="112" y="92" width="66" height="26" rx="6"/><rect x="324" y="52" width="66" height="26" rx="6"/></g>
  <g transform="translate(250 196) rotate(-90) scale(1.4)">${car('#37e0c2')}</g>
  <g class="hud" fill="#fff"><text x="102" y="30">${esc(c.screen.turns)}</text><text x="398" y="30" text-anchor="end">${esc(c.screen.coins)}</text></g>
  </g>
</svg>`;

export const raceArt = (label: string): string => `
<svg class="race-art" viewBox="0 0 1120 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(label)}">
  <rect width="1120" height="300" fill="#14603a"/>
  <path stroke="#fff" stroke-width="12" d="M0 34H1120M0 266H1120"/>
  <path stroke="#d8232f" stroke-width="12" stroke-dasharray="26 26" d="M0 34H1120M0 266H1120"/>
  <rect y="40" width="1120" height="220" fill="#262a31"/>
  <path stroke="#fff" stroke-width="4" stroke-dasharray="34 30" opacity=".6" d="M0 113H1120M0 187H1120"/>
  <g fill="#ffd21f" stroke="#fff" stroke-width="3">
    <circle cx="392" cy="150" r="13"/><circle cx="436" cy="150" r="13"/><circle cx="480" cy="150" r="13"/>
    <circle cx="700" cy="76" r="13"/><circle cx="744" cy="76" r="13"/><circle cx="960" cy="224" r="13"/>
  </g>
  <g fill="#ff5ab3"><rect x="560" y="132" width="44" height="36" rx="7"/><rect x="860" y="58" width="44" height="36" rx="7"/><rect x="330" y="206" width="44" height="36" rx="7"/></g>
  <g transform="translate(246 150) scale(2)">${car('#37e0c2')}</g>
  <g transform="translate(182 76) scale(1.7)">${car('#ffd21f')}</g>
  <g transform="translate(96 224) scale(1.7)">${car('#ff7a1a')}</g>
  <path stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5" d="M60 134h84M84 166h60M14 60h70M10 92h90"/>
</svg>`;
