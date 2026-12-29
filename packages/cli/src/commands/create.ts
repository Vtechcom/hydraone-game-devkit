import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { CliError, type Output } from '../cli.js';
import {
  assertCanCreate,
  checkSlug,
  checkTemplate,
  copyTemplate,
  DEFAULT_TEMPLATE,
  SLUG_RULE,
  slugFor,
  TEMPLATE_LIST,
  titleOf,
} from '../create/project.js';

const USAGE = `Usage: hydraone create <directory> [--template <name>] [--name <slug>] [--json]

Copies a game template into a new directory, or into one that holds nothing but files of git and
of coding agents (docs/, .git, .gitignore, .claude, AGENTS.md and the like) and .secrets/, which stay as
they are. Then names the game and installs its dependencies with npm.

  --template <name>  Which game to copy (default ${DEFAULT_TEMPLATE})
  --name <slug>      Name of the game; without it, the name of the directory

Templates:
${TEMPLATE_LIST}

${SLUG_RULE}`;

export async function run(args: string[], output: Output): Promise<number> {
  const help = 'Run "hydraone create --help" to see how to use it.';
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
        name: { type: 'string' },
        template: { type: 'string', default: DEFAULT_TEMPLATE },
      },
    });
  } catch (error) {
    throw new CliError((error as Error).message, help);
  }
  const { values, positionals } = parsed;
  if (values.help) {
    output.log(USAGE);
    return 0;
  }
  const [target, extra] = positionals;
  if (!target) throw new CliError('Missing the directory of the new game.', help);
  if (extra !== undefined) throw new CliError(`Unexpected argument "${extra}".`, help);

  const json = values.json === true;
  const template = checkTemplate(values.template);
  const directory = resolve(target);
  const slug = values.name === undefined ? slugFor(directory) : checkSlug(values.name);
  const name = titleOf(slug);
  await assertCanCreate(directory);
  const addedToGitignore = await copyTemplate(directory, slug, name, template);

  if (!json) {
    output.log(`Created "${name}" (slug "${slug}") in ${directory}.`);
    if (addedToGitignore.length > 0) output.log(`Added to your .gitignore: ${addedToGitignore.join(', ')}`);
    output.log('Installing its dependencies with npm...');
  }
  await install(directory, json);

  if (json) output.log(JSON.stringify({ directory, slug, name, template, addedToGitignore }));
  else {
    const enter = directory === process.cwd() ? '' : `cd ${quoted(target)} && `;
    output.log(`\nNext: ${enter}hydraone head connect (with a head opened in Hexcore), then hydraone dev`);
  }
  return 0;
}

const quoted = (path: string) => (/\s/.test(path) ? `"${path}"` : path);

/** With --json, stdout carries the result only, so what npm prints goes to stderr. */
function install(directory: string, json: boolean): Promise<void> {
  const failed = new CliError(
    'The game was created, but "npm install" failed.',
    `Fix the problem above, then run "npm install" in ${directory}.`,
  );
  return new Promise((done, fail) => {
    const child = spawn('npm', ['install', '--no-audit', '--no-fund'], {
      cwd: directory,
      shell: process.platform === 'win32',
      stdio: ['ignore', json ? process.stderr : 'inherit', 'inherit'],
    });
    child.once('error', () => fail(failed));
    child.once('exit', (code) => (code === 0 ? done() : fail(failed)));
  });
}
