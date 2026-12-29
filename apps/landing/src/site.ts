/**
 * Public address of the site. It drives the canonical link, the `hreflang`
 * alternates, the sitemap and the URLs of the social meta tags, which crawlers
 * only follow when they are absolute. `SITE_URL` at build time replaces it for a
 * copy of the site at another address.
 */
export const SITE_URL: string = siteUrl(process.env.SITE_URL || 'https://game-devkit.hydraone.app');

function siteUrl(value: string): string {
  const { protocol, origin, pathname } = new URL(value);
  if (protocol !== 'https:' || pathname !== '/') throw new Error(`SITE_URL must be an https address without a path, not "${value}"`);
  return origin;
}

export const REPO_URL = 'https://github.com/Vtechcom/hydraone-game-devkit';

export const NPM_URL = 'https://www.npmjs.com/package/@hydraone-sdk/cli';

/** The skill and the CLI carry one version, so one changelog serves both. */
export const CHANGELOG_URL = `${REPO_URL}/blob/main/packages/cli/CHANGELOG.md`;

/** Where the coming stages of the roadmap are tracked. */
export const MILESTONES_URL = `${REPO_URL}/milestones`;

/** What a reader without an agent may still type. Everything else the agent runs. */
export const COMMANDS = {
  /** Upgrades the skill alone, in the folder it was added to. */
  updateSkill: 'npx skills update hydraone-game --project',
} as const;

/**
 * Where each agent is downloaded. The steps in `content/*.ts` and
 * `render/guide-art.ts` describe the apps as they were on 2026-12-22; check them
 * again when an app changes its layout.
 */
export const DOWNLOADS = {
  claude: 'claude.com/download',
  codex: 'chatgpt.com/download',
  antigravity: 'antigravity.google/download',
  opencode: 'opencode.ai/download',
} as const;
