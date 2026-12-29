import { existsSync } from 'node:fs';
import { cp, lstat, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CliError } from '../cli.js';
import { openSecretsFolder, SECRETS_FOLDER } from '../secrets.js';

/** The rule of the HydraOne portal for the slug of a game. */
export const SLUG_RULE = 'A slug has 3 to 40 characters a-z, 0-9 and "-", and does not start or end with "-".';

/**
 * What a directory may already hold: the files of git and of coding agents, and the spec and secrets
 * saved before the game was made. They are left as they are.
 */
const ALLOWED_ENTRIES = new Set([
  '.git',
  '.gitignore',
  '.DS_Store',
  '.claude',
  '.agents',
  '.codex',
  '.opencode',
  '.cursor',
  'AGENTS.md',
  'CLAUDE.md',
  'skills-lock.json',
  // The spec, written before the game is made.
  'docs',
  SECRETS_FOLDER,
]);

/**
 * The templates as packaged by scripts/build.mjs, under names that npm does not leave out. The
 * second one holds only what differs, so it is laid over the first.
 */
const PAYMENT = new URL('../template/', import.meta.url);
const PRIZES = new URL('../template-prizes/', import.meta.url);
const TEMPLATES = {
  payment: { summary: 'sells turns and coins', layers: [PAYMENT] },
  prizes: {
    summary: "the same game, whose versus winners are paid in test ADA; the rest of the sales is the studio's",
    layers: [PAYMENT, PRIZES],
  },
};
export type TemplateName = keyof typeof TEMPLATES;
export const DEFAULT_TEMPLATE: TemplateName = 'payment';
/** One line for each template, for the help of "create". */
export const TEMPLATE_LIST = Object.entries(TEMPLATES)
  .map(([name, { summary }]) => `  ${name.padEnd(9)} ${summary}`)
  .join('\n');
const RENAMED = ['gitignore', 'npmrc'];
/** How many names the refusal of a directory lists. */
const LISTED = 10;

function isSlug(value: string): boolean {
  return value.length >= 3 && value.length <= 40 && /^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(value);
}

export function checkTemplate(value: string): TemplateName {
  if (Object.hasOwn(TEMPLATES, value)) return value as TemplateName;
  const names = Object.keys(TEMPLATES).join(' and ');
  throw new CliError(`Unknown template "${value}". The templates are ${names}.`, `Pass --template with one of them:\n${TEMPLATE_LIST}`);
}

/** A slug given by the user, which is taken as it is or not at all. */
export function checkSlug(value: string): string {
  if (!isSlug(value)) throw new CliError(`"${value}" is not a valid slug. ${SLUG_RULE}`, 'Pass --name with a valid slug.');
  return value;
}

