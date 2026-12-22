// Real Docker, real Hexcore, real hydra-node. Everything lives in a temporary devkit home on free ports.
import { execFile, execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, realpath, rename, rm, stat } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { devkitConfig, HYDRA_NODE_IMAGE } from '../src/hexcore/config.js';
import { connect, findProcess, stopProcess } from '../src/hexcore/process.js';
import type { HeadConnection } from '../src/hydra/types.js';

const exec = promisify(execFile);
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** The first `up` installs Hexcore and may pull the hydra-node image. */
const SLOW = 10 * 60_000;

interface Result {
  status?: string;
  headId?: number;
  hexcore?: string;
  otherHeads?: number;
  utxoCount?: number;
  lovelace?: string;
  error?: { message: string; next: string };
}

type Utxo = Record<string, unknown>;

let root: string;
let env: NodeJS.ProcessEnv;
let projectA: string;
let projectB: string;
/** Ids of the containers this file created itself, standing in for another Hexcore installation. */
const dummies: string[] = [];

const config = () => devkitConfig(env);

async function cli(project: string, ...args: string[]): Promise<Result & { code: number }> {
  try {
    const { stdout } = await exec(process.execPath, [here('../dist/bin.js'), ...args, '--json'], {
      cwd: project,
      env,
      timeout: SLOW,
    });
    return { ...(JSON.parse(stdout) as Result), code: 0 };
  } catch (error) {
    const { code, stderr } = error as { code: number; stderr: string };
    return { ...(JSON.parse(stderr) as Result), code };
  }
}

async function connection(project: string): Promise<HeadConnection> {
  return JSON.parse(await readFile(join(project, '.hydraone', 'head.json'), 'utf8')) as HeadConnection;
}

