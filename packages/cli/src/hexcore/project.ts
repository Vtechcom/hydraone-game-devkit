import { createHash } from 'node:crypto';
import { mkdir, readFile, realpath, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { CliError } from '../cli.js';
import type { HeadConnection } from '../hydra/types.js';

export interface Project {
  dir: string;
  /** `.hydraone/head.json` */
  headFile: string;
  /** Name of this project's head in Hexcore, derived from the directory. */
  headName: string;
}

export async function openProject(directory: string): Promise<Project> {
  const dir = await realpath(directory);
  return {
    dir,
    headFile: join(dir, '.hydraone', 'head.json'),
    headName: `hydraone-${createHash('sha256').update(dir).digest('hex').slice(0, 12)}`,
  };
}

export async function readConnection(project: Project): Promise<HeadConnection | undefined> {
  let raw;
  try {
    raw = await readFile(project.headFile, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
  try {
    return JSON.parse(raw) as HeadConnection;
  } catch {
    // The parser's message quotes the file, which holds the node token.
    throw new CliError(
      `${project.headFile} is not valid JSON.`,
      'Delete the file and run "hydraone head connect" or "hydraone head up".',
    );
  }
}

export async function writeConnection(project: Project, connection: HeadConnection): Promise<void> {
  const dir = join(project.dir, '.hydraone');
  await mkdir(dir, { recursive: true, mode: 0o700 });
  // The directory holds secrets, so it stays out of git even in a project that does not ignore it.
  await writeFile(join(dir, '.gitignore'), '*\n', { flag: 'wx' }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'EEXIST') throw error;
  });
  // A new file each time, so the mode applies and a reader never sees half of it.
  const temporary = `${project.headFile}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(connection, null, 2)}\n`, { mode: 0o600 });
  await rename(temporary, project.headFile);
}
