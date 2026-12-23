// Shared by the tests that run a real devkit: a temporary HYDRAONE_HOME on free ports, and its removal.
import { execFile } from 'node:child_process';
import { readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { devkitConfig } from '../src/hexcore/config.js';
import { connect, findProcess, stopProcess } from '../src/hexcore/process.js';

const exec = promisify(execFile);

/** The first `up` installs Hexcore and may pull the hydra-node image. */
export const SLOW = 10 * 60_000;

export function freePort(port = 0): Promise<number | undefined> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once('error', () => resolve(undefined));
    server.listen(port, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => resolve(typeof address === 'object' ? address?.port : undefined));
    });
  });
}

/**
 * A block of 100 free ports for the hydra-node containers, ten per head, starting in `[from, from + 4000)`.
 * Stay below 32768: Linux hands out the ports above it to outgoing connections, so a free one may be
 * taken by the time a container binds it.
 */
async function freePortBase(from: number): Promise<number> {
  for (;;) {
    const base = from + Math.floor(Math.random() * 40) * 100;
    const ports = await Promise.all(Array.from({ length: 100 }, (_, i) => freePort(base + i)));
    if (ports.every((port) => port !== undefined)) return base;
  }
}

/** Environment of a devkit that shares nothing with the one the user works with. */
export async function devkitEnv(root: string, portsFrom: number): Promise<Record<string, string>> {
  return {
    HYDRAONE_HOME: join(root, 'devkit'),
    HYDRAONE_HEXCORE_PORT: String(await freePort()),
    HYDRAONE_PORT_BASE: String(await freePortBase(portsFrom)),
  };
}

/** Deletes every head of a test devkit, stops its Hexcore and removes `root`. */
export async function destroyDevkit(env: Record<string, string | undefined>, root: string): Promise<void> {
  const config = devkitConfig(env);
  const installId = await readFile(join(config.stateDir, 'install-id'), 'utf8').catch(() => undefined);
  try {
    if (installId) {
      // Deleting through Hexcore also removes the files hydra-node writes as root on Linux.
      const client = await connect(config, () => undefined);
      for (const head of await client.heads()) await client.deleteHead(head.id);
    }
  } finally {
    const running = await findProcess(config);
    if (running) await stopProcess(config, running);
    if (installId) {
      const filter = `label=io.hexcore.install=${installId.trim()}`;
      const { stdout } = await exec('docker', ['ps', '--all', '--quiet', '--filter', filter]);
      for (const id of stdout.split('\n').filter(Boolean)) await exec('docker', ['rm', '--force', id]);
    }
    await rm(root, { recursive: true, force: true });
  }
}
