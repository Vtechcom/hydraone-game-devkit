/**
 * Simplified drawings of each app, showing only the control to use. Labels
 * inside the windows are the ones the apps show: English for the agent apps and
 * the Developer Portal, and the page's language for Hexcore, which has both.
 * Project names are made up; nothing is copied from anyone's screen.
 */
import type { Content } from '../content/en.ts';
import { barrier, car, coin, PLAYER, RIVALS } from './art.ts';
import { esc } from './html.ts';

type HexcoreLabels = Content['guide']['head']['ui'];

const INK = '#10151a';
const MUTED = '#dfe3e9';

/**
 * The attributes of `defaults` that `options` does not set. An HTML parser keeps
 * the first of two attributes with one name, so a default must give way.
 */
const unset = (options: string, defaults: Record<string, string>): string =>
  Object.entries(defaults)
    .filter(([name]) => !new RegExp(`(^| )${name}=`).test(options))
    .map(([name, value]) => `${name}="${value}"`)
    .join(' ');

const text = (x: number, y: number, value: string, options = ''): string =>
  `<text x="${x}" y="${y}" ${unset(options, { 'font-size': '14', 'font-weight': '600', fill: INK })} ${options}>${esc(value)}</text>`;

const box = (x: number, y: number, width: number, height: number, fill = '#fff', radius = 8): string =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}" stroke="${INK}" stroke-width="2"/>`;

const line = (x: number, y: number, width: number): string =>
  `<rect x="${x}" y="${y}" width="${width}" height="7" rx="3.5" fill="${MUTED}"/>`;

const chevron = (x: number, y: number): string =>
  `<path d="M${x} ${y}l4 4 4-4" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`;

const folderShape = (x: number, y: number, scale = 1): string =>
  `<g transform="translate(${x} ${y}) scale(${scale})"><path d="M0 6q0-6 6-6h16l7 8h27q6 0 6 6v30q0 6-6 6H6q-6 0-6-6z" fill="#ffd21f" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/></g>`;

const stroke = (): string =>
  `fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;

const smallFolder = (x: number, y: number): string =>
  `<path d="M${x} ${y}h5l2 2h7v9h-14z" ${stroke()}/>`;

const menuRow = (y: number, label: string): string =>
  `<circle cx="22" cy="${y - 4}" r="4" ${stroke()}/>${text(36, y, label, 'font-weight="500" font-size="13"')}`;

const window_ = (body: string, background = '#f4f6f8'): string => `
<svg class="shot" viewBox="0 0 320 210" aria-hidden="true" font-family="Barlow, sans-serif">
  <rect x="2" y="2" width="316" height="206" rx="12" fill="${background}" stroke="${INK}" stroke-width="3"/>
  <path d="M2 28h316" stroke="${INK}" stroke-width="2"/>
  <circle cx="18" cy="15" r="5" fill="#d8232f"/><circle cx="34" cy="15" r="5" fill="#ffd21f"/><circle cx="50" cy="15" r="5" fill="#37e0c2"/>
  ${body}
</svg>`;

/** A dashed ring, for the other control the step presses. */
const also = (x: number, y: number, width: number, height: number): string =>
  `<rect x="${x - 3}" y="${y - 3}" width="${width + 6}" height="${height + 6}" rx="10" fill="none" stroke="#d8232f" stroke-width="3" stroke-dasharray="7 5"/>`;

/** Ring around the control plus a "click here" tag with a pointer toward it. */
const click = (
  label: string,
  ring: [number, number, number, number],
  tag: [number, number],
  pointer = INK,
): string => {
  const [x, y, width, height] = ring;
  const [tx, ty] = tag;
  const tagWidth = Math.max(86, label.length * 8 + 20);
  const fromX = tx + tagWidth / 2;
  const fromY = ty + 13;
  const toX = Math.min(Math.max(fromX, x), x + width);
  const toY = Math.min(Math.max(fromY, y - 3), y + height + 3);
  return `
  <path d="M${fromX} ${fromY}L${toX} ${toY}" stroke="${pointer}" stroke-width="3" stroke-linecap="round"/>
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

/** Claude desktop: two small buttons at the top left, chat and </>. */
export const claudeCodeButton = (label: string): string =>
  window_(`
  <path d="M164 29v178" stroke="${INK}" stroke-width="2"/>
  ${box(10, 40, 18, 16, 'none', 3)}<path d="M16 40v16" stroke="${INK}" stroke-width="2"/>
  <path d="M42 43l-6 5 6 5M54 43l6 5-6 5" ${stroke()}/>
  ${box(70, 36, 80, 28, '#e8ebef', 9)}
  <rect x="111" y="39" width="36" height="22" rx="7" fill="#fff" stroke="${INK}" stroke-width="1.5"/>
  <path d="M91 43c-6 0-10 3-10 7 0 2 1 4 3 5l-1 4 5-2h3c6 0 10-3 10-7s-4-7-10-7z" ${stroke()}/>
  <path d="M122 45l-5 5 5 5M136 45l5 5-5 5M132 43l-6 14" ${stroke()}/>
  <path d="M16 82h12M22 76v12" ${stroke()}/>${text(36, 87, 'New')}
  ${menuRow(105, 'Search')}${menuRow(123, 'Projects')}${menuRow(141, 'Your library')}
  ${menuRow(159, 'Scheduled')}${menuRow(177, 'Plugins')}
  ${box(178, 140, 126, 44)}${line(192, 158, 88)}
  ${click(label, [111, 39, 36, 22], [190, 84])}`);