async function node(project: string, path: string, body?: object): Promise<Response> {
  const { nodeUrl, nodeToken } = await connection(project);
  return fetch(`${nodeUrl.replace(/^ws/, 'http')}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-api-key': nodeToken, 'content-type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

async function utxo(project: string): Promise<Utxo> {
  return (await (await node(project, '/snapshot/utxo')).json()) as Utxo;
}

/** Changes the L2 state: one output becomes two. */
async function splitUtxo(project: string): Promise<Utxo> {
  const before = await utxo(project);
  const { nodeSigningKeyPath } = await connection(project);
  const { stdout: cborHex } = await exec(process.execPath, [
    here('./split-utxo.cjs'),
    config().installDir,
    nodeSigningKeyPath,
    JSON.stringify(before),
  ]);
  const response = await node(project, '/transaction', { type: 'Witnessed Tx ConwayEra', description: '', cborHex });
  expect(response.ok).toBe(true);
  for (let attempt = 0; attempt < 100; attempt++) {
    const after = await utxo(project);
    if (Object.keys(after).length === Object.keys(before).length + 1) return after;
    await sleep(200);
  }
  throw new Error('The transaction was not confirmed in a snapshot.');
}

async function inspect(container: string): Promise<{ Id: string; Name: string; State: { Status: string } } | undefined> {
  try {
    const { stdout } = await exec('docker', ['inspect', '--type', 'container', container]);
    return (JSON.parse(stdout) as { Id: string; Name: string; State: { Status: string } }[])[0];
  } catch (error) {
    if (/no such/i.test((error as { stderr: string }).stderr)) return undefined;
    throw error;
  }
}

/** A container under a Hexcore node name that no Hexcore installation of this test made. Never started. */
async function createForeignContainer(name: string): Promise<string> {
  if (await inspect(name)) {
    throw new Error(
      `Container ${name} already exists and this test did not create it. It is left untouched. ` +
        'Run the integration tests on a Docker daemon where that name is free.',
    );
  }
  const { stdout } = await exec('docker', ['create', '--name', name, HYDRA_NODE_IMAGE, '--version'], { timeout: SLOW });
  dummies.push(stdout.trim());
  return stdout.trim();
}

async function freePort(port = 0): Promise<number | undefined> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once('error', () => resolve(undefined));
    server.listen(port, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => resolve(typeof address === 'object' ? address?.port : undefined));
    });
  });
}

/** A block of ports for the hydra-node containers, ten per head. */
async function freePortBase(): Promise<number> {
  for (;;) {
    const base = 27_000 + Math.floor(Math.random() * 40) * 100;
    const ports = await Promise.all(Array.from({ length: 100 }, (_, i) => freePort(base + i)));
    if (ports.every((port) => port !== undefined)) return base;
  }
}

beforeAll(async () => {
  execFileSync('pnpm', ['--filter', '@hydraone-sdk/cli', 'run', 'build'], {
    cwd: here('../../..'),
    stdio: 'pipe',
    shell: process.platform === 'win32',
  });
  root = await realpath(await mkdtemp(join(tmpdir(), 'hydraone-it-')));
  env = {
    ...process.env,
    HYDRAONE_HOME: join(root, 'devkit'),
    HYDRAONE_HEXCORE_PORT: String(await freePort()),
    HYDRAONE_PORT_BASE: String(await freePortBase()),
  };
  projectA = join(root, 'a');
  projectB = join(root, 'b');
  await mkdir(projectA);
  await mkdir(projectB);
}, SLOW);

afterAll(async () => {
  if (!root) return;
  const { stateDir } = config();
  const installId = await readFile(join(stateDir, 'install-id'), 'utf8').catch(() => undefined);
  try {
    if (installId) {
      // Deleting through Hexcore also removes the files hydra-node writes as root on Linux.
      const client = await connect(config(), () => undefined);
      for (const head of await client.heads()) await client.deleteHead(head.id);
    }
  } finally {
    const running = await findProcess(config());
    if (running) await stopProcess(config(), running);
    if (installId) {
      const filter = `label=io.hexcore.install=${installId.trim()}`;
      const { stdout } = await exec('docker', ['ps', '--all', '--quiet', '--filter', filter]);
      for (const id of stdout.split('\n').filter(Boolean)) await exec('docker', ['rm', '--force', id]);
    }
    for (const id of dummies) await exec('docker', ['rm', id]);
    await rm(root, { recursive: true, force: true });
  }
}, SLOW);

describe('hydraone head', () => {
  let foreign: string;
  let startingUtxo: Utxo;

  async function expectForeignUntouched() {
    expect(await inspect('hexcore-h1-n0')).toMatchObject({ Id: foreign, State: { Status: 'created' } });
  }

  it(
    'skips a head number whose container name another installation holds',
    async () => {
      foreign = await createForeignContainer('hexcore-h1-n0');

      expect(await cli(projectA, 'head', 'up')).toMatchObject({ code: 0, status: 'running', headId: 2 });

      await expectForeignUntouched();
      startingUtxo = await utxo(projectA);
      expect(Object.keys(startingUtxo)).toHaveLength(1);
      expect(await cli(projectA, 'head', 'status')).toMatchObject({
        status: 'running',
        utxoCount: 1,
        lovelace: '20000000000',
      });
      const headFile = join(projectA, '.hydraone', 'head.json');
      expect((await stat(headFile)).mode & 0o777).toBe(0o600);
      expect((await stat(config().passwordFile)).mode & 0o777).toBe(0o600);
    },
    SLOW,
  );

  it('changes nothing on a second up', async () => {
    const before = await connection(projectA);

    expect(await cli(projectA, 'head', 'up')).toMatchObject({ code: 0, headId: 2 });

    expect(await connection(projectA)).toEqual(before);
    expect(await utxo(projectA)).toEqual(startingUtxo);
  });

  it('keeps the UTxO set across down and up', async () => {
    const changed = await splitUtxo(projectA);

    expect(await cli(projectA, 'head', 'down')).toMatchObject({ code: 0, headId: 2, hexcore: 'stopped' });
    expect(await findProcess(config())).toBeUndefined();
    expect(await inspect('hexcore-h2-n0')).toBeUndefined();
    expect(await cli(projectA, 'head', 'status')).toMatchObject({ code: 0, status: 'stopped', headId: 2 });
    // A second down has nothing to stop, so Hexcore is not started again.
    expect(await cli(projectA, 'head', 'down')).toMatchObject({ code: 0, headId: 2, hexcore: 'not running' });

    expect(await cli(projectA, 'head', 'up')).toMatchObject({ code: 0, headId: 2 });
    expect(await utxo(projectA)).toEqual(changed);
  });

  it('returns to the starting UTxO on reset, from a running or a stopped head', async () => {
    expect(await cli(projectA, 'head', 'reset')).toMatchObject({ code: 0, status: 'running', headId: 2 });
    expect(await utxo(projectA)).toEqual(startingUtxo);

    await splitUtxo(projectA);
    await cli(projectA, 'head', 'down');
    expect(await cli(projectA, 'head', 'reset')).toMatchObject({ code: 0, headId: 2 });
    expect(await utxo(projectA)).toEqual(startingUtxo);
    expect(await cli(projectA, 'head', 'reset')).toMatchObject({ code: 0, headId: 2 });
    expect(await utxo(projectA)).toEqual(startingUtxo);
  });

  it('leaves the other project running on down', async () => {
    expect(await cli(projectB, 'head', 'status')).toMatchObject({ code: 0, status: 'none' });
    expect(await cli(projectB, 'head', 'up')).toMatchObject({ code: 0, headId: 3 });

    expect(await cli(projectA, 'head', 'down')).toMatchObject({ code: 0, hexcore: 'running', otherHeads: 1 });
    expect(await cli(projectA, 'head', 'status')).toMatchObject({ status: 'stopped' });
    expect(await cli(projectB, 'head', 'status')).toMatchObject({ status: 'running', utxoCount: 1 });

    expect(await cli(projectB, 'head', 'down')).toMatchObject({ code: 0, hexcore: 'stopped' });
  });

  it('follows a moved project and gives a copied one its own head', async () => {
    const moved = join(root, 'b-moved');
    const copy = join(root, 'b-copy');
    await rename(projectB, moved);
    expect(await cli(moved, 'head', 'up')).toMatchObject({ code: 0, headId: 3 });

    await cp(moved, copy, { recursive: true });
    expect(await cli(copy, 'head', 'status')).toMatchObject({ status: 'none' });
    expect(await cli(copy, 'head', 'down')).toMatchObject({ code: 0, otherHeads: 1 });
    expect(await cli(copy, 'head', 'up')).toMatchObject({ code: 0, headId: 4 });
    expect(await cli(moved, 'head', 'status')).toMatchObject({ status: 'running', headId: 3 });

    await cli(copy, 'head', 'down');
    expect(await cli(moved, 'head', 'down')).toMatchObject({ code: 0, hexcore: 'stopped' });
  });

  it('refuses up, and moves to a new head on reset, when its own number gets taken', async () => {
    const taken = await createForeignContainer('hexcore-h2-n0');

    const refused = await cli(projectA, 'head', 'up');
    expect(refused.code).toBe(1);
    expect(refused.error?.next).toContain('hydraone head reset');

    expect(await cli(projectA, 'head', 'reset')).toMatchObject({ code: 0, headId: 5 });
    expect(Object.keys(await utxo(projectA))).toHaveLength(1);
    await cli(projectA, 'head', 'down');

    expect(await inspect('hexcore-h2-n0')).toMatchObject({ Id: taken, State: { Status: 'created' } });
    await expectForeignUntouched();
  });
});
