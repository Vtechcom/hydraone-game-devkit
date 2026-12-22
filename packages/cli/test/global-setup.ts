/*
 * Runs once for the integration project: builds the CLI, then starts one offline head in a
 * temporary devkit for the tests that need an open head. Set HYDRA_NODE_URL, HYDRA_NODE_TOKEN and
 * NODE_CARDANO_SK (path to the node's signing key) to use a head of your own instead.
 *
 * The head reaches the test files as the value "head" and, for those that read the environment
 * (tests/payment), under the same three variables.
 */
import { execFile, execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import type { TestProject } from 'vitest/node';

import { devkitConfig, HYDRA_NODE_IMAGE } from '../src/hexcore/config.js';
import { ensureInstalled } from '../src/hexcore/install.js';
import { connect } from '../src/hexcore/process.js';
import type { HeadConnection } from '../src/hydra/types.js';
import { destroyDevkit, devkitEnv, SLOW } from './devkit.js';

const exec = promisify(execFile);

/** Head numbers below this stay free: head.integration.test.ts needs the container names 1 to 5. */
const FIRST_HEAD_ID = 11;

declare module 'vitest' {
  export interface ProvidedContext {
    head: HeadConnection;
    /** Variables that point the CLI at the test devkit. */
    devkit: Record<string, string>;
  }
}

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const cli = fileURLToPath(new URL('../', import.meta.url));
  execFileSync('pnpm', ['run', 'build'], { cwd: cli, stdio: 'pipe', shell: process.platform === 'win32' });

  const root = await realpath(await mkdtemp(join(tmpdir(), 'hydraone-shared-')));
  const devkit = await devkitEnv(root, 31_000);
  const teardown = () => destroyDevkit(devkit, root);
  project.provide('devkit', devkit);

  const { HYDRA_NODE_URL, HYDRA_NODE_TOKEN, NODE_CARDANO_SK } = process.env;
  if (HYDRA_NODE_URL && HYDRA_NODE_TOKEN && NODE_CARDANO_SK) {
    project.provide('head', {
      headId: 0,
      nodeUrl: HYDRA_NODE_URL,
      nodeToken: HYDRA_NODE_TOKEN,
      nodeSigningKeyPath: NODE_CARDANO_SK,
    });
    return teardown;
  }

  try {
    const env = { ...process.env, ...devkit };
    const config = devkitConfig(env);
    await ensureInstalled(config, () => undefined);
    // Hexcore never reuses the number of a deleted head, so this moves the counter forward.
    const client = await connect(config, () => undefined);
    for (let id = 0; id < FIRST_HEAD_ID - 1; ) {
      const head = await client.createHead({
        name: 'placeholder',
        nodeCount: 1,
        chainBackend: 'offline',
        hydraNodeImage: HYDRA_NODE_IMAGE,
      });
      await client.deleteHead(head.id);
      id = head.id;
    }

    const projectDir = join(root, 'project');
    await mkdir(projectDir);
    await exec(process.execPath, [join(cli, 'dist', 'bin.js'), 'head', 'up', '--json'], {
      cwd: projectDir,
      env,
      timeout: SLOW,
    });
    const file = join(projectDir, '.hydraone', 'head.json');
    const head = JSON.parse(await readFile(file, 'utf8')) as HeadConnection;
    project.provide('head', head);
    // The workers of this run start after the setup and inherit these.
    Object.assign(process.env, {
      HYDRA_NODE_URL: head.nodeUrl,
      HYDRA_NODE_TOKEN: head.nodeToken,
      NODE_CARDANO_SK: head.nodeSigningKeyPath,
    });
  } catch (error) {
    await teardown();
    throw error;
  }
  return teardown;
}
