/**
 * Simplified drawings of each app, showing only the control to click. Labels
 * inside the windows are the English ones the apps show.
 */
import { esc } from './html.ts';

const INK = '#10151a';
const MUTED = '#dfe3e9';

const text = (x: number, y: number, value: string, options = ''): string =>
  `<text x="${x}" y="${y}" font-size="14" font-weight="600" fill="${INK}" ${options}>${esc(value)}</text>`;

const box = (x: number, y: number, width: number, height: number, fill = '#fff', radius = 8): string =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}" stroke="${INK}" stroke-width="2"/>`;

const line = (x: number, y: number, width: number): string =>
  `<rect x="${x}" y="${y}" width="${width}" height="7" rx="3.5" fill="${MUTED}"/>`;

const chevron = (x: number, y: number): string =>
  `<path d="M${x} ${y}l4 4 4-4" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`;

const folderShape = (x: number, y: number, scale = 1): string =>
  `<g transform="translate(${x} ${y}) scale(${scale})"><path d="M0 6q0-6 6-6h16l7 8h27q6 0 6 6v30q0 6-6 6H6q-6 0-6-6z" fill="#ffd21f" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/></g>`;

const window_ = (body: string): string => `
<svg class="shot" viewBox="0 0 320 210" aria-hidden="true" font-family="Barlow, sans-serif">
  <rect x="2" y="2" width="316" height="206" rx="12" fill="#f4f6f8" stroke="${INK}" stroke-width="3"/>
  <path d="M2 28h316" stroke="${INK}" stroke-width="2"/>
  <circle cx="18" cy="15" r="5" fill="#d8232f"/><circle cx="34" cy="15" r="5" fill="#ffd21f"/><circle cx="50" cy="15" r="5" fill="#37e0c2"/>
  ${body}
</svg>`;

/** Ring around the control plus a "click here" tag with a pointer toward it. */
const click = (label: string, ring: [number, number, number, number], tag: [number, number]): string => {
  const [x, y, width, height] = ring;
  const [tx, ty] = tag;
  const tagWidth = Math.max(86, label.length * 8 + 20);
  const fromX = tx + tagWidth / 2;
  const fromY = ty + 13;
  const toX = Math.min(Math.max(fromX, x), x + width);
  const toY = Math.min(Math.max(fromY, y - 3), y + height + 3);
  return `
  <path d="M${fromX} ${fromY}L${toX} ${toY}" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  <rect x="${x - 4}" y="${y - 4}" width="${width + 8}" height="${height + 8}" rx="11" fill="none" stroke="${INK}" stroke-width="7"/>
  <rect x="${x - 4}" y="${y - 4}" width="${width + 8}" height="${height + 8}" rx="11" fill="none" stroke="#ffd21f" stroke-width="4"/>
  <rect x="${tx}" y="${ty}" width="${tagWidth}" height="26" rx="13" fill="#ffd21f" stroke="${INK}" stroke-width="2.5"/>
  ${text(tx + tagWidth / 2, ty + 18, label, 'text-anchor="middle"')}`;
};

export const newFolder = (label: string): string =>
  window_(`
  ${folderShape(52, 70, 1.3)}
  ${text(92, 160, 'my-game', 'text-anchor="middle"')}
  ${box(168, 52, 130, 100)}
  ${line(182, 68, 70)}
  ${box(176, 86, 114, 28, '#e8ebef', 5)}
  ${text(188, 105, 'New folder')}
  ${line(182, 128, 90)}
  ${click(label, [176, 86, 114, 28], [170, 168])}`);

export const download = (label: string, app: string, address: string): string =>
  window_(`
  ${box(70, 36, 236, 22, '#fff', 11)}
  ${text(84, 52, address, 'font-weight="500"')}
  ${text(160, 98, app, 'text-anchor="middle" font-size="18" font-weight="700"')}
  ${box(98, 114, 124, 34, '#10151a', 17)}
  <text x="160" y="136" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">Download</text>
  ${click(label, [98, 114, 124, 34], [188, 170])}`);

