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

/**
 * What the reader types to open their first Hydra head. `start` stays before
 * `--host`: 2.1.0 and newer also take the line without it, 2.0.0 does not.
 */
export const COMMANDS = {
  installHexcore: 'npm install --global @vtechcom/hexcore@2.2.2',
  startHexcore: 'hexcore start --host 127.0.0.1',
  connectHead: 'hydraone head connect',
  /** The optional lessons; needs no Docker and no head. */
  addLearnHydra: 'npx skills add Vtechcom/hydraone-game-devkit --skill learn-hydra',
  /** Upgrades the skill alone, in the folder it was added to. */
  updateSkill: 'npx skills update hydraone-game --project',
  /** Run in the game's folder; puts the free demo online, and later the version that sells. */
  deploy: 'npm run deploy',
  /** Run in the game's folder; asks for the token of HydraOne's head, which goes in no file. */
  storeToken: 'npx wrangler@4.176.2 secret put HYDRA_NODE_TOKEN',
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
