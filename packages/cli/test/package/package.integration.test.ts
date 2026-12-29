// What a user does with the packaged CLI: install the tarball in an empty directory outside the
// repository with npm only, then create a game, buy turns and play in the dev host. Needs Docker,
// the npm registry and Chromium (`playwright install chromium`).
import { type ChildProcess, execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readdir, realpath } from 'node:fs/promises';
import { connect } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { type Browser, chromium, type Frame, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { generateSigningKey, walletFromEnvelope } from '../../src/hydra/keys.js';
import { freePort } from '../../src/ports.js';
import { destroyDevkit, devkitEnv, SLOW } from '../devkit.js';

const exec = promisify(execFile);
const repository = fileURLToPath(new URL('../../../../', import.meta.url));
const cliDir = join(repository, 'packages', 'cli');
const image = `hydraone-devkit-package-test:${process.pid}`;

/** A race lasts at most 170 seconds, after a countdown. */
const RACE_TIMEOUT_MS = 240_000;

let root: string;
let tarball: string;
let hydraone: string;
let project: string;
let env: Record<string, string | undefined>;
let browser: Browser | undefined;
let dev: ChildProcess | undefined;
let container: string | undefined;

/** The environment of a user's shell: nothing of pnpm or of this repository. */
function userEnv(): Record<string, string | undefined> {
  const kept = Object.entries(process.env).filter(([name]) => !/^(npm_|pnpm_|INIT_CWD$|NODE_PATH$)/i.test(name));
  const path = (process.env.PATH ?? '').split(delimiter).filter((entry) => !entry.startsWith(repository));
  return { ...Object.fromEntries(kept), PATH: path.join(delimiter) };
}

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'hydraone-package-')));
  env = {
    ...userEnv(),
    ...(await devkitEnv(root, 19_000)),
    PORT: String(await freePort()),
    HYDRAONE_DEV_HOST_PORT: String(await freePort()),
  };
  // `npm pack` builds the CLI first, through its "prepack" script.
  await exec('npm', ['pack', '--pack-destination', root], { cwd: cliDir, timeout: SLOW });
  tarball = join(root, (await readdir(root)).find((name) => name.endsWith('.tgz'))!);

  const tools = join(root, 'tools');
  await mkdir(tools);
  await exec('npm', ['install', '--no-audit', '--no-fund', tarball], { cwd: tools, env, timeout: SLOW });
  hydraone = join(tools, 'node_modules', '.bin', 'hydraone');
  project = join(root, 'neon-racer');
}, SLOW);

afterAll(async () => {
  await browser?.close();
  dev?.kill('SIGTERM');
  if (container) await exec('docker', ['rm', '--force', container]).catch(() => undefined);
  await exec('docker', ['image', 'rm', image]).catch(() => undefined);
  if (root) await destroyDevkit(env, root);
}, SLOW);

async function cli<T>(cwd: string, ...args: string[]): Promise<T> {
  const { stdout } = await exec(hydraone, [...args, '--json'], { cwd, env, timeout: SLOW });
  return JSON.parse(stdout) as T;
}

function startDev(): { url: Promise<string>; exit: Promise<number | null> } {
  const child = spawn(hydraone, ['dev', '--auto-approve', '--json'], { cwd: project, env });
  dev = child;
  let errors = '';
  child.stderr.on('data', (chunk: Buffer) => (errors += chunk.toString()));
  const exit = new Promise<number | null>((resolve) => child.once('close', resolve));
  const url = new Promise<string>((resolve, reject) => {
    createInterface({ input: child.stdout }).once('line', (line) => resolve((JSON.parse(line) as { url: string }).url));
    void exit.then((code) => reject(new Error(`dev exited with ${code} before it was ready:\n${errors}`)));
  });
  return { url, exit };
}

/** The game inside the dev host, signed in with the test wallet. */
async function openGame(page: Page, url: string): Promise<Frame> {
  await page.goto(url);
  const frame = (await (await page.waitForSelector('#stage iframe')).contentFrame())!;
  await frame.getByText('Runs left', { exact: true }).waitFor({ timeout: 30_000 });
  return frame;
}

