import { existsSync } from 'node:fs';
import { cp, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CliError } from '../cli.js';

/** The rule of the HydraOne portal for the slug of a game. */
export const SLUG_RULE = 'A slug has 3 to 40 characters a-z, 0-9 and "-", and does not start or end with "-".';

/** What a directory may already hold and still count as empty: a fresh repository or worktree. */
const IGNORED_ENTRIES = new Set(['.git', '.DS_Store']);

/** The template as packaged by scripts/build.mjs, under names that npm does not leave out. */
const TEMPLATE = new URL('../template/', import.meta.url);
const RENAMED = ['gitignore', 'npmrc'];

/** The slug of the game in `directory`, from the name of the directory. */
export function slugFor(directory: string): string {
  const name = basename(directory);
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length < 3 || slug.length > 40) {
    throw new CliError(
      `"${name}" does not give a valid slug${slug ? ` ("${slug}")` : ''}. ${SLUG_RULE}`,
      'Choose another directory name.',
    );
  }
  return slug;
}

/** "neon-racer" becomes "Neon Racer". */
export function titleOf(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join(' ');
}

/** Throws unless `directory` can take a new game. */
export async function assertEmpty(directory: string): Promise<void> {
  const entry = await stat(directory).catch(() => undefined);
  if (!entry) return;
  const next = 'Pass a new or an empty directory.';
  if (!entry.isDirectory()) throw new CliError(`${directory} is a file.`, next);
  if ((await readdir(directory)).some((name) => !IGNORED_ENTRIES.has(name))) {
    throw new CliError(`${directory} is not empty.`, next);
  }
}

/** Copies the template into `directory` and names the game. */
export async function copyTemplate(directory: string, slug: string, name: string): Promise<void> {
  if (!existsSync(TEMPLATE)) {
    throw new CliError('This installation holds no game template.', 'Install the CLI again.');
  }
  await cp(fileURLToPath(TEMPLATE), directory, { recursive: true });
  for (const file of RENAMED) await rename(join(directory, file), join(directory, `.${file}`));

  await editJson(join(directory, 'hydraone.json'), (json) => {
    json.slug = slug;
    (json.listing as { name: Record<string, string> }).name.en = name;
  });
  await editJson(join(directory, 'package.json'), (json) => {
    json.name = slug;
  });
}

async function editJson(file: string, edit: (json: Record<string, unknown>) => void): Promise<void> {
  const json = JSON.parse(await readFile(file, 'utf8')) as Record<string, unknown>;
  edit(json);
  await writeFile(file, `${JSON.stringify(json, null, 2)}\n`);
}