/** Claude desktop: the folder button under the message box and its menu. */
export const claudeFolderMenu = (label: string): string =>
  window_(`
  ${box(18, 40, 148, 88)}
  ${text(32, 60, 'Copy path', 'font-weight="500"')}
  <rect x="24" y="70" width="136" height="24" rx="6" fill="#e8ebef"/>
  ${text(32, 87, 'Change folder…')}
  ${text(32, 114, 'Add folder…', 'font-weight="500"')}
  ${box(14, 134, 292, 34)}${text(28, 156, 'Type a task', 'font-weight="500" fill-opacity=".55"')}
  <rect x="14" y="176" width="80" height="24" rx="6" fill="#dfe3e9"/>
  ${smallFolder(22, 182)}${line(44, 185, 40)}
  <path d="M112 193h16M115 182h10v8h-10z" ${stroke()}/>${text(134, 193, 'Local')}
  <path d="M196 182v12M196 190q9 0 9-7" ${stroke()}/>${text(214, 193, 'main', 'font-weight="500"')}
  ${also(14, 176, 80, 24)}
  ${click(label, [24, 70, 136, 24], [192, 69])}`);

/** ChatGPT app: the product switcher at the top left. */
export const codexSwitch = (label: string): string =>
  window_(`
  ${box(14, 38, 90, 28, '#e8ebef', 9)}${text(26, 57, 'Codex', 'font-size="16" font-weight="700"')}${chevron(82, 50)}
  ${box(14, 72, 208, 112, '#fff', 14)}
  ${text(30, 96, 'ChatGPT Work')}
  ${text(30, 114, 'Create, learn, and explore', 'font-weight="500" fill-opacity=".55" font-size="12"')}
  ${text(30, 148, 'Codex')}
  ${text(30, 166, 'Build, debug, and ship', 'font-weight="500" fill-opacity=".55" font-size="12"')}
  <path d="M192 150l5 6 9-14" ${stroke()}/>
  ${click(label, [22, 132, 192, 42], [198, 40])}`);

/** ChatGPT app: "Choose project" above the message box, then "New project". */
export const codexProject = (label: string): string =>
  window_(`
  ${box(14, 34, 190, 116, '#fff', 12)}
  ${text(28, 52, 'Search projects', 'font-weight="500" fill-opacity=".55" font-size="12"')}
  ${smallFolder(28, 61)}${line(52, 64, 80)}
  ${smallFolder(28, 76)}${line(52, 79, 62)}
  <path d="M24 93h170" stroke="#dfe3e9" stroke-width="2"/>
  <path d="M30 108h12M36 102v12" ${stroke()}/>${text(52, 113, 'New project', 'font-size="13"')}
  <path d="M31 131l9 9M40 131l-9 9" ${stroke()}/>${text(52, 140, "Don't work in a project", 'font-weight="500" font-size="11"')}
  <path d="M187 136l4 4 6-9" ${stroke()}/>
  <path d="M20 165h16v9H20zM17 177h22" ${stroke()}/>${text(46, 175, 'This computer', 'font-size="12"')}
  <rect x="166" y="157" width="128" height="26" rx="13" fill="#e8ebef"/>
  ${smallFolder(176, 164)}${text(198, 175, 'Choose project', 'font-size="12"')}
  ${box(14, 186, 292, 18, '#fff', 8)}${text(26, 199, 'Do anything', 'font-weight="500" fill-opacity=".55" font-size="11"')}
  ${also(166, 157, 128, 26)}
  ${click(label, [22, 98, 174, 22], [208, 62])}`);

