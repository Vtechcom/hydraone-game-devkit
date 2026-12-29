// `create`, `test` and the dev script of the packaged template, on real Docker in the devkit of
// ./global-setup.ts. Creating the game installs its dependencies with npm.
import { type ChildProcess, execFile, spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { generateSigningKey, walletFromEnvelope } from '../src/hydra/keys.js';
import { freePort, isPortFree } from '../src/ports.js';
import { SLOW } from './devkit.js';

const exec = promisify(execFile);
const bin = fileURLToPath(new URL('../dist/bin.js', import.meta.url));

interface Result {
  code: number;
  stdout: string;
  stderr: string;
}

let root: string;
let project: string;
/** The temporary directory of the CLI, so that what it leaves there can be seen. */
let temporary: string;
let env: NodeJS.ProcessEnv;
const running: ChildProcess[] = [];

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'hydraone-game-')));
  // Not named after the game, as a folder an agent was started in often is not.
  project = join(root, 'workspace');
  temporary = join(root, 'tmp');
  await mkdir(temporary);
  env = {
    ...process.env,
    ...inject('devkit'),
    TMPDIR: temporary,
    PORT: String(await freePort()),
    HYDRAONE_DEV_HOST_PORT: String(await freePort()),
  };
});

afterAll(async () => {
  for (const child of running) child.kill('SIGTERM');
  await cli(project, 'head', 'down').catch(() => undefined);
  await rm(root, { recursive: true, force: true });
}, SLOW);

async function cli(cwd: string, ...args: string[]): Promise<Result> {
  try {
    const { stdout, stderr } = await exec(process.execPath, [bin, ...args], { cwd, env, timeout: SLOW });
    return { code: 0, stdout, stderr };
  } catch (error) {
    const { code, stdout, stderr } = error as Result;
    return { code, stdout, stderr };
  }
}

/** Temporary directories of the CLI that are still there. npm and Node put other things beside them. */
const leftovers = async () => (await readdir(temporary)).filter((name) => name.startsWith('hydraone-'));

