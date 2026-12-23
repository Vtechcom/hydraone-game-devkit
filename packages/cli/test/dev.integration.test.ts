// `hydraone dev` on real Docker with a small stand-in game, in the devkit of ./global-setup.ts.
import { type ChildProcess, execFile, spawn } from 'node:child_process';
import { cp, mkdtemp, readFile, realpath, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import type { HeadConnection } from '../src/hydra/types.js';
import { isPortFree } from '../src/ports.js';
import { freePort, SLOW } from './devkit.js';

const exec = promisify(execFile);
const bin = fileURLToPath(new URL('../dist/bin.js', import.meta.url));
const fixture = fileURLToPath(new URL('./fixtures/game-project', import.meta.url));

interface Ready {
  url: string;
  autoApprove: boolean;
  extraHostOrigins: string[];
}

interface Dev {
  child: ChildProcess;
  ready: Promise<Ready>;
  exit: Promise<number | null>;
  /** Everything printed so far, on both streams. */
  output(): string;
}

let project: string;
let env: NodeJS.ProcessEnv;
const running: ChildProcess[] = [];

beforeAll(async () => {
  project = await realpath(await mkdtemp(join(tmpdir(), 'hydraone-dev-')));
  await cp(fixture, project, { recursive: true });
  env = {
    ...process.env,
    ...inject('devkit'),
    PORT: String(await freePort()),
    HYDRAONE_DEV_HOST_PORT: String(await freePort()),
    // One from the shell that runs the tests would reach the game too.
    HOST_ORIGINS: undefined,
    // Some toolchains export HOST with other meanings; `dev` has to override it.
    HOST: 'machine.invalid',
  };
  // "dev" does not create a head by itself.
  await cli('head', 'up');
}, SLOW);

afterAll(async () => {
  for (const child of running) child.kill('SIGTERM');
  await cli('head', 'down').catch(() => undefined);
  await rm(project, { recursive: true, force: true });
}, SLOW);

async function cli(...args: string[]): Promise<Record<string, unknown>> {
  const { stdout } = await exec(process.execPath, [bin, ...args, '--json'], { cwd: project, env, timeout: SLOW });
  return JSON.parse(stdout) as Record<string, unknown>;
}

function startDev(args: string[], extra: NodeJS.ProcessEnv = {}, cwd = project): Dev {
  const child = spawn(process.execPath, [bin, 'dev', '--json', ...args], { cwd, env: { ...env, ...extra } });
  running.push(child);
  let printed = '';
  child.stderr.on('data', (chunk: Buffer) => (printed += chunk.toString()));
  const exit = new Promise<number | null>((resolve) => child.once('close', resolve));
  const ready = new Promise<Ready>((resolve, reject) => {
    createInterface({ input: child.stdout }).once('line', (line) => {
      printed += `${line}\n`;
      resolve(JSON.parse(line) as Ready);
    });
    void exit.then((code) => reject(new Error(`dev exited with ${code} before it was ready:\n${printed}`)));
  });
  ready.catch(() => undefined);
  return { child, ready, exit, output: () => printed };
}

async function api<T>(url: string, path: string, body: object = {}): Promise<T> {
  const response = await fetch(`${url}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: url },
    body: JSON.stringify(body),
  });
  expect(response.status).toBe(200);
  return (await response.json()) as T;
}

const readJson = async <T>(file: string) => JSON.parse(await readFile(join(project, file), 'utf8')) as T;

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

describe('hydraone dev', () => {
  let secret: string;

  it(
    'runs head, game and dev host, and stops the last two on Ctrl+C without leaving a process',
    async () => {
      const dev = startDev(['--auto-approve']);
      const { url, autoApprove } = await dev.ready;
      expect(url).toBe(`http://localhost:${env.HYDRAONE_DEV_HOST_PORT}`);
      expect(autoApprove).toBe(true);

      const config = await api<{
        gameUrl: string;
        autoApprove: boolean;
        canFund: boolean;
        testWallets: { name: string; address: string }[];
      }>(url, '/api/config');
      const wallets = await cli('wallet', 'address');
      expect(config).toMatchObject({ gameUrl: `http://localhost:${env.PORT}/`, autoApprove: true, canFund: true });
      expect(config.testWallets).toEqual(
        ['player', 'player2'].map((name) => ({ name, ...(wallets[name] as { address: string }) })),
      );

      const address = config.testWallets[0]!.address;
      await api(url, '/api/fund', { address });
      expect(await api(url, '/api/balance', { address })).toEqual({ lovelace: '10000000' });

      // What the game received. Secrets are compared without putting them in a failure message.
      const game = await readJson<Record<string, string>>('env.json');
      const head = await readJson<HeadConnection>('.hydraone/head.json');
      secret = (await readFile(join(project, '.hydraone/session-secret'), 'utf8')).trim();
      expect(game.HYDRA_NODE_URL).toBe(head.nodeUrl);
      expect(game.HYDRA_NODE_TOKEN === head.nodeToken).toBe(true);
      expect(game.SESSION_SECRET === secret).toBe(true);
      expect(game.STUDIO_ADDRESS).toBe((wallets.revenue as { address: string }).address);
      expect(game.HOST_ORIGINS).toBe(`${url},http://127.0.0.1:${env.HYDRAONE_DEV_HOST_PORT}`);
      expect(game.HOST).toBe('127.0.0.1');
      expect((await stat(join(project, '.hydraone/session-secret'))).mode & 0o777).toBe(0o600);
      expect(dev.output()).toContain('token=[redacted] secret=[redacted]');

      const pids = await readJson<number[]>('pids.json');
      expect(pids.every(alive)).toBe(true);
      dev.child.kill('SIGINT');
      expect(await dev.exit).toBe(0);
      // Orphans are reaped by the system a moment after they are killed.
      await expect.poll(() => pids.filter(alive)).toEqual([]);
      expect(await isPortFree(Number(env.PORT))).toBe(true);
      expect(await isPortFree(Number(env.HYDRAONE_DEV_HOST_PORT))).toBe(true);
      expect(await cli('head', 'status')).toMatchObject({ status: 'running' });
    },
    SLOW,
  );

  it('keeps the session secret across runs', async () => {
    const dev = startDev([]);
    expect(await dev.ready).toMatchObject({ autoApprove: false });
    expect((await readJson<Record<string, string>>('env.json')).SESSION_SECRET === secret).toBe(true);
    dev.child.kill('SIGTERM');
    expect(await dev.exit).toBe(0);
  });

  it('lets local pages named in HOST_ORIGINS embed the game, and refuses any other origin', async () => {
    const devHost = `http://localhost:${env.HYDRAONE_DEV_HOST_PORT}`;
    const dev = startDev([], {
      // Spaces, a repeat and the dev host's own origin are all fine.
      HOST_ORIGINS: `http://127.0.0.1:5801, ${devHost},http://localhost:5802,http://127.0.0.1:5801`,
    });
    const extra = ['http://127.0.0.1:5801', 'http://localhost:5802'];
    expect(await dev.ready).toMatchObject({ extraHostOrigins: extra });
    expect((await readJson<Record<string, string>>('env.json')).HOST_ORIGINS).toBe(
      [devHost, `http://127.0.0.1:${env.HYDRAONE_DEV_HOST_PORT}`, ...extra].join(','),
    );
    dev.child.kill('SIGTERM');
    expect(await dev.exit).toBe(0);

    for (const value of ['https://localhost:5801', 'http://localhost', 'http://example.com:5801']) {
      const refused = startDev([], { HOST_ORIGINS: value });
      expect(await refused.exit).toBe(1);
      expect(refused.output()).toContain(value);
      expect(refused.output()).toContain('http://127.0.0.1:<port>');
    }
  });

  it('fails and closes the dev host when the game ends on its own', async () => {
    const dev = startDev([], { FIXTURE_EXIT: '3' });

    expect(await dev.exit).toBe(1);
    expect(dev.output()).toContain('"next"');
    expect(dev.output()).toContain('exited with code');
    await sleep(100);
    expect(await isPortFree(Number(env.HYDRAONE_DEV_HOST_PORT))).toBe(true);
  });

  it('refuses a directory without a game', async () => {
    const dev = startDev([], {}, tmpdir());

    expect(await dev.exit).toBe(1);
    expect(dev.output()).toContain('There is no hydraone.json here.');
  });
});