export const claudeTab = (label: string): string =>
  window_(`
  <path d="M162 29v178" stroke="${INK}" stroke-width="2"/>
  ${box(8, 38, 146, 30, '#e8ebef')}
  ${text(15, 58, 'Chat')}${text(50, 58, 'Cowork')}
  <rect x="110" y="42" width="40" height="22" rx="6" fill="#fff" stroke="${INK}" stroke-width="2"/>
  ${text(130, 58, 'Code', 'text-anchor="middle"')}
  ${line(14, 100, 90)}${line(14, 118, 108)}${line(14, 136, 72)}
  ${box(176, 140, 128, 44)}${line(190, 158, 90)}
  ${click(label, [110, 42, 40, 22], [186, 80])}`);

/** The prompt box with the row of choices under it, shared by two apps. */
const promptBox = (hint: string): string => `
  ${box(24, 52, 272, 62)}
  ${text(38, 76, hint, 'font-weight="500" fill-opacity=".6"')}
  <circle cx="274" cy="94" r="11" fill="${INK}"/><path d="M274 100v-11m-5 4l5-5 5 5" fill="none" stroke="#fff" stroke-width="2"/>`;

export const claudeFolder = (label: string): string =>
  window_(`
  ${promptBox('Type a task')}
  ${box(24, 124, 80, 30)}${text(36, 144, 'Local')}${chevron(84, 137)}
  ${box(112, 124, 136, 30)}${text(124, 144, 'Open folder…')}
  ${click(label, [24, 124, 224, 30], [150, 172])}`);

export const codexFolder = (label: string): string =>
  window_(`
  <path d="M100 29v178" stroke="${INK}" stroke-width="2"/>
  ${line(14, 46, 66)}${line(14, 64, 74)}${line(14, 82, 54)}
  ${folderShape(178, 52, 0.95)}
  ${box(140, 112, 132, 34, '#fff', 17)}
  ${text(206, 134, 'Open folder', 'text-anchor="middle"')}
  ${click(label, [140, 112, 132, 34], [180, 170])}`);

export const codexSelect = (label: string): string =>
  window_(`
  <path d="M148 29v178" stroke="${INK}" stroke-width="2"/>
  ${box(14, 40, 120, 74)}
  ${text(28, 65, 'ChatGPT')}
  ${box(20, 78, 108, 28, '#e8ebef', 6)}
  ${text(28, 97, 'Codex')}
  ${line(18, 132, 90)}${line(18, 150, 104)}${line(18, 168, 74)}
  ${box(166, 140, 138, 44)}${line(180, 158, 90)}
  ${click(label, [20, 78, 108, 28], [174, 66])}`);

export const antigravityProject = (label: string): string =>
  window_(`
  <path d="M60 29v178" stroke="${INK}" stroke-width="2"/>
  <circle cx="31" cy="50" r="9" fill="${MUTED}"/>
  <path d="M19 76q0-4 4-4h7l4 4h10q4 0 4 4v14q0 4-4 4H23q-4 0-4-4z" fill="#fff" stroke="${INK}" stroke-width="2"/>
  <path d="M33 82v10m-5-5h10" stroke="${INK}" stroke-width="2"/>
  <circle cx="31" cy="122" r="9" fill="${MUTED}"/><circle cx="31" cy="150" r="9" fill="${MUTED}"/>
  ${box(88, 120, 204, 52)}${text(102, 142, 'Ask anything', 'font-weight="500" fill-opacity=".6"')}
  ${text(102, 56, 'New Project')}
  ${click(label, [16, 70, 30, 30], [108, 72])}`);

export const antigravityFolder = (label: string): string =>
  window_(`
  ${box(52, 40, 216, 128)}
  ${text(70, 66, 'New Project', 'font-weight="700"')}
  ${box(70, 78, 110, 30)}${text(125, 98, 'Add Folder', 'text-anchor="middle"')}
  ${folderShape(72, 116, 0.42)}${text(104, 132, 'my-game')}
  ${box(188, 126, 66, 30, '#10151a', 15)}
  <text x="221" y="146" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">Create</text>
  ${click(label, [70, 78, 110, 30], [192, 80])}`);

export const openCodeProject = (label: string, target: 'project' | 'local'): string =>
  window_(`
  ${promptBox('Ask anything')}
  ${box(34, 126, 94, 28)}${text(46, 145, 'my-game')}
  <path d="M138 148l8-18" stroke="${INK}" stroke-width="2"/>
  ${box(158, 126, 76, 28)}${text(196, 145, 'Local', 'text-anchor="middle"')}
  ${target === 'project' ? click(label, [34, 126, 94, 28], [50, 172]) : click(label, [158, 126, 76, 28], [176, 172])}`);