/** ChatGPT app: the "Create project" dialog. */
export const codexCreate = (label: string): string =>
  window_(`
  ${box(20, 36, 280, 164, '#fff', 16)}
  ${text(36, 60, 'Create project', 'font-size="15" font-weight="700"')}
  <path d="M276 48l9 9M285 48l-9 9" ${stroke()}/>
  ${box(36, 70, 248, 28, '#fff', 8)}${smallFolder(46, 78)}<path d="M70 70v28" stroke="#dfe3e9" stroke-width="2"/>
  ${text(80, 89, 'my-game')}
  ${text(36, 114, 'Source folders', 'font-size="12"')}
  <rect x="36" y="119" width="248" height="48" rx="10" fill="none" stroke="#dfe3e9" stroke-width="2"/>
  ${text(160, 133, 'Add a folder on this computer', 'text-anchor="middle" font-weight="500" font-size="11"')}
  <rect x="114" y="142" width="52" height="19" rx="9.5" fill="#e8ebef"/>${text(140, 156, 'Add', 'text-anchor="middle" font-size="12"')}
  ${text(140, 189, 'Cancel', 'text-anchor="middle" font-weight="500" fill-opacity=".55" font-size="12"')}
  <rect x="174" y="173" width="112" height="23" rx="9" fill="${INK}"/>
  <text x="230" y="189" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">Create project</text>
  ${also(174, 173, 112, 23)}
  ${click(label, [114, 142, 52, 19], [192, 139])}`);

/** Text on the dark surfaces that Antigravity uses. */
const pale = (x: number, y: number, value: string, options = ''): string =>
  `<text x="${x}" y="${y}" ${unset(options, { 'font-size': '12', 'font-weight': '600', fill: '#e6e8ec' })} ${options}>${esc(value)}</text>`;