/** Whether something accepts a connection at `host` and `port`. */
function answers(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    const done = (result: boolean) => {
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(2000, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

const textOf = async (frame: Frame) => (await frame.locator('body').innerText()).replace(/\s+/g, ' ');

describe('the packaged CLI', () => {
  it('holds the game templates, without dependencies, builds, secrets or tests', async () => {
    const { stdout } = await exec('tar', ['-tzf', tarball]);
    const files = stdout.split('\n').filter(Boolean);

    const expected = ['gitignore', 'npmrc', 'Dockerfile', 'server/index.ts', 'src/main.ts', 'package.json', 'wrangler.jsonc', 'public/icon.png', 'public/banner.png'];
    for (const file of expected) {
      expect(files).toContain(`package/dist/template/${file}`);
    }
    // Of the second template only what differs from the first.
    expect(files).toContain('package/dist/template-prizes/hydraone.json');
    expect(files).not.toContain('package/dist/template-prizes/base.json');
    expect(files).toContain('package/LICENSE');
    const unwanted = /node_modules|template(-prizes)?\/(dist|data)\/|\.hydraone|\.env|\.dev\.vars|\.wrangler\/|\.test\.|\.key$|\.sk$|\.db$/;
    expect(files.filter((file) => unwanted.test(file))).toEqual([]);
  });

  it(
    'creates a game that sells a turn and plays it in the dev host',
    async () => {
      expect(await cli(root, 'create', 'neon-racer')).toMatchObject({ slug: 'neon-racer' });
      expect(await cli(project, 'doctor')).toMatchObject({ ok: true });
      // The automatic way to a head; "dev" does not create one by itself.
      expect(await cli(project, 'head', 'up')).toMatchObject({ status: 'running' });

      const running = startDev();
      const url = await running.url;
      browser = await chromium.launch();
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      let game = await openGame(page, url);

      // The game listens for this machine only, and its page still opens by the name "localhost".
      const gamePort = Number(env.PORT);
      const lan = Object.values(networkInterfaces())
        .flat()
        .find((address) => address?.family === 'IPv4' && !address.internal);
      if (lan) expect(await answers(lan.address, gamePort)).toBe(false);
      const direct = await browser.newPage();
      expect((await direct.goto(`http://localhost:${gamePort}/`))?.status()).toBe(200);
      await direct.getByText('Open this game inside HydraOne').waitFor();
      await direct.close();

      await page.getByRole('button', { name: 'Fund test ADA' }).click();
      await expect.poll(() => page.locator('#balance').textContent()).toBe('10.00 ADA');

      await game.getByRole('button', { name: 'Get runs' }).first().click();
      await game.getByRole('button', { name: 'Buy for 2 ADA' }).click();
      await game.getByText('5 runs added to your account.').waitFor({ timeout: 30_000 });
      await game.getByRole('button', { name: 'Close' }).click();

      await game.getByRole('button', { name: 'Race', exact: true }).click();
      await game.getByRole('button', { name: 'Start race' }).click();
      await game.getByText('Race over').waitFor({ timeout: RACE_TIMEOUT_MS });
      await game.getByRole('button', { name: 'Back to lobby' }).click();
      await expect.poll(() => textOf(game)).toContain('Runs left 4');
      await expect.poll(() => page.locator('#balance').textContent()).toBe('8.00 ADA');

      // Versus rooms live on a WebSocket of the game server.
      await game.getByRole('button', { name: 'Versus', exact: true }).click();
      await game.getByRole('button', { name: 'Create a room' }).click();
      await game.getByText('Share this code with the other drivers.').waitFor({ timeout: 15_000 });
      await game.getByRole('button', { name: 'Leave', exact: true }).click();

      // `test` runs next to `dev`, and neither the account nor the wallet of the player changes.
      expect(await cli(project, 'test')).toMatchObject({ ok: true });
      game = await openGame(page, url);
      expect(await textOf(game)).toContain('Balance ± 8 ADA Runs left 4');
      expect(errors).toEqual([]);

      dev!.kill('SIGINT');
      expect(await running.exit).toBe(0);
    },
    SLOW,
  );

  it(
    'creates a game whose Docker image builds and serves the UI',
    async () => {
      await exec('docker', ['build', '--quiet', '--tag', image, project], { timeout: SLOW });
      // A node that is not there: the server still serves the page and reports the lost connection.
      const variables = {
        HYDRA_NODE_URL: 'ws://127.0.0.1:1',
        HYDRA_NODE_TOKEN: 'none',
        STUDIO_ADDRESS: walletFromEnvelope(generateSigningKey()).address,
        HOST_ORIGINS: 'https://example.com',
        // The image runs in production mode.
        PUBLIC_ORIGIN: 'https://game.example.com',
        SESSION_SECRET: randomBytes(24).toString('base64url'),
      };
      const settings = Object.entries(variables).flatMap(([name, value]) => ['--env', `${name}=${value}`]);
      const { stdout } = await exec('docker', ['run', '--detach', '--publish', '127.0.0.1::3000', ...settings, image]);
      container = stdout.trim();
      const published = await exec('docker', ['port', container, '3000']);
      const base = `http://${published.stdout.split('\n')[0]!.trim()}`;

      await expect
        .poll(async () => (await fetch(`${base}/healthz`).catch(() => null))?.status, { timeout: 30_000 })
        .toBe(200);
      const html = await (await fetch(`${base}/`)).text();
      const script = /src="(\/assets\/[^"]+\.js)"/.exec(html)?.[1];
      expect(script).toBeTruthy();
      expect((await fetch(`${base}${script}`)).status).toBe(200);
    },
    SLOW,
  );
});
