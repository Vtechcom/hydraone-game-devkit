// `head connect` on real Docker. A Hexcore with its own home stands for the one the user runs:
// the head is made through its API, and the CLI under test has no other way into it than the
// address and token a user would paste. Creating the game installs its dependencies with npm.
import { type ChildProcess, execFile, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, realpath, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { HexcoreClient } from '../src/hexcore/client.js';
import { devkitConfig, HYDRA_NODE_IMAGE } from '../src/hexcore/config.js';
import { hexcoreContainerNames } from '../src/hexcore/docker.js';
import { ensureInstalled } from '../src/hexcore/install.js';
import { connect } from '../src/hexcore/process.js';
import type { HeadConnection } from '../src/hydra/types.js';
import { freePort } from '../src/ports.js';
import { destroyDevkit, devkitEnv, SLOW } from './devkit.js';

const exec = promisify(execFile);
const bin = fileURLToPath(new URL('../dist/bin.js', import.meta.url));

/** Above the head numbers of the other suites, whose container names it must not take. */
const FIRST_HEAD_ID = 31;

let root: string;
let project: string;
/** The user's Hexcore, and where it keeps its data. */
let userEnv: Record<string, string>;
let hexcoreHome: string;
let hexcore: HexcoreClient;
let headId: number;
/** The environment of the CLI. Its devkit folder must stay empty: nothing here runs "head up". */
let env: NodeJS.ProcessEnv;
const tokens: string[] = [];
const running: ChildProcess[] = [];

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'hydraone-connect-')));
  userEnv = await devkitEnv(join(root, 'user'), 15_000);
  const config = devkitConfig(userEnv);
  hexcoreHome = config.stateDir;
  await ensureInstalled(config, () => undefined);
  hexcore = await connect(config, () => undefined);

  const taken = await hexcoreContainerNames();
  for (;;) {
    const head = await hexcore.createHead({
      name: 'mine',
      nodeCount: 1,
      chainBackend: 'offline',
      hydraNodeImage: HYDRA_NODE_IMAGE,
    });
    if (head.id >= FIRST_HEAD_ID && !taken.has(`hexcore-h${head.id}-n0`)) {
      headId = head.id;
      break;
    }
    await hexcore.deleteHead(head.id);
  }
  await hexcore.startHead(headId);
  while ((await hexcore.head(headId)).status === 'STARTING') await sleep(300);
  expect((await hexcore.head(headId)).status).toBe('RUNNING');

  env = {
    ...process.env,
    HYDRAONE_HOME: join(root, 'devkit'),
    PORT: String(await freePort()),
    HYDRAONE_DEV_HOST_PORT: String(await freePort()),
  };
  project = join(root, 'game');
  await mkdir(project);
  await exec(process.execPath, [bin, 'create', '.', '--name', 'neon-racer', '--json'], {
    cwd: project,
    env,
    timeout: SLOW,
  });
}, SLOW);

afterAll(async () => {
  for (const child of running) child.kill('SIGTERM');
  if (root) await destroyDevkit(userEnv, root);
}, SLOW);

interface Result {
  code: number | null;
  stdout: string;
  stderr: string;
}

/** Runs the CLI, writing `input` to its stdin. No output may ever hold a token. */
async function cli(args: string[], input = ''): Promise<Result> {
  const child = spawn(process.execPath, [bin, ...args], { cwd: project, env, timeout: SLOW });
  running.push(child);
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
  child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
  child.stdin.on('error', () => undefined);
  child.stdin.end(input);
  const code = await new Promise<number | null>((resolve) => child.once('close', resolve));
  expect(tokens.some((token) => `${stdout}${stderr}`.includes(token))).toBe(false);
  return { code, stdout, stderr };
}

async function address(): Promise<{ url: string; token: string }> {
  const token = await hexcore.createToken(headId);
  tokens.push(token);
  // "localhost", as the Connect tab shows it to whoever opened Hexcore by that name.
  const url = `ws://localhost:${userEnv.HYDRAONE_HEXCORE_PORT}/api/heads/${headId}/nodes/0/socket?X-Api-Key=${token}`;
  return { url, token };
}

const connectTo = (url: string) => cli(['head', 'connect', '--hexcore-home', hexcoreHome, '--json'], `${url}\n`);
const headFile = () => join(project, '.hydraone', 'head.json');
const saved = async () => JSON.parse(await readFile(headFile(), 'utf8')) as HeadConnection;

