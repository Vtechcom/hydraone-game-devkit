/**
 * Icons from Iconify's JSON sets, inlined while the page is rendered: nothing is
 * requested at run time. Only build-time modules may import this file, or the
 * whole sets would end up in the browser bundle.
 *
 * ph: Phosphor, MIT. logos: SVG Logos, CC0; the marks stay their owners'.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

interface IconSet {
  width?: number;
  height?: number;
  icons: Record<string, { body: string; width?: number; height?: number }>;
}

const require = createRequire(import.meta.url);
const load = (prefix: string): IconSet =>
  JSON.parse(readFileSync(require.resolve(`@iconify-json/${prefix}/icons.json`), 'utf8')) as IconSet;

const sets = { ph: load('ph'), logos: load('logos') };

export type IconName = `${keyof typeof sets}:${string}`;

let copies = 0;

export const icon = (name: IconName, className = 'icon'): string => {
  const [prefix, id] = name.split(':') as [keyof typeof sets, string];
  const set = sets[prefix];
  const data = set.icons[id];
  if (!data) throw new Error(`Unknown icon: ${name}`);
  // Some logos define gradients by id; each copy on the page needs its own.
  const suffix = `-${++copies}`;
  const body = data.body
    .replace(/\bid="([^"]+)"/g, `id="$1${suffix}"`)
    .replace(/url\(#([^)]+)\)/g, `url(#$1${suffix})`)
    .replace(/href="#([^"]+)"/g, `href="#$1${suffix}"`);
  const width = data.width ?? set.width ?? 16;
  const height = data.height ?? set.height ?? 16;
  return `<svg class="${className}" viewBox="0 0 ${width} ${height}" fill="currentColor" aria-hidden="true">${body}</svg>`;
};

export const AGENT_LOGOS = {
  claude: 'logos:claude-icon',
  codex: 'logos:codex',
  opencode: 'logos:opencode-icon',
  antigravity: 'logos:antigravity',
} as const;

/** An agent's own mark on a white disc, so it reads on every background. */
export const agentLogo = (id: keyof typeof AGENT_LOGOS): string =>
  `<span class="logo">${icon(AGENT_LOGOS[id])}</span>`;