/** Every process started by `pid`, directly or not. */
async function descendants(pid: number): Promise<number[]> {
  const { stdout } = await exec('ps', ['-A', '-o', 'pid=,ppid=']);
  const rows = stdout.trim().split('\n').map((row) => row.trim().split(/\s+/).map(Number) as [number, number]);
  const under = (parent: number): number[] =>
    rows.filter(([, ppid]) => ppid === parent).flatMap(([child]) => [child, ...under(child)]);
  return under(pid);
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

describe('hydraone create', () => {
  it('refuses to overwrite or to mix with files, and names them and the rule for slugs', async () => {
    const taken = join(root, 'taken');
    await mkdir(taken);
    for (const file of ['AGENTS.md', 'notes.txt', 'package.json']) await writeFile(join(taken, file), 'mine');

    const refused = await cli(root, 'create', 'taken', '--json');
    expect(refused.code).toBe(1);
    expect(refused.stderr).toContain('is not empty. In the way: notes.txt, package.json.');
    expect((await readdir(taken)).sort()).toEqual(['AGENTS.md', 'notes.txt', 'package.json']);
    expect(await readFile(join(taken, 'package.json'), 'utf8')).toBe('mine');

    for (const args of [['Ôi'], ['new-game', '--name', 'My Game']]) {
      const unnamed = await cli(root, 'create', ...args, '--json');
      expect(unnamed.code).toBe(1);
      expect(unnamed.stderr).toContain('3 to 40 characters');
    }
    expect(await readdir(root)).not.toContain('new-game');
  });

  it(
    'creates a game in a folder that holds only the files of git and of an agent, and leaves them alone',
    async () => {
      const agent = {
        'AGENTS.md': 'Rules of the agent.\n',
        'CLAUDE.md': '@AGENTS.md\n',
        'skills-lock.json': '{}\n',
        'docs/game-specs/spec-gameplay-v1.md': '# Game\n',
        '.claude/settings.json': '{ "model": "x" }\n',
      };
      await mkdir(join(project, '.claude'), { recursive: true });
      await mkdir(join(project, 'docs/game-specs'), { recursive: true });
      await exec('git', ['init', '--quiet'], { cwd: project });
      for (const [file, content] of Object.entries(agent)) await writeFile(join(project, file), content);
      const own = '# mine\ndist/\n!.env.example';
      await writeFile(join(project, '.gitignore'), own);

      const created = await cli(project, 'create', '.', '--name', 'neon-racer', '--json');
      expect(created.code, created.stderr).toBe(0);
      expect(JSON.parse(created.stdout)).toEqual({
        directory: project,
        slug: 'neon-racer',
        name: 'Neon Racer',
        template: 'payment',
        addedToGitignore: [
          'node_modules/',
          'data/',
          '.env',
          '.env.*',
          '.dev.vars',
          '.dev.vars.*',
          '.wrangler/',
          '.hydraone/',
          '.secrets/',
        ],
      });

      const manifest = JSON.parse(await readFile(join(project, 'hydraone.json'), 'utf8')) as Record<string, unknown>;
      expect(manifest).toMatchObject({ slug: 'neon-racer', listing: { name: { en: 'Neon Racer' } } });
      // The Worker on Cloudflare takes the slug as well.
      expect(await readFile(join(project, 'wrangler.jsonc'), 'utf8')).toContain('\n  "name": "neon-racer",\n');
      for (const [file, content] of Object.entries(agent)) {
        expect(await readFile(join(project, file), 'utf8')).toBe(content);
      }
      // The rules of the user come last, so they still decide.
      expect((await readFile(join(project, '.gitignore'), 'utf8')).endsWith(`\n\n${own}`)).toBe(true);
      expect(await readFile(join(project, '.npmrc'), 'utf8')).toContain('ignore-scripts=true');
      const secrets = ['.hydraone/wallets.json', 'data/game.db', '.env', '.env.local', '.dev.vars', 'node_modules/x', 'dist/x', '.secrets/HYDRA_NODE_TOKEN'];
      const { stdout } = await exec('git', ['check-ignore', ...secrets], { cwd: project });
      expect(stdout.trim().split('\n')).toEqual(secrets);
    },
    SLOW,
  );
});

describe('hydraone test', () => {
  // "test" does not create a head by itself.
  beforeAll(async () => {
    const up = await cli(project, 'head', 'up', '--json');
    expect(up.code, up.stderr).toBe(0);
  }, SLOW);

  it(
    'plays the purchase flow and leaves the project data alone',
    async () => {
      const result = await cli(project, 'test', '--json');

      expect(result.code, result.stdout + result.stderr).toBe(0);
      const report = JSON.parse(result.stdout) as { ok: boolean; steps: { name: string; ok: boolean }[] };
      expect(report.ok).toBe(true);
      expect(report.steps.map((step) => step.name)).toEqual([
        'server',
        'login',
        'fund',
        'buy turns',
        'buy coins',
        'play a run',
        'totals',
      ]);
      expect(await readdir(project)).not.toContain('data');
      expect((await readdir(join(project, '.hydraone'))).sort()).toEqual(['.gitignore', 'head.json']);
      expect(await leftovers()).toEqual([]);
    },
    SLOW,
  );

  it(
    'finds the turns of a game with prizes in its prize wallet, and the coins with the studio',
    async () => {
      const prizes = join(root, 'prizes');
      const created = await cli(root, 'create', 'prizes', '--template', 'prizes', '--json');
      expect(created.code, created.stderr).toBe(0);
      // The same head as the other game.
      await cp(join(project, '.hydraone'), join(prizes, '.hydraone'), { recursive: true });

      const result = await cli(prizes, 'test', '--json');
      expect(result.code, result.stdout + result.stderr).toBe(0);
      const { steps } = JSON.parse(result.stdout) as { steps: { name: string; detail: string }[] };
      expect(steps.at(-1)).toMatchObject({ name: 'totals' });
      expect(steps.at(-1)!.detail).toMatch(/the studio has 1\b.* the prize wallet holds 5\b/);
    },
    SLOW,
  );

  it('stops the server and removes its database on Ctrl+C', async () => {
    const child = spawn(process.execPath, [bin, 'test'], { cwd: project, env });
    running.push(child);
    let stderr = '';
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
    const exit = new Promise<number | null>((resolve) => child.once('close', resolve));
    let server: number[] = [];
    createInterface({ input: child.stdout }).on('line', (line) => {
      if (!line.startsWith('ok    server')) return;
      void descendants(child.pid!).then((pids) => {
        server = pids;
        child.kill('SIGINT');
      });
    });

    expect(await exit).toBe(1);
    expect(stderr).toContain('interrupted');
    expect(server.length).toBeGreaterThan(0);
    await expect.poll(() => server.filter(alive)).toEqual([]);
    expect(await leftovers()).toEqual([]);
  });
});

describe('a game server that fails at startup', () => {
  let manifest: string;

  beforeAll(async () => {
    manifest = await readFile(join(project, 'hydraone.json'), 'utf8');
    const broken = JSON.parse(manifest) as { payment: { products: unknown[] } };
    broken.payment.products = [];
    await writeFile(join(project, 'hydraone.json'), JSON.stringify(broken));
  });

  afterAll(async () => {
    await writeFile(join(project, 'hydraone.json'), manifest);
  });

  it('fails hydraone test with the output of the server', async () => {
    const result = await cli(project, 'test', '--json');

    expect(result.code).toBe(1);
    const report = JSON.parse(result.stdout) as { ok: boolean; serverOutput: string[] };
    expect(report.ok).toBe(false);
    expect(report.serverOutput.join('\n')).toContain('"payment.products" must not be empty');
    expect(await leftovers()).toEqual([]);
  });

  // The limit is well under the 120 seconds that `dev` waits for a game that is still coming up.
  it('ends hydraone dev at once', { timeout: 45_000 }, async () => {
    const result = await cli(project, 'dev');

    expect(result.code).toBe(1);
    expect(result.stderr).toContain('"payment.products" must not be empty');
    expect(result.stderr).toContain('The game exited with code 1.');
    expect(await isPortFree(Number(env.PORT))).toBe(true);
  });
});

describe('npm run dev of the template', () => {
  it('stops the server when only npm is terminated', async () => {
    const port = await freePort();
    // The server listens without a head; it keeps trying to reach the node.
    const child = spawn('npm', ['run', 'dev'], {
      cwd: project,
      stdio: 'ignore',
      detached: true,
      env: {
        ...env,
        PORT: String(port),
        HYDRA_NODE_URL: 'ws://127.0.0.1:1',
        HYDRA_NODE_TOKEN: 'none',
        STUDIO_ADDRESS: walletFromEnvelope(generateSigningKey()).address,
        HOST_ORIGINS: 'http://localhost:4400',
        SESSION_SECRET: 'test-only-session-secret',
        DATA_DIR: join(root, 'dev-data'),
      },
    });
    try {
      await expect
        .poll(async () => (await fetch(`http://localhost:${port}/healthz`).catch(() => null))?.status, {
          timeout: 60_000,
        })
        .toBe(200);

      // A shell between npm and the script may die here without passing the signal on.
      child.kill('SIGTERM');

      await expect.poll(() => isPortFree(port), { timeout: 15_000 }).toBe(true);
    } finally {
      try {
        process.kill(-child.pid!, 'SIGKILL');
      } catch {
        // The whole group is gone, as it should be.
      }
    }
  });
});
