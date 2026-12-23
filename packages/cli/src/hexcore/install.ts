import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { CliError } from '../cli.js';
import { HEXCORE_VERSION, type DevkitConfig } from './config.js';
import { findProcess, stopProcess } from './process.js';

const exec = promisify(execFile);

/** Written after npm succeeds, so an interrupted install is not taken for a finished one. */
const marker = (config: DevkitConfig) => join(config.installDir, '.installed');

function installedVersion(config: DevkitConfig): string | undefined {
  const file = marker(config);
  return existsSync(config.bin) && existsSync(file) ? readFileSync(file, 'utf8') : undefined;
}

/**
 * Whether the devkit has a Hexcore, possibly the one an earlier CLI installed: its heads are still
 * there to be shown, stopped and reset.
 */
export function isInstalled(config: DevkitConfig): boolean {
  return installedVersion(config) !== undefined;
}

/**
 * Installs the devkit's own Hexcore, or updates it to the version of this CLI. A copy the user
 * installed themselves is never used.
 */
export async function ensureInstalled(config: DevkitConfig, progress: (message: string) => void): Promise<void> {
  const installed = installedVersion(config);
  if (installed === HEXCORE_VERSION) return;
  progress(
    installed === undefined
      ? `Installing Hexcore ${HEXCORE_VERSION} into ${config.installDir} (first run only)...`
      : `Updating the devkit's Hexcore from ${installed} to ${HEXCORE_VERSION}; its heads and keys are kept...`,
  );
  // Installed on the side and then moved in: npm updating a tree in place can leave a dependency where
  // Hexcore's packages do not find it, and a failed download has to leave the old version usable.
  const next = join(config.installDir, 'next');
  await rm(next, { recursive: true, force: true });
  await mkdir(next, { recursive: true });
  // Without its own package.json, npm would install into a parent directory's project.
  await writeFile(join(next, 'package.json'), JSON.stringify({ private: true }));
  try {
    // No path in the arguments, so running npm.cmd through a shell on Windows is safe.
    await exec('npm', ['install', '--no-audit', '--no-fund', `@vtechcom/hexcore@${HEXCORE_VERSION}`], {
      cwd: next,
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
  // A running one would go on with the old code. Its head containers keep running.
  const running = await findProcess(config);
  if (running) await stopProcess(config, running);
  await rm(marker(config), { force: true });
  for (const name of ['node_modules', 'package.json', 'package-lock.json']) {
    await rm(join(config.installDir, name), { recursive: true, force: true });
    await rename(join(next, name), join(config.installDir, name));
  }
  await rm(next, { recursive: true, force: true });
  await writeFile(marker(config), HEXCORE_VERSION);
}
