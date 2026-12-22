const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

export const esc = (text: string): string => text.replace(/[&<>"]/g, (char) => ENTITIES[char] ?? char);

export const each = <T>(items: readonly T[], render: (item: T, index: number) => string): string =>
  items.map(render).join('');

export const AGENTS = ['claude', 'codex', 'opencode', 'antigravity'] as const;

export const AGENT_NAMES: Record<(typeof AGENTS)[number], string> = {
  claude: 'Claude Code',
  codex: 'Codex',
  opencode: 'OpenCode',
  antigravity: 'Antigravity',
};
