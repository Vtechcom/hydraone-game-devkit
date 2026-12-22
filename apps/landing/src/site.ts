/**
 * PRODUCTION DOMAIN: not decided yet.
 *
 * Set it here (no trailing slash, for example "https://example.org") when the
 * site gets a host. It drives the canonical link, the `hreflang` alternates and
 * the absolute URLs of the social meta tags. While it is empty those tags are
 * left out or stay relative.
 */
export const SITE_URL: string = '';

export const REPO_URL = 'https://github.com/Vtechcom/hydraone-game-devkit';

/**
 * Where each agent is downloaded. The steps in `content/*.ts` and
 * `render/guide-art.ts` describe the apps as they were on 2026-12-22; check them
 * again when an app changes its layout.
 */
export const OPENCODE_INSTALL = [
  { os: 'macOS, Linux', command: 'curl -fsSL https://opencode.ai/v2/install | bash' },
  { os: 'Windows', command: 'npm install -g @opencode/cli' },
] as const;

export const DOWNLOADS = {
  claude: 'claude.com/download',
  codex: 'chatgpt.com/download',
  antigravity: 'antigravity.google/download',
  opencode: 'opencode.ai/download',
} as const;