const paleStroke = `fill="none" stroke="#e6e8ec" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;

/** Antigravity: the project picker above the message box, then "New Project". */
export const antigravityProject = (label: string): string =>
  window_(
    `
  <rect x="14" y="34" width="180" height="112" rx="10" fill="#17181d" stroke="#3a3d46"/>
  ${pale(28, 52, 'Search Projects', 'fill-opacity=".55"')}
  <rect x="28" y="63" width="96" height="7" rx="3.5" fill="#3a3d46"/>
  <rect x="28" y="77" width="72" height="7" rx="3.5" fill="#3a3d46"/>
  <path d="M14 92h180M14 126h180" stroke="#3a3d46"/>
  <rect x="20" y="98" width="168" height="23" rx="7" fill="#2c2e36"/>
  <path d="M28 104h5l2 2h7v9h-14z" ${paleStroke}/><path d="M39 111v6m-3-3h6" ${paleStroke}/>
  ${pale(50, 114, 'New Project')}
  <path d="M28 132h5l2 2h7v9h-14zM29 131l13 14" ${paleStroke}/>${pale(50, 141, 'No Project', 'font-weight="500"')}
  ${pale(20, 168, 'This Computer', 'font-weight="500"')}
  <rect x="124" y="154" width="112" height="22" rx="11" fill="#2c2e36"/>${pale(136, 169, 'No Project', 'font-weight="500"')}
  <path d="M214 163l4 4 4-4" ${paleStroke}/>
  <rect x="14" y="180" width="292" height="22" rx="9" fill="#1d1f26" stroke="#3a3d46"/>
  ${pale(26, 195, 'Ask anything', 'fill-opacity=".55" font-weight="500"')}
  ${also(124, 154, 112, 22)}
  ${click(label, [20, 98, 168, 23], [206, 66], '#ffd21f')}`,
    '#0e1116',
  );

/** Antigravity: the "Create Project" dialog with the folder added. */
export const antigravityFolder = (label: string): string =>
  window_(
    `
  <rect x="20" y="36" width="280" height="164" rx="14" fill="#17181d" stroke="#3a3d46"/>
  ${pale(34, 58, 'Create Project', 'font-size="14" font-weight="700"')}
  <path d="M276 46l9 9M285 46l-9 9" ${paleStroke}/>
  <rect x="34" y="68" width="252" height="26" rx="13" fill="none" stroke="#3a3d46"/>
  <rect x="37" y="71" width="122" height="20" rx="10" fill="#2c2e36"/>
  ${pale(98, 85, 'This Computer', 'text-anchor="middle"')}
  ${pale(222, 85, 'Remote', 'text-anchor="middle" fill-opacity=".6" font-weight="500"')}
  ${pale(34, 110, 'Select Folder(s)', 'font-weight="500"')}
  <rect x="34" y="116" width="252" height="48" rx="9" fill="#23252d" stroke="#3a3d46"/>
  <path d="M44 124h5l2 2h7v9h-14z" ${paleStroke}/>${pale(66, 135, 'my-game/')}
  <path d="M266 126l8 8M274 126l-8 8" ${paleStroke}/><path d="M34 141h252" stroke="#3a3d46"/>
  ${pale(160, 157, '+  Add Folder', 'text-anchor="middle"')}
  <rect x="234" y="172" width="52" height="22" rx="11" fill="#3f6fd8"/>
  ${pale(260, 187, 'Next', 'text-anchor="middle" font-weight="700"')}
  ${also(234, 172, 52, 22)}
  ${click(label, [110, 144, 100, 17], [62, 172], '#ffd21f')}`,
    '#0e1116',
  );

const openCodeChip = (x: number, initial: string, name: string): string => `
  <rect x="${x}" y="178" width="17" height="17" rx="4" fill="#3a3d46"/>
  ${pale(x + 8.5, 191, initial, 'text-anchor="middle" font-size="11"')}
  ${pale(x + 24, 191, name)}
  <path d="M${x + 32 + name.length * 7.2} 185l4 4 4-4" ${paleStroke}/>`;

/** OpenCode Desktop: the project menu under the message box, then "Add project". */
export const openCodeAddProject = (label: string): string =>
  window_(
    `
  <rect x="14" y="36" width="292" height="126" rx="10" fill="#1b1c20" stroke="#3a3d46"/>
  ${pale(30, 56, 'Search projects', 'fill-opacity=".55" font-weight="500"')}
  <path d="M14 66h292M14 126h292" stroke="#3a3d46"/>
  <rect x="26" y="75" width="17" height="17" rx="4" fill="#3a3d46"/>${pale(34.5, 88, 'D', 'text-anchor="middle" font-size="11"')}
  ${pale(52, 88, 'Default Project')}
  <path d="M27 104h14M27 109h14M27 114h14" ${paleStroke}/>${pale(52, 113, 'Other projects', 'font-weight="500"')}
  <path d="M286 105l4 4-4 4" ${paleStroke}/>
  <rect x="20" y="132" width="280" height="24" rx="7" fill="#2c2e36"/>
  <path d="M28 144h12M34 138v12" ${paleStroke}/>${pale(52, 149, 'Add project')}
  ${openCodeChip(22, 'D', 'Default Project')}
  ${also(18, 175, 138, 23)}
  ${click(label, [20, 132, 280, 24], [196, 174], '#ffd21f')}`,
    '#121214',
  );

/** OpenCode Desktop: the chosen folder's name under the message box. */
export const openCodeReady = (): string =>
  window_(
    `
  <text x="160" y="80" text-anchor="middle" fill="#3a3d46" font-family="ui-monospace, Menlo, monospace" font-size="36" font-weight="700">opencode</text>
  <rect x="14" y="98" width="292" height="66" rx="11" fill="#232327" stroke="#3a3d46"/>
  ${pale(28, 122, 'Ask anything, / for commands', 'fill-opacity=".55" font-weight="500"')}
  <path d="M28 146h11M33.5 140.5v11" ${paleStroke}/>${pale(52, 151, 'Build', 'font-weight="500"')}
  <path d="M84 144l4 4 4-4" ${paleStroke}/>
  <rect x="268" y="135" width="26" height="22" rx="6" fill="#8b8d94"/><path d="M281 152v-12m-5 5l5-5 5 5" fill="none" stroke="#121214" stroke-width="2"/>
  ${openCodeChip(22, 'M', 'my-game')}
  <rect x="17" y="174" width="102" height="25" rx="9" fill="none" stroke="#ffd21f" stroke-width="3"/>`,
    '#121214',
  );

/** The spec the agent writes before any code: the files of `docs/game-specs/`, approved by the reader. */
export const specFolder = (approved: string): string => {
  const file = (name: string, index: number): string => {
    const y = 36 + index * 24;
    return `<path d="M30 ${y}h9l4 4v12H30z" ${stroke()}/>${text(54, y + 13, name, 'font-family="ui-monospace, Menlo, monospace" font-size="12"')}`;
  };
  const files = ['README.md', 'spec-gameplay-v1.md', 'spec-economy-v1.md', 'spec-screens-v1.md', 'plan-build-v1.md'];
  const width = approved.length * 8 + 44;
  const left = 304 - width;
  return window_(`
  ${text(160, 20, 'docs/game-specs/', 'text-anchor="middle" font-size="12" font-weight="700"')}
  ${files.map(file).join('')}
  <rect x="${left}" y="164" width="${width}" height="34" rx="17" fill="#dcfce7" stroke="${HEXCORE_GREEN}" stroke-width="3"/>
  <path d="M${left + 14} 181l6 6 11-13" fill="none" stroke="${HEXCORE_GREEN}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  ${text(left + 38, 186, approved, 'font-size="14" font-weight="700"')}`);
};

/* Opening the first Hydra head by hand: Hexcore 2.2.2 in the browser. */

const mono = (x: number, y: number, value: string, options = ''): string =>
  `<text x="${x}" y="${y}" ${unset(options, { 'font-family': 'ui-monospace, Menlo, monospace', 'font-size': '11', fill: '#e6e8ec' })} ${options}>${esc(value)}</text>`;

/** The green of Hexcore's buttons, darkened so that white text reads on it. */
const HEXCORE_GREEN = '#17753a';

const button = (x: number, y: number, width: number, label: string): string => `
  <rect x="${x}" y="${y}" width="${width}" height="26" rx="6" fill="${HEXCORE_GREEN}"/>
  <text x="${x + width / 2}" y="${y + 17}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">${esc(label)}</text>`;

