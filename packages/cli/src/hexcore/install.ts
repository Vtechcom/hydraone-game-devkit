import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { CliError } from '../cli.js';
import { HEXCORE_VERSION, type DevkitConfig } from './config.js';

const exec = promisify(execFile);

/** Written after npm succeeds, so an interrupted install is not taken for a finished one. */
const marker = (config: DevkitConfig) => join(config.installDir, '.installed');

export function isInstalled(config: DevkitConfig): boolean {
  const file = marker(config);
  return existsSync(config.bin) && existsSync(file) && readFileSync(file, 'utf8') === HEXCORE_VERSION;
}

/** Installs the devkit's own Hexcore. A copy the user installed themselves is never used. */
export async function ensureInstalled(config: DevkitConfig, progress: (message: string) => void): Promise<void> {
  if (isInstalled(config)) return;
  progress(`Installing Hexcore ${HEXCORE_VERSION} into ${config.installDir} (first run only)...`);
  await mkdir(config.installDir, { recursive: true });
  await rm(marker(config), { force: true });
  // Without its own package.json, npm would install into a parent directory's project.
  await writeFile(join(config.installDir, 'package.json'), JSON.stringify({ private: true }));
  try {
    // No path in the arguments, so running npm.cmd through a shell on Windows is safe.
    await exec('npm', ['install', '--no-audit', '--no-fund', `@vtechcom/hexcore@${HEXCORE_VERSION}`], {
      cwd: config.installDir,
      shell: process.platform === 'win32',
      maxBuffer: 16 * 1024 * 1024,
    });
  } catch (error) {
    const detail = ((error as { stderr?: string }).stderr || (error as Error).message).trim().split('\n').slice(-5);
    throw new CliError(
      `Could not install Hexcore:\n${detail.join('\n')}`,
      'Check your network connection and that npm works, then run the command again.',
    );
  }
  await writeFile(marker(config), HEXCORE_VERSION);
}
