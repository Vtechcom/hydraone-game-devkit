import { readFile } from 'node:fs/promises';
import type { Layout } from './page/protocol.js';

/** The `hydraone.json` fields the dev host applies to the game frame and checks requests against. */
export interface DevHostManifest {
  layout: Layout;
  sandbox: string[];
  allow: string[];
  walletPermissions: string[];
}

export async function loadManifest(file: string): Promise<DevHostManifest> {
  let json: unknown;
  try {
    json = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read ${file}: ${(error as Error).message}`, { cause: error });
  }
  return parseManifest(json, file);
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
    throw fail('"layout.aspect" must be "fill" or a ratio such as "16:9"');
  }
  if (typeof minWidth !== 'number' || !(minWidth >= 0)) {
    throw fail('"layout.minWidth" must be a number of pixels, 0 or more');
  }
  if (typeof mobile !== 'boolean') throw fail('"layout.mobile" must be true or false');

  return {
    layout: { aspect, minWidth, mobile },
    sandbox: strings(root.sandbox, 'sandbox'),
    allow: strings(root.allow, 'allow'),
    walletPermissions: strings(root.walletPermissions, 'walletPermissions'),
  };
}