const pill = (x: number, y: number, width: number, label: string, fill = '#e8ebef'): string =>
  `<rect x="${x}" y="${y}" width="${width}" height="18" rx="9" fill="${fill}"/>${text(x + width / 2, y + 13, label, 'text-anchor="middle" font-size="11"')}`;

/** One label on several lines, as Hexcore wraps it. */
const stack = (x: number, y: number, lines: readonly string[], options: string, gap = 15): string =>
  lines.map((value, index) => text(x, y + index * gap, value, options)).join('');

/** Hexcore's first screen, behind the one-time link: a password, then the button that finishes. */
export const hexcoreSetup = (label: string, ui: HexcoreLabels): string =>
  window_(`
  ${box(30, 34, 260, 22, '#fff', 11)}
  ${text(160, 50, 'localhost:4000/setup?token=…', 'text-anchor="middle" font-size="12" font-weight="500"')}
  ${text(60, 82, ui.password, 'font-size="13"')}
  ${box(60, 90, 200, 28, '#fff', 6)}
  <path d="M74 104h0M86 104h0M98 104h0M110 104h0M122 104h0M134 104h0" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
  ${button(60, 130, 200, ui.finishSetup)}
  ${also(60, 90, 200, 28)}
  ${click(label, [60, 130, 200, 26], [180, 171])}`);

/** The create form: a name typed in, and the purpose Hexcore chose already. */
export const hexcoreCreate = (label: string, ui: HexcoreLabels): string =>
  window_(`
  ${text(16, 47, ui.name, 'font-size="13"')}
  ${box(16, 53, 288, 26, '#fff', 6)}${text(26, 71, 'my-game', 'font-weight="500" font-size="13"')}
  ${text(16, 98, ui.purpose, 'font-size="13"')}
  <rect x="16" y="105" width="140" height="48" rx="8" fill="#fff" stroke="${HEXCORE_GREEN}" stroke-width="3"/>
  ${stack(26, 125, ui.tryHere, 'font-size="12"')}
  <rect x="164" y="105" width="140" height="48" rx="8" fill="none" stroke="${MUTED}" stroke-width="2"/>
  ${stack(174, 125, ui.cardano, 'font-size="12" font-weight="500" fill-opacity=".55"')}
  ${button(200, 169, 104, ui.createHead)}
  ${also(16, 53, 288, 26)}
  ${click(label, [200, 169, 104, 26], [66, 169])}`);

/** The open head: what to do next on the left, "Connect your app" on the right. */
export const hexcoreOpen = (label: string, ui: HexcoreLabels): string =>
  window_(`
  ${text(16, 53, 'my-game', 'font-size="16" font-weight="700"')}
  ${pill(92, 40, 72, ui.running, '#dcfce7')}${pill(170, 40, 46, 'Open', '#dcfce7')}
  ${box(14, 66, 292, 108, '#fff', 10)}
  <path d="M24 67h116v106H24q-9 0-9-9V76q0-9 9-9z" fill="#ecfdf3"/>
  ${stack(24, 98, ui.openNext, 'font-size="11"', 16)}
  <rect x="148" y="74" width="150" height="40" rx="7" fill="#fff" stroke="${MUTED}" stroke-width="2"/>
  <path d="M158 88l5 5-5 5M166 100h7" ${stroke()}/>
  ${text(184, 93, ui.console, 'font-size="12"')}${line(184, 100, 76)}
  <rect x="148" y="120" width="150" height="48" rx="7" fill="#dcfce7" stroke="${HEXCORE_GREEN}" stroke-width="2"/>
  <rect x="155" y="133" width="22" height="22" rx="6" fill="${HEXCORE_GREEN}"/>
  <path d="M163 137v4M169 137v4M161 141h10v2q0 5-5 5t-5-5zM166 148v3" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  ${stack(184, 141, ui.connectApp, 'font-size="12" font-weight="700"')}
  <path d="M287 140l4 4-4 4" ${stroke()}/>
  ${click(label, [148, 120, 150, 48], [112, 178])}`);

/** The node's drawer, which "Connect your app" opens on its Connect tab. */
export const hexcoreToken = (label: string, ui: HexcoreLabels): string =>
  window_(`
  ${box(14, 36, 292, 28, '#e8ebef', 8)}
  ${text(30, 55, ui.console, 'font-weight="500" font-size="12"')}
  ${text(122, 55, ui.resources, 'font-weight="500" font-size="12"')}
  <rect x="210" y="40" width="92" height="20" rx="6" fill="#fff" stroke="${INK}" stroke-width="1.5"/>
  ${text(256, 54, ui.connect, 'text-anchor="middle" font-size="12"')}
  ${text(16, 88, ui.accessToken, 'font-size="13"')}
  ${box(16, 96, 148, 26, '#fff', 6)}${line(28, 106, 70)}
  ${button(172, 96, 134, ui.createToken)}
  ${text(16, 148, ui.wsUrl, 'font-size="13"')}
  ${box(16, 156, 160, 24, '#fff', 6)}
  <text x="24" y="172" font-family="ui-monospace, Menlo, monospace" font-size="11" fill="${INK}">ws://localhost:4000/…</text>
  <path d="M188 164h9v11h-9zM185 171h-1v-11h9v1" ${stroke()}/>
  ${also(181, 157, 22, 22)}
  ${click(label, [172, 96, 134, 26], [208, 148])}`);

