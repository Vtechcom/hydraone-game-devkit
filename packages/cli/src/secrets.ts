// The secrets of a game, one file each in .secrets/ of its folder: for this user only, ignored by
// git, never printed. "npm run deploy" of the game reads them (server/cloudflare/secrets.ts).
import { randomBytes } from 'node:crypto';
import type { Stats } from 'node:fs';
import { chmod, lstat, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { CliError } from './cli.js';

export const SECRETS_FOLDER = '.secrets';

/** Letters, digits, "_" and "-", not starting with "-": nothing that leaves the folder. */
export const isSecretName = (name: string) => /^[A-Za-z0-9_][A-Za-z0-9_-]*$/.test(name);

/** Makes `.secrets/` of `directory`, or protects the one that is there. */
export async function openSecretsFolder(directory: string): Promise<string> {
  const folder = join(directory, SECRETS_FOLDER);
  await mkdir(folder, { mode: 0o700 }).catch(ignore('EEXIST'));
  await assertFolder(folder);
  await chmod(folder, 0o700);
  // It stays out of git even in a project that does not ignore it.
  await writeFile(join(folder, '.gitignore'), '*\n', { flag: 'wx' }).catch(ignore('EEXIST'));
  return folder;
}

export async function saveSecret(directory: string, name: string, value: string): Promise<void> {
  const file = join(await openSecretsFolder(directory), name);
  await assertFile(file, name);
  // A new file each time, so the mode applies and a reader never sees half of it.
  const temporary = `${file}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    await writeFile(temporary, value, { mode: 0o600, flag: 'wx' });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}

/** The value of a stored secret, or undefined when there is none of this name. */
export async function readSecret(directory: string, name: string): Promise<string | undefined> {
  const folder = join(directory, SECRETS_FOLDER);
  if (!(await assertFolder(folder))) return undefined;
  const file = join(folder, name);
  if (!(await assertFile(file, name))) return undefined;
  return (await readFile(file, 'utf8')).trim();
}

export async function listSecrets(directory: string): Promise<string[]> {
  const folder = join(directory, SECRETS_FOLDER);
  if (!(await assertFolder(folder))) return [];
  const entries = await readdir(folder, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && isSecretName(entry.name))
    .map((entry) => entry.name)
    .sort();
}

const ignore = (code: string) => (error: NodeJS.ErrnoException) => {
  if (error.code !== code) throw error;
};

const entryAt = (path: string): Promise<Stats | undefined> =>
  lstat(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });

/** Whether it is there. A link is refused: it would take a secret somewhere else. */
async function assertFolder(folder: string): Promise<boolean> {
  const entry = await entryAt(folder);
  if (entry && !entry.isDirectory()) refuse(SECRETS_FOLDER, 'folder');
  return entry !== undefined;
}

async function assertFile(file: string, name: string): Promise<boolean> {
  const entry = await entryAt(file);
  if (entry && !entry.isFile()) refuse(`${SECRETS_FOLDER}/${name}`, 'file');
  return entry !== undefined;
}

function refuse(path: string, kind: string): never {
  throw new CliError(`${path} is a link, or not a ${kind}.`, 'Remove it, then run the command again.');
}
