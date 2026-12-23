// Runs the built CLI: Docker has to be running, but no head is needed.
import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { devkitEnv, freePort } from './devkit.js';

const exec = promisify(execFile);
const bin = fileURLToPath(new URL('../dist/bin.js', import.meta.url));

interface Report {
  ok: boolean;
  checks: { name: string; status: string; message: string; fix?: string }[];
}

let empty: string;
let env: NodeJS.ProcessEnv;

beforeAll(async () => {
  // An empty directory: doctor has to work before any project exists.
  empty = await mkdtemp(join(tmpdir(), 'hydraone-doctor-'));
  env = {
    ...process.env,
    ...(await devkitEnv(empty, 23_000)),
    HYDRAONE_DEV_HOST_PORT: String(await freePort()),
    PORT: String(await freePort()),
  };
});

afterAll(async () => {
  await rm(empty, { recursive: true, force: true });
});

async function doctor(extra: NodeJS.ProcessEnv = {}): Promise<Report & { code: number }> {
  const options = { cwd: empty, env: { ...env, ...extra } };
  try {
    const { stdout } = await exec(process.execPath, [bin, 'doctor', '--json'], options);
    return { ...(JSON.parse(stdout) as Report), code: 0 };
  } catch (error) {
    const { code, stdout } = error as { code: number; stdout: string };
    return { ...(JSON.parse(stdout) as Report), code };
  }
}

describe('hydraone doctor', () => {
  it('passes on a machine that can run a head, outside a project', async () => {
    expect(await doctor()).toMatchObject({ code: 0, ok: true });
  });

  it('exits non-zero and gives the fix when a port is taken and Docker cannot be reached', async () => {
    // Listening on every address, which binding 127.0.0.1 alone does not notice on macOS.
    const taken = createServer();
    await new Promise<void>((resolve) => taken.listen(Number(env.HYDRAONE_DEV_HOST_PORT), resolve));
    try {
      const report = await doctor({ DOCKER_HOST: 'tcp://127.0.0.1:1' });

      expect(report).toMatchObject({ code: 1, ok: false });
      const failed = report.checks.filter((check) => check.status === 'fail');
      expect(failed.map((check) => check.name)).toEqual(['docker', 'ports']);
      for (const check of failed) expect(check.fix).toBeTruthy();
    } finally {
      taken.close();
    }
  });
});
