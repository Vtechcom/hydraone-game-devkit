import { readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { portalWarnings } from './listing.js';
import type { Layout } from './page/protocol.js';

/** The `hydraone.json` fields the dev host applies to the game frame and checks requests against. */
export interface DevHostManifest {
  layout: Layout;
  sandbox: string[];
  allow: string[];
  walletPermissions: string[];
  /** What the portal would refuse, though the game runs here. */
  warnings?: string[];
}

export async function loadManifest(file: string): Promise<DevHostManifest> {
  let json: unknown;
  try {
    json = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read ${file}: ${(error as Error).message}`, { cause: error });
  }
  const manifest = parseManifest(json, file);
  return { ...manifest, warnings: await portalWarnings(json as Record<string, unknown>, dirname(file)) };
}

function parseManifest(json: unknown, file: string): DevHostManifest {
  const fail = (what: string) => new Error(`${file}: ${what}. Fix the file and run again.`);
  const strings = (value: unknown, field: string): string[] => {
    if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
      throw fail(`"${field}" must be an array of strings`);
    }
    return value;
  };

  const root = (json ?? {}) as Record<string, unknown>;
  const layout = (root.layout ?? {}) as Record<string, unknown>;
  const { aspect, minWidth, mobile } = layout;
  if (typeof aspect !== 'string' || !/^(fill|[1-9]\d*:[1-9]\d*)$/.test(aspect)) {
    throw fail('"layout.aspect" must be one of 16:9, 4:3, 1:1, 3:4, 9:16 or fill');
  }
  if (typeof minWidth !== 'number' || !(minWidth >= 0)) {
    throw fail('"layout.minWidth" must be a whole number of pixels from 280 to 1920');
  }
  if (typeof mobile !== 'boolean') throw fail('"layout.mobile" must be true or false');
  const sandbox = strings(root.sandbox, 'sandbox');
  // An error, not a warning: without it the game's scripts do not run, so no game ever worked so.
  if (!sandbox.includes('allow-scripts')) throw fail('"sandbox" must contain "allow-scripts"');

  return {
    layout: { aspect, minWidth, mobile },
    sandbox,
    allow: strings(root.allow, 'allow'),
    walletPermissions: strings(root.walletPermissions, 'walletPermissions'),
  };
}
