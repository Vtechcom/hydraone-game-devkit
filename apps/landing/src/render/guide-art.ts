/**
 * Simplified drawings of each app, showing only the control to use. Labels
 * inside the windows are the English ones the apps show. Project names are
 * made up; nothing is copied from anyone's screen.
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
  `<text x="${x}" y="${y}" font-size="12" font-weight="600" fill="#e6e8ec" ${options}>${esc(value)}</text>`;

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

/** The operating system's search box, used to start a terminal. */
export const openTerminal = (label: string): string =>
  window_(`
  ${box(36, 56, 248, 40, '#fff', 20)}
  <circle cx="60" cy="74" r="7" ${stroke()}/><path d="M65 80l6 6" ${stroke()}/>
  ${text(82, 82, 'Terminal', 'font-size="17"')}
  ${box(36, 104, 248, 40, '#e8ebef', 10)}
  <rect x="48" y="112" width="30" height="24" rx="5" fill="${INK}"/>
  <path d="M54 118l6 6-6 6M63 131h9" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
  ${text(90, 129, 'Terminal')}
  ${click(label, [36, 56, 248, 40], [106, 166])}`);

const mono = 'font-family="ui-monospace, Menlo, monospace" font-size="12" font-weight="500"';
const light = (x: number, y: number, value: string, colour = '#cfd3da', extra = ''): string =>
  `<text x="${x}" y="${y}" fill="${colour}" ${mono} ${extra}>${esc(value)}</text>`;

/** OpenCode's first screen in a terminal. */
export const openCodeHome = (label: string): string =>
  window_(
    `
  <text x="160" y="76" text-anchor="middle" fill="#cfd3da" font-family="ui-monospace, Menlo, monospace" font-size="34" font-weight="700">opencode</text>
  <rect x="24" y="96" width="272" height="58" fill="#20242d"/><rect x="24" y="96" width="4" height="58" fill="#b794f6"/>
  ${light(40, 118, 'Ask anything…', '#9aa1ad')}
  ${light(40, 142, 'Build', '#b794f6')}${light(84, 142, '· model')}
  ${light(24, 172, '~/', '#9aa1ad')}${light(296, 172, 'ctrl+p commands', '#9aa1ad', 'text-anchor="end"')}
  <rect x="100" y="182" width="120" height="20" rx="10" fill="#ffd21f"/>
  ${text(160, 196, label, 'text-anchor="middle" font-size="12"')}`,
    '#0e1116',
  );

/** Typing /cd lists the command that changes the folder. */
export const openCodeChangeFolder = (label: string): string =>
  window_(
    `
  <rect x="24" y="40" width="272" height="80" fill="#20242d"/>
  <rect x="24" y="44" width="272" height="20" fill="#333a49"/>
  ${light(36, 58, '/cd', '#fff')}${light(108, 58, 'Change working directory', '#fff')}
  ${light(36, 76, '/editor')}${light(108, 76, 'Open editor', '#9aa1ad')}
  ${light(36, 94, '/diff')}${light(108, 94, 'Open diff viewer', '#9aa1ad')}
  ${light(36, 112, '/reload')}${light(108, 112, 'Reload configuration', '#9aa1ad')}
  <rect x="24" y="124" width="272" height="40" fill="#20242d"/><rect x="24" y="124" width="4" height="40" fill="#b794f6"/>
  ${light(40, 149, '/cd', '#fff')}
  ${click(label, [34, 134, 48, 22], [120, 176], '#ffd21f')}`,
    '#0e1116',
  );
