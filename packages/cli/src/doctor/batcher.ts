// The check of BATCHER_URL: the deposit service answers, is on preprod, and serves the head the game
// is configured with. It runs only where BATCHER_URL is set, in the environment or in the
// wrangler.jsonc of the directory.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import type { Check } from './checks.js';

const TIMEOUT_MS = 10_000;
/** A game on Cloudflare connects to its head only when it is opened, which takes a moment. */
const HEAD_ATTEMPTS = 10;

interface Settings {
  batcherUrl: string;
  nodeUrl: string | undefined;
  nodeToken: string | undefined;
  /** The address of the deployed game. */
  publicOrigin: string | undefined;
}

export interface BatcherCheckOptions {
  env: NodeJS.ProcessEnv;
  directory: string;
  /** The id of the head behind a node. */
  headIdOf?: (nodeUrl: string, nodeToken: string) => Promise<string>;
  /** Between two questions to the game. */
  retryMs?: number;
}

/** Nothing where no deposit service is configured. */
export async function checkBatcher(options: BatcherCheckOptions): Promise<Check | undefined> {
  const settings = await readSettings(options);
  if (!settings) return undefined;
  const { batcherUrl } = settings;
  const fail = (message: string, fix: string): Check => ({ name: 'batcher', status: 'fail', message, fix });

  const info = await getJson<{ network?: unknown; headId?: unknown }>(`${batcherUrl}/v1/info`);
  if (typeof info?.headId !== 'string') {
    return fail(
      `${batcherUrl}/v1/info does not answer as a deposit service.`,
      'Check BATCHER_URL, or leave it empty to do without Deposit and Withdraw.',
    );
  }
  if (info.network !== 'preprod') {
    return fail('The deposit service is not on the preprod test network.', 'Set BATCHER_URL to a preprod service.');
  }

  const headId = await configuredHead(settings, options);
  if (headId === undefined) {
    return {
      name: 'batcher',
      status: 'warn',
      message: 'The deposit service answers on preprod, but the head of the game could not be read to compare.',
      fix: 'Set HYDRA_NODE_URL and HYDRA_NODE_TOKEN, or PUBLIC_ORIGIN in wrangler.jsonc of a deployed game.',
    };
  }
  if (headId !== info.headId) {
    return fail(
      'The deposit service serves another head than the one the game uses.',
      'Set BATCHER_URL to the service of this head, or HYDRA_NODE_URL to the head of this service.',
    );
  }
  return { name: 'batcher', status: 'ok', message: 'The deposit service serves the head of the game, on preprod.' };
}

/** The head of the node, or else the one the deployed game reports. */
async function configuredHead(settings: Settings, options: BatcherCheckOptions): Promise<string | undefined> {
  const { nodeUrl, nodeToken, publicOrigin } = settings;
  const { headIdOf = askNode, retryMs = 2_000 } = options;
  if (nodeUrl && nodeToken) return headIdOf(nodeUrl, nodeToken).catch(() => undefined);
  if (!publicOrigin) return undefined;
  for (let attempt = 0; attempt < HEAD_ATTEMPTS; attempt++) {
    // Opening the game makes it connect to its head; /healthz alone wakes nothing.
    await getJson(`${publicOrigin}/api/catalog`);
    const health = await getJson<{ head?: { id?: unknown } }>(`${publicOrigin}/healthz`);
    if (typeof health?.head?.id === 'string') return health.head.id;
    if (!health) return undefined;
    await sleep(retryMs);
  }
  return undefined;
}

async function askNode(nodeUrl: string, nodeToken: string): Promise<string> {
  // Loaded only now: the libraries are heavy, and doctor has to load on any machine.
  const { createBridge, openHeadId } = await import('../hydra/node.js');
  return openHeadId(createBridge({ headId: 0, nodeUrl, nodeToken, nodeSigningKeyPath: '' }));
}

async function readSettings({ env, directory }: BatcherCheckOptions): Promise<Settings | undefined> {
  const vars = await wranglerVars(directory);
  const read = (name: string): string | undefined => {
    const value = env[name]?.trim() || vars[name];
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
  };
  // A game that sells nothing offers no deposits either.
  const batcherUrl = read('PAYMENTS') === 'off' ? undefined : read('BATCHER_URL');
  if (!batcherUrl) return undefined;
  return {
    batcherUrl: batcherUrl.replace(/\/+$/, ''),
    nodeUrl: read('HYDRA_NODE_URL'),
    nodeToken: read('HYDRA_NODE_TOKEN'),
    publicOrigin: read('PUBLIC_ORIGIN'),
  };
}

/** The "vars" of the wrangler.jsonc of the game in `directory`, or none. */
async function wranglerVars(directory: string): Promise<Record<string, unknown>> {
  try {
    const text = await readFile(join(directory, 'wrangler.jsonc'), 'utf8');
    // Strings are matched whole, so that "//" inside one is no comment; then the trailing commas.
    const json = text
      .replace(/("(?:\\.|[^"\\\n])*")|\/\/.*|\/\*[\s\S]*?\*\//g, (_, string?: string) => string ?? '')
      .replace(/("(?:\\.|[^"\\\n])*")|,(?=\s*[}\]])/g, (_, string?: string) => string ?? '');
    return (JSON.parse(json) as { vars?: Record<string, unknown> }).vars ?? {};
  } catch {
    return {};
  }
}

async function getJson<T>(url: string): Promise<T | undefined> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.ok) return (await response.json()) as T;
    await response.body?.cancel();
  } catch {
    // Not reachable, or not JSON.
  }
  return undefined;
}