/** The slug of the game in `directory`, from the name of the directory. */
export function slugFor(directory: string): string {
  const name = basename(directory);
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!isSlug(slug)) {
    throw new CliError(
      `"${name}" does not give a valid slug${slug ? ` ("${slug}")` : ''}. ${SLUG_RULE}`,
      'Choose another directory name, or pass --name <slug>.',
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

/** The names a layer of a template takes in a game, by the name each has in the package. */
async function templateEntries(layer: URL): Promise<[string, string][]> {
  if (!existsSync(layer)) {
    throw new CliError('This installation holds no game template.', 'Install the CLI again.');
  }
  const names = await readdir(layer);
  return names.map((name) => [name, RENAMED.includes(name) ? `.${name}` : name]);
}

/** Throws unless `directory` can take a new game without overwriting anything. */
export async function assertCanCreate(directory: string): Promise<void> {
  const entry = await stat(directory).catch(() => undefined);
  if (!entry) return;
  if (!entry.isDirectory()) {
    throw new CliError(`${directory} is a file.`, 'Pass a new directory, or one without files of its own.');
  }

  // The files of every template, so that the answer does not depend on which one was asked for.
  const layers = new Set(Object.values(TEMPLATES).flatMap((template) => template.layers));
  const entries = await Promise.all([...layers].map(templateEntries));
  const taken = new Set(entries.flat().map(([, name]) => name));
  const inTheWay: string[] = [];
  for (const name of (await readdir(directory)).sort()) {
    // .gitignore is merged and .secrets gets a file, which needs the real thing: writing through a
    // link would change something else.
    const own = () => lstat(join(directory, name));
    const fine =
      name === '.gitignore'
        ? (await own()).isFile()
        : ALLOWED_ENTRIES.has(name) && !taken.has(name) && (name !== SECRETS_FOLDER || (await own()).isDirectory());
    if (!fine) inTheWay.push(name);
  }
  if (inTheWay.length === 0) return;
  const more = inTheWay.length > LISTED ? ` and ${inTheWay.length - LISTED} more` : '';
  throw new CliError(
    `${directory} is not empty. In the way: ${inTheWay.slice(0, LISTED).join(', ')}${more}.`,
    'Move them away, or create the game in another directory.',
  );
}

/**
 * Copies the template into `directory` and names the game. Returns the lines added to a
 * .gitignore that was already there.
 */
export async function copyTemplate(
  directory: string,
  slug: string,
  name: string,
  template: TemplateName,
): Promise<string[]> {
  const { layers } = TEMPLATES[template];
  for (const [index, layer] of layers.entries()) {
    for (const [source, target] of await templateEntries(layer)) {
      if (target === '.gitignore') continue;
      // The first layer overwrites nothing; a later one replaces files of the layers under it.
      await cp(fileURLToPath(new URL(source, layer)), join(directory, target), {
        recursive: true,
        force: index > 0,
        errorOnExist: index === 0,
      });
    }
  }
  const added = await writeGitignore(directory, layers.findLast((layer) => existsSync(new URL('gitignore', layer)))!);

  await editJson(join(directory, 'hydraone.json'), (json) => {
    json.slug = slug;
    (json.listing as { name: Record<string, string> }).name.en = name;
  });
  await editJson(join(directory, 'package.json'), (json) => {
    json.name = slug;
  });
  await nameWorker(join(directory, 'wrangler.jsonc'), slug);
  await openSecretsFolder(directory);
  return added;
}

/**
 * Writes the .gitignore of the template. Rules that a .gitignore of the user lacks go above their
 * own, so that theirs still decide, and nothing of theirs is changed.
 */
async function writeGitignore(directory: string, layer: URL): Promise<string[]> {
  const template = await readFile(new URL('gitignore', layer), 'utf8');
  const file = join(directory, '.gitignore');
  const own = await readFile(file, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });
  if (own === undefined) {
    await writeFile(file, template, { flag: 'wx' });
    return [];
  }

  const present = new Set(own.split('\n').map((line) => line.trim()));
  const missing = template
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#') && !present.has(line));
  if (missing.length > 0) {
    // A byte order mark counts only at the start of a file.
    const mark = own.startsWith('\uFEFF') ? '\uFEFF' : '';
    const added = `# Added by "hydraone create". The rules below still apply.\n${missing.join('\n')}\n\n`;
    await writeFile(file, `${mark}${added}${own.slice(mark.length)}`);
  }
  return missing;
}

/**
 * The name of the Worker is the game's address on Cloudflare: two games of one account must not
 * share it. Edited as text, which keeps the comments of the file; the first "name" is the Worker's.
 */
async function nameWorker(file: string, slug: string): Promise<void> {
  const config = await readFile(file, 'utf8');
  await writeFile(file, config.replace(/"name": "[^"]*"/, `"name": "${slug}"`));
}

async function editJson(file: string, edit: (json: Record<string, unknown>) => void): Promise<void> {
  const json = JSON.parse(await readFile(file, 'utf8')) as Record<string, unknown>;
  edit(json);
  await writeFile(file, `${JSON.stringify(json, null, 2)}\n`);
}
