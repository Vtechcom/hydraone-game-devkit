import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import { CliError } from '../cli.js';

/** A first start installs Hexcore and pulls an image, so a waiting command has to be patient. */
const TIMEOUT_MS = 15 * 60_000;

/** Runs `action` while no other devkit command on this machine changes Hexcore or its heads. */
export async function withLock<T>(file: string, onWait: () => void, action: () => Promise<T>): Promise<T> {
  await mkdir(dirname(file), { recursive: true });
  const deadline = Date.now() + TIMEOUT_MS;
  let waiting = false;
  for (;;) {
    try {
      await writeFile(file, String(process.pid), { flag: 'wx' });
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
    const holder = Number(await readFile(file, 'utf8').catch(() => ''));
    if (holder && !isAlive(holder)) {
      // Left behind by a command that was killed. Renaming lets only one waiter clear it.
      const stale = `${file}.stale-${process.pid}`;
      await rename(file, stale).then(
        () => rm(stale, { force: true }),
        () => undefined,
      );
      continue;
    }
    if (Date.now() > deadline) {
      throw new CliError('Another hydraone command is still running.', `Wait for it to finish, or delete ${file}.`);
    }
    if (!waiting) onWait();
    waiting = true;
    await sleep(500);
  }
  try {
    return await action();
  } finally {
    await rm(file, { force: true });
  }
}

export function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}
