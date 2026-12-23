import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { CliError } from '../cli.js';
import { generateSigningKey, walletFromEnvelope } from './keys.js';
import type { DevWallet, HeadConnection } from './types.js';

/** Two test players, so that PVP can be tried on one machine, and the revenue wallet. */
export const WALLET_NAMES = ['player', 'player2', 'revenue'] as const;

export type DevWallets = Record<(typeof WALLET_NAMES)[number], DevWallet>;

const STATE_DIR = '.hydraone';

/** Loads the project's test wallets, or `undefined` when they have not been created. */
export async function loadWallets(projectDir: string): Promise<DevWallets | undefined> {
  const path = join(projectDir, STATE_DIR, 'wallets.json');
  const stored = await readJson(path);
  if (stored === undefined) return undefined;
  const keys = (stored ?? {}) as Record<string, unknown>;
  try {
    return byName((name) => walletFromEnvelope(keys[name]));
  } catch {
    throw new CliError(`${path} is damaged.`, 'Restore it, or delete it and run "hydraone wallet new".');
  }
}

/** Creates the project's test wallets. Existing wallets are returned untouched. */
export async function createWallets(
  projectDir: string,
): Promise<{ wallets: DevWallets; created: boolean }> {
  const dir = join(projectDir, STATE_DIR);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  // Keeps the directory out of git even when the project's .gitignore does not list it.
  await writeNew(join(dir, '.gitignore'), '*\n');

  const keys = byName(() => generateSigningKey());
  const created = await writeNew(join(dir, 'wallets.json'), `${JSON.stringify(keys, null, 2)}\n`);
  return { wallets: (await loadWallets(projectDir))!, created };
}

/** Reads `.hydraone/head.json`, written by "head connect" or "head up". */
export async function readHeadConnection(projectDir: string): Promise<HeadConnection> {
  const path = join(projectDir, STATE_DIR, 'head.json');
  const stored = await readJson(path);
  if (stored === undefined) {
    throw new CliError('This project has no head.', 'Run "hydraone head connect" or "hydraone head up" first.');
  }
  const head = (stored ?? {}) as Partial<HeadConnection>;
  if (!head.nodeUrl || !head.nodeToken || !head.nodeSigningKeyPath) {
    throw new CliError(`${path} is incomplete.`, 'Run "hydraone head connect" or "hydraone head up" again.');
  }
  return head as HeadConnection;
}

/** Loads the node's own key, which holds the funds of an offline head. */
export async function loadNodeWallet(head: HeadConnection): Promise<DevWallet> {
  const envelope = await readJson(head.nodeSigningKeyPath);
  if (envelope === undefined) {
    const again = head.managedBy === 'user' ? 'head connect' : 'head up';
    throw new CliError('The signing key of the node is missing.', `Run "hydraone ${again}" again.`);
  }
  return walletFromEnvelope(envelope);
}

function byName<T>(value: (name: keyof DevWallets) => T): Record<keyof DevWallets, T> {
  const entries = WALLET_NAMES.map((name) => [name, value(name)] as const);
  return Object.fromEntries(entries) as Record<keyof DevWallets, T>;
}

async function readJson(path: string): Promise<unknown> {
  let text;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    // The parser's message quotes the file, which holds keys or tokens.
    throw new CliError(`${path} is not valid JSON.`, 'Restore or delete the file, then run the command again.');
  }
}

/** Writes a file readable only by its owner. Returns false, writing nothing, if it exists. */
async function writeNew(path: string, content: string): Promise<boolean> {
  try {
    await writeFile(path, content, { mode: 0o600, flag: 'wx' });
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw error;
  }
}