async function containerState(): Promise<string> {
  const { stdout } = await exec('docker', ['inspect', '--format', '{{.State.Status}}', `hexcore-h${headId}-n0`]);
  return stdout.trim();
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

describe('a project without a head', () => {
  it('gets the steps from dev and test, and nothing is installed or created', async () => {
    const containers = await hexcoreContainerNames();

    for (const command of ['dev', 'test']) {
      const result = await cli([command]);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain('hexcore start --host 127.0.0.1');
      expect(result.stderr).toContain('hydraone head connect');
      expect(result.stderr).toContain('hydraone head up');
    }

    expect(existsSync(join(project, '.hydraone'))).toBe(false);
    expect(existsSync(join(root, 'devkit'))).toBe(false);
    expect(await hexcoreContainerNames()).toEqual(containers);
  });
});

describe('hydraone head connect', () => {
  it('refuses a wrong token, and the address as an argument, saving nothing', async () => {
    const { url, token } = await address();

    const wrong = await connectTo(url.replace(token, 'hxn_wrong'));
    expect(wrong.code).toBe(1);
    expect(wrong.stderr).toContain('refused the access token');

    const argument = await cli(['head', 'connect', url]);
    expect(argument.code).toBe(1);
    expect(argument.stderr).toContain('not taken on the command line');

    expect(existsSync(headFile())).toBe(false);
  });

  it('connects from a piped address, and again with another token', async () => {
    const first = await address();

    const connected = await connectTo(first.url);
    expect(connected.code, connected.stderr).toBe(0);
    expect(JSON.parse(connected.stdout)).toMatchObject({
      status: 'connected',
      managedBy: 'user',
      headId,
      lovelace: '20000000000',
    });
    expect((await stat(headFile())).mode & 0o777).toBe(0o600);
    expect(await saved()).toMatchObject({
      headId,
      nodeUrl: `ws://127.0.0.1:${userEnv.HYDRAONE_HEXCORE_PORT}/api/heads/${headId}/nodes/0/socket`,
      nodeSigningKeyPath: join(hexcoreHome, 'heads', `head-${headId}`, 'keys', 'n0.cardano.sk'),
      managedBy: 'user',
    });

    const second = await address();
    expect((await connectTo(second.url)).code).toBe(0);
    expect((await saved()).nodeToken === second.token).toBe(true);
  });

  it(
    'plays the purchase flow of "hydraone test" on the connected head',
    async () => {
      const result = await cli(['test', '--json']);

      expect(result.code, result.stdout + result.stderr).toBe(0);
      const report = JSON.parse(result.stdout) as { ok: boolean; steps: { name: string }[] };
      expect(report.ok).toBe(true);
      expect(report.steps.map((step) => step.name)).toContain('totals');
    },
    SLOW,
  );

  it(
    'funds a test wallet from the dev host of "hydraone dev"',
    async () => {
      const dev = spawn(process.execPath, [bin, 'dev', '--json', '--auto-approve'], { cwd: project, env });
      running.push(dev);
      let errors = '';
      dev.stderr.on('data', (chunk: Buffer) => (errors += chunk.toString()));
      const exit = new Promise<number | null>((resolve) => dev.once('close', resolve));
      const { url } = await new Promise<{ url: string }>((resolve, reject) => {
        createInterface({ input: dev.stdout }).once('line', (line) => resolve(JSON.parse(line) as { url: string }));
        void exit.then((code) => reject(new Error(`dev exited with ${code} before it was ready:\n${errors}`)));
      });

      const { testWallets } = await api<{ testWallets: { address: string }[] }>(url, '/api/config');
      const player = testWallets[0]!.address;
      await api(url, '/api/fund', { address: player });
      expect(await api(url, '/api/balance', { address: player })).toEqual({ lovelace: '10000000' });

      dev.kill('SIGINT');
      expect(await exit).toBe(0);
    },
    SLOW,
  );

  it('leaves the head alone on down, reset and up, and says where to do it', async () => {
    const before = await readFile(headFile(), 'utf8');

    for (const [action, button] of [
      ['down', '"Stop"'],
      ['reset', '"Reset"'],
      ['up', 'delete .hydraone/head.json'],
    ] as const) {
      const result = await cli(['head', action, '--json']);
      expect(result.code).toBe(1);
      expect((JSON.parse(result.stderr) as { error: { next: string } }).error.next).toContain(button);
    }

    expect(await containerState()).toBe('running');
    expect(await readFile(headFile(), 'utf8')).toBe(before);
    expect(JSON.parse((await cli(['head', 'status', '--json'])).stdout)).toMatchObject({
      status: 'running',
      managedBy: 'user',
      headId,
    });
    expect(existsSync(join(root, 'devkit'))).toBe(false);
  });

  it(
    'says to start a stopped head, without starting anything itself',
    async () => {
      const { url } = await address();
      await hexcore.stopHead(headId);

      for (const command of ['dev', 'test']) {
        const result = await cli([command]);
        expect(result.code).toBe(1);
        expect(result.stderr).toContain('hexcore start --host 127.0.0.1');
        expect(result.stderr).toContain('press "Start"');
      }
      const refused = await connectTo(url);
      expect(refused.code).toBe(1);
      expect(refused.stderr).toContain('not answering');
      const status = await cli(['head', 'status', '--json']);
      expect(JSON.parse(status.stdout)).toMatchObject({ status: 'stopped', managedBy: 'user' });

      expect((await hexcore.head(headId)).status).toBe('STOPPED');
      expect(existsSync(join(root, 'devkit'))).toBe(false);
    },
    SLOW,
  );
});
