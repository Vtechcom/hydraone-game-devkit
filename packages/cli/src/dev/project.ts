import { randomBytes } from 'node:crypto';
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { CliError } from '../cli.js';
import { type DevHostManifest, loadManifest } from '../dev-host/index.js';

const NOT_A_PROJECT = 'Run this command in the directory of a game made with "hydraone create".';

/** The server of the game refuses shorter secrets. */
const MIN_SECRET_LENGTH = 16;

/** Checks that `dir` holds a game with the npm script `script`, and reads its `hydraone.json`. */
export async function openGame(dir: string, script: 'dev' | 'start'): Promise<DevHostManifest> {
  const file = join(dir, 'hydraone.json');
  if ((await readIfExists(file)) === undefined) throw new CliError('There is no hydraone.json here.', NOT_A_PROJECT);

  const source = await readIfExists(join(dir, 'package.json'));
  let scripts: Record<string, unknown> | undefined;
  try {
    scripts = (JSON.parse(source ?? '{}') as { scripts?: Record<string, unknown> }).scripts;
  } catch {
    throw new CliError('package.json is not valid JSON.', 'Fix the file and run the command again.');
  }
  if (typeof scripts?.[script] !== 'string') {
    throw new CliError(`package.json has no "${script}" script to start the game with.`, NOT_A_PROJECT);
  }

  try {
    return await loadManifest(file);
  } catch (error) {
    throw new CliError((error as Error).message, 'Fix hydraone.json and run the command again.');
  }
}

/** The secret that signs the game's login tokens. Created once, so logins survive a restart. */
export async function sessionSecret(dir: string): Promise<string> {
  const state = join(dir, '.hydraone');
  await mkdir(state, { recursive: true, mode: 0o700 });
  const file = join(state, 'session-secret');
  try {
    await writeFile(file, randomBytes(32).toString('base64url'), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
  await chmod(file, 0o600);
  const secret = (await readFile(file, 'utf8')).trim();
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new CliError(`${file} is damaged.`, 'Delete it and run the command again.');
  }
  return secret;
}

async function readIfExists(file: string): Promise<string | undefined> {
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}
