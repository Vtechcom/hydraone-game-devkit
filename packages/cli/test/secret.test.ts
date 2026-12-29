import { chmod, mkdir, mkdtemp, readdir, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { run } from '../src/cli.js';

const VALUE = 'hxn_c2VjcmV0LW9mLXRoZS10ZXN0';

// The clipboard programs are stand-ins on PATH, which holds nothing else: the real one is not touched.
describe.skipIf(process.platform === 'win32')('hydraone secret', () => {
  let root: string;
  let project: string;
  let clipboard: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'hydraone-secret-'));
    project = join(root, 'game');
    const bin = join(root, 'bin');
    clipboard = join(root, 'clipboard');
    await mkdir(project);
    await mkdir(bin);
    const stubs = { pbpaste: 'exec /bin/cat', pbcopy: 'exec /bin/cat >', 'wl-paste': 'exec /bin/cat', 'wl-copy': 'exec /bin/cat >' };
    for (const [name, script] of Object.entries(stubs)) {
      await writeFile(join(bin, name), `#!/bin/sh\n${script} '${clipboard}'\n`);
      await chmod(join(bin, name), 0o755);
    }
    vi.stubEnv('PATH', bin);
    vi.spyOn(process, 'cwd').mockReturnValue(project);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    await rm(root, { recursive: true, force: true });
  });

  async function hydraone(...args: string[]) {
    const said: string[] = [];
    const keep = (message: string) => void said.push(message);
    const code = await run(args, { log: keep, error: keep });
    return { code, said: said.join('\n') };
  }

  it('saves from the clipboard, copies back and lists names, without ever saying the value', async () => {
    await writeFile(clipboard, `\n${VALUE}\n`);
    const saved = await hydraone('secret', 'save', 'HYDRA_NODE_TOKEN', '--clipboard');
    expect(saved).toEqual({ code: 0, said: 'Saved HYDRA_NODE_TOKEN in .secrets/HYDRA_NODE_TOKEN.' });

    const folder = join(project, '.secrets');
    expect(await readFile(join(folder, 'HYDRA_NODE_TOKEN'), 'utf8')).toBe(VALUE);
    expect(await readFile(join(folder, '.gitignore'), 'utf8')).toBe('*\n');
    expect((await stat(folder)).mode & 0o777).toBe(0o700);
    expect((await stat(join(folder, 'HYDRA_NODE_TOKEN'))).mode & 0o777).toBe(0o600);
    expect((await readdir(folder)).sort()).toEqual(['.gitignore', 'HYDRA_NODE_TOKEN']);

    await writeFile(clipboard, '');
    const copied = await hydraone('secret', 'copy', 'HYDRA_NODE_TOKEN', '--json');
    expect(copied).toEqual({ code: 0, said: '{"copied":"HYDRA_NODE_TOKEN"}' });
    expect(await readFile(clipboard, 'utf8')).toBe(VALUE);
    expect(await hydraone('secret', 'list', '--json')).toEqual({ code: 0, said: '{"secrets":["HYDRA_NODE_TOKEN"]}' });
  });

  it('refuses a value on the command line, a name outside the folder and a link, without quoting', async () => {
    for (const args of [['save', 'TOKEN', VALUE], ['save', `ws://x/?X-Api-Key=${VALUE}`], [VALUE], ['save', `--${VALUE}`]]) {
      const refused = await hydraone('secret', ...args, '--json');
      expect(refused.code).toBe(1);
      expect(refused.said).not.toContain(VALUE);
    }

    await writeFile(clipboard, `${VALUE}\nsecond line\n`);
    const two = await hydraone('secret', 'save', 'TOKEN', '--clipboard');
    expect(two.said).toContain('more than one line');
    expect(two.said).not.toContain(VALUE);

    await writeFile(clipboard, VALUE);
    await mkdir(join(project, '.secrets'));
    await symlink(join(root, 'elsewhere'), join(project, '.secrets', 'TOKEN'));
    expect((await hydraone('secret', 'save', 'TOKEN', '--clipboard')).said).toContain('is a link');
    expect(await readdir(root)).not.toContain('elsewhere');
  });
});