/* From the computer to HydraOne: the game, a sign-up, the address, the demo, the release. */

/**
 * The sample game, small: three lanes, the reader's car, coins and a barrier.
 * `clear` leaves the middle to whatever a drawing puts over the road.
 */
const lanes = (x: number, y: number, width: number, height: number, clear = false): string => {
  const at = (lane: number): number => x + (width / 3) * (lane + 0.5);
  return `
  <rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#1f2745"/>
  <path d="M${x} ${y}v${height}M${x + width} ${y}v${height}" stroke="#ffb12e" stroke-width="4"/>
  <path d="M${x + width / 3} ${y}v${height}M${x + (width / 3) * 2} ${y}v${height}" stroke="#e8f0ff" stroke-opacity=".6" stroke-width="2" stroke-dasharray="10 12"/>
  <g transform="translate(${at(1)} ${y + height - 32}) rotate(-90) scale(.66)">${car(PLAYER)}</g>
  <g transform="translate(${at(2)} ${y + 28}) rotate(90) scale(.56)">${car(RIVALS[1])}</g>
  <g transform="translate(${at(1)} ${y + 24})">${coin(9)}</g>
  ${clear || height < 130 ? '' : `<g transform="translate(${at(1)} ${y + 46})">${coin(9)}</g>`}
  ${clear ? '' : `<g transform="translate(${at(0)} ${y + height / 2})">${barrier(width / 3 - 10, 12)}</g>`}`;
};

const tag = (x: number, y: number, label: string, fill = '#ffd21f'): string => {
  const width = label.length * 7.4 + 24;
  return `<rect x="${x - width / 2}" y="${y}" width="${width}" height="26" rx="13" fill="${fill}" stroke="${INK}" stroke-width="2.5"/>${text(x, y + 18, label, 'text-anchor="middle"')}`;
};

/** A laptop with the game running on it: the one drawing that is not a window. */
export const myComputer = (): string => `
<svg class="shot" viewBox="0 0 320 210" aria-hidden="true">
  <rect x="46" y="8" width="228" height="170" rx="14" fill="#f4f6f8" stroke="${INK}" stroke-width="3"/>
  <rect x="58" y="20" width="204" height="146" rx="6" fill="#0a0f24"/>
  ${lanes(96, 20, 128, 146)}
  <path d="M14 178h292v6q0 16-16 16H30q-16 0-16-16z" fill="#dfe3e9" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M134 178q2 9 12 9h28q10 0 12-9" fill="none" stroke="${INK}" stroke-width="2.5"/>
</svg>`;

/** Cloudflare's sign-up page, as its documentation names the fields. */
export const cloudflareSignUp = (label: string): string => {
  const field = (y: number, name: string, value: string): string =>
    `${text(70, y, name, 'font-size="12"')}${box(70, y + 6, 180, 24, '#fff', 6)}${value}`;
  return window_(`
  ${box(46, 34, 228, 22, '#fff', 11)}${text(160, 50, 'dash.cloudflare.com/sign-up', 'text-anchor="middle" font-size="12" font-weight="500"')}
  ${field(72, 'Email', line(80, 86, 100))}
  ${field(120, 'Password', `<path d="M82 138h0M94 138h0M106 138h0M118 138h0M130 138h0M142 138h0" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`)}
  <rect x="56" y="164" width="124" height="28" rx="14" fill="${INK}"/>
  <text x="118" y="183" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">Create Account</text>
  ${click(label, [56, 164, 124, 28], [198, 165])}`);
};

/**
 * The two names in the address of a game: the Worker's and the account's. Each
 * part is set to a fixed width, so its mark sits under it in every font.
 */
