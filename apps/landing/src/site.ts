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
 * Where each agent's desktop app is downloaded. The click-by-click steps in
 * `content/*.ts` and `render/guide-art.ts` follow the vendors' own docs as read
 * on 2026-12-22; check them again when an app changes its layout.
 */
export const DOWNLOADS = {
  claude: 'claude.com/download',
  codex: 'chatgpt.com/download',
  antigravity: 'antigravity.google/download',
  opencode: 'opencode.ai/download',
} as const;