export const gameAddress = (labels: Pick<Content['road']['address'], 'game' | 'account' | 'same'>): string => {
  const unit = 7.5;
  let x = 21;
  const part = (value: string, fill = '', options = ''): { svg: string; middle: number } => {
    const width = value.length * unit;
    const mark = fill ? `<rect x="${x - 1}" y="93" width="${width + 2}" height="22" rx="5" fill="${fill}"/>` : '';
    const svg = `${mark}<text x="${x}" y="109" font-family="ui-monospace, Menlo, monospace" font-size="12.5" font-weight="700" fill="${INK}" textLength="${width}" lengthAdjust="spacingAndGlyphs" ${options}>${value}</text>`;
    const middle = x + width / 2;
    x += width;
    return { svg, middle };
  };
  const scheme = part('https://', '', 'fill-opacity=".7"');
  const game = part('my-game', '#ffd21f');
  const dot = part('.');
  const account = part('my-studio', PLAYER);
  const host = part('.workers.dev');
  const pointer = (at: number, from: number, to: number): string =>
    `<path d="M${at} ${from}V${to}" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
  return window_(`
  ${box(10, 88, 300, 32, '#fff', 16)}
  ${scheme.svg}${game.svg}${dot.svg}${account.svg}${host.svg}
  ${pointer(game.middle, 66, 90)}${tag(game.middle, 40, labels.game)}
  ${pointer(account.middle, 118, 142)}${tag(account.middle, 142, labels.account, PLAYER)}
  ${text(160, 192, labels.same, 'text-anchor="middle" font-size="13"')}`);
};

/** The demo at its address: what a visitor sees and presses. */
export const sharedDemo = (label: string): string =>
  window_(`
  ${box(30, 34, 260, 22, '#fff', 11)}${text(160, 50, 'my-game.my-studio.workers.dev', 'text-anchor="middle" font-size="12" font-weight="500"')}
  <rect x="14" y="64" width="292" height="136" rx="8" fill="#0a0f24"/>
  ${lanes(96, 64, 128, 136, true)}
  <rect x="104" y="118" width="112" height="34" rx="17" fill="#ffd21f"/>
  ${text(160, 141, 'Try it', 'text-anchor="middle" font-size="16" font-weight="700"')}
  ${click(label, [104, 118, 112, 34], [196, 170], '#fff')}`);

/** The form of a release in the Developer Portal: the fields to read over, and its two buttons. */
export const releaseForm = (label: string): string => {
  const field = (y: number, label_: string, value: string): string =>
    `${text(16, y + 15, label_, 'font-size="12"')}${box(92, y, 212, 21, '#fff', 5)}${text(99, y + 15, value, 'font-size="11" font-weight="500"')}`;
  return window_(`
  ${text(160, 20, 'Developer Portal', 'text-anchor="middle" font-size="12" font-weight="700"')}
  ${field(36, 'Version', '0.1.0')}
  ${field(62, 'Entry URL', 'https://my-game.my-studio.workers.dev/')}
  ${field(88, 'Name', 'My game')}
  ${field(114, 'Banner URL', '…my-studio.workers.dev/banner.png')}
  ${box(16, 144, 76, 28, '#fff', 14)}${text(54, 163, 'Save', 'text-anchor="middle" font-size="12"')}
  <rect x="158" y="144" width="146" height="28" rx="14" fill="${INK}"/>
  <text x="231" y="163" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">Submit for review</text>
  ${click(label, [158, 144, 146, 28], [48, 178])}`);
};

/* Selling through HydraOne's shared head: the portal, the token, the settings, the deploy and the first deposit. */

const name = (x: number, y: number, value: string): string =>
  `<text x="${x}" y="${y}" font-family="ui-monospace, Menlo, monospace" font-size="10.5" font-weight="700" fill="${INK}">${value}</text>`;

/**
 * The studio's page "Hydra head" of the Developer Portal: its button, the three
 * values it shows and the switch of a game. No value is drawn.
 */
export const portalHead = (label: string, once: string): string => {
  const onceWidth = once.length * 6 + 16;
  const hidden = `<path d="M148 143h0M158 143h0M168 143h0M178 143h0" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`;
  return window_(`
  ${text(160, 20, 'Developer Portal', 'text-anchor="middle" font-size="12" font-weight="700"')}
  ${text(16, 49, 'Hydra head', 'font-size="15" font-weight="700"')}
  <rect x="16" y="58" width="180" height="26" rx="13" fill="${INK}"/>
  <text x="106" y="75" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">Use HydraOne's Hydra head</text>
  ${name(16, 105, 'HYDRA_NODE_URL')}${box(136, 92, 168, 19, '#fff', 5)}${line(146, 98, 110)}
  ${name(16, 126, 'BATCHER_URL')}${box(136, 113, 168, 19, '#fff', 5)}${line(146, 119, 86)}
  ${name(16, 147, 'HYDRA_NODE_TOKEN')}${box(136, 134, 162 - onceWidth, 19, '#fff', 5)}${hidden}
  ${pill(304 - onceWidth, 134, onceWidth, once, '#ffd21f')}
  <path d="M14 163h292" stroke="${MUTED}" stroke-width="2"/>
  ${text(16, 187, 'Allow deposits and withdrawals', 'font-size="13"')}
  <rect x="254" y="172" width="44" height="22" rx="11" fill="${HEXCORE_GREEN}"/><circle cx="287" cy="183" r="8" fill="#fff"/>
  ${also(254, 172, 44, 22)}
  ${click(label, [16, 58, 180, 26], [214, 58])}`);
};

/** The `vars` of `wrangler.jsonc`, with placeholders in place of every address. */
export const settingsFile = (fromPortal: string): string => {
  const row = (y: number, key: string, value: string, x = 30): string =>
    mono(x, y, `"${key}": `) +
    mono(x + (key.length + 4) * 6.6, y, `"${value}",`, `fill="#ffd21f" textLength="${(value.length + 3) * 6.6}" lengthAdjust="spacingAndGlyphs"`);
  return window_(
    `
  ${pale(160, 20, 'wrangler.jsonc', 'text-anchor="middle"')}
  ${mono(16, 54, '"vars": {')}
  ${row(80, 'PAYMENTS', '')}
  ${row(106, 'HYDRA_NODE_URL', fromPortal)}
  ${row(132, 'BATCHER_URL', fromPortal)}
  ${row(158, 'STUDIO_ADDRESS', 'addr_test1…')}
  ${mono(16, 184, '}')}`,
    '#121214',
  );
};

/** The game's folder with `.secrets/`, where the agent keeps the token, outside git. */
export const secretsFolder = (outside: string): string => {
  const width = outside.length * 6 + 18;
  return window_(`
  ${text(160, 20, 'my-game', 'text-anchor="middle" font-size="12" font-weight="700"')}
  ${smallFolder(24, 42)}${text(46, 52, 'src/', 'font-weight="500" font-size="13"')}
  ${text(46, 78, 'hydraone.json', 'font-weight="500" font-size="13"')}
  ${box(16, 90, 288, 104, '#fff', 10)}
  ${smallFolder(28, 102)}${text(50, 112, '.secrets/', 'font-size="14" font-weight="700"')}
  ${pill(292 - width, 98, width, outside, '#ffd21f')}
  <path d="M34 122v40h14" ${stroke()}/>
  ${text(56, 148, 'HYDRA_NODE_TOKEN', 'font-family="ui-monospace, Menlo, monospace" font-size="11"')}
  <path d="M58 170h0M70 170h0M82 170h0M94 170h0M106 170h0M118 170h0" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
  <rect x="267" y="152" width="22" height="18" rx="4" fill="${INK}"/><path d="M272 152v-4a6 6 0 0 1 12 0v4" ${stroke()}/>`);
};

/** The agent's chat: the summary of `npm run deploy`, its question and the reader's yes. */
export const sellingSummary = (label: string, chat: { ask: string; yes: string }): string =>
  window_(`
  <rect x="14" y="36" width="292" height="106" rx="12" fill="#121214"/>
  ${mono(26, 56, 'Ready to put the game online:', 'fill-opacity=".65"')}
  ${mono(26, 82, 'Selling:')}${mono(92, 82, 'ON (test ADA through', 'fill="#ffd21f"')}
  ${mono(92, 98, 'your Hydra head)', 'fill="#ffd21f"')}
  ${mono(26, 124, 'Deposits: through <BATCHER_URL>', 'fill-opacity=".65"')}
  ${text(16, 189, chat.ask, 'font-size="13"')}
  <rect x="220" y="170" width="86" height="28" rx="14" fill="#ffd21f" stroke="${INK}" stroke-width="2"/>
  ${text(263, 189, chat.yes, 'text-anchor="middle" font-size="13"')}
  ${click(label, [20, 68, 210, 36], [60, 147])}`);

/**
 * The published game with the player's balance open: the button of the balance,
 * then Deposit and Withdraw, under the names the template gives them.
 */
export const tryDeposit = (label: string): string =>
  window_(`
  ${text(160, 20, 'HydraOne', 'text-anchor="middle" font-size="12" font-weight="700"')}
  ${box(30, 34, 260, 22, '#fff', 11)}
  ${text(160, 50, 'beta.hydraone.app/games/my-game', 'text-anchor="middle" font-size="12" font-weight="500"')}
  <rect x="14" y="62" width="292" height="138" rx="8" fill="#0a0f24"/>
  <rect x="194" y="68" width="104" height="22" rx="11" fill="#2a3154" stroke="#7d87ad"/>
  <text x="246" y="83" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">Balance ± 0 ADA</text>
  ${box(52, 100, 216, 92, '#fff', 12)}
  ${text(66, 121, 'Your test ADA', 'font-size="13" font-weight="700"')}
  ${text(66, 141, 'Balance in the game: 0 ADA', 'font-size="11" font-weight="500"')}
  <rect x="66" y="152" width="90" height="28" rx="14" fill="#ffd21f" stroke="${INK}" stroke-width="2"/>
  ${text(111, 171, 'Deposit', 'text-anchor="middle" font-size="13"')}
  <rect x="164" y="152" width="90" height="28" rx="14" fill="#fff" stroke="${INK}" stroke-width="2"/>
  ${text(209, 171, 'Withdraw', 'text-anchor="middle" font-size="13"')}
  ${also(66, 152, 90, 28)}
  ${click(label, [194, 68, 104, 22], [66, 66], '#fff')}`);
