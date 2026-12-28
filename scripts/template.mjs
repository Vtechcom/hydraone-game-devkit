// The second template, templates/prizes, holds only the files that are new in it or differ from
// templates/payment. A game made from it is the first template with those files laid over it.
//
//   node scripts/template.mjs build     lays them over each other in templates/prizes/.game
//   node scripts/template.mjs check     fails when a file of templates/payment changed under a changed copy
//   node scripts/template.mjs accept    after such a change was brought into the copy: takes it as seen
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
export const BASE = join(root, 'templates/payment');
export const PRIZES = join(root, 'templates/prizes');
/** Where the laid-over template is for the type check, the tests and "node dev.mjs". Not committed. */
export const GAME = join(PRIZES, '.game');
/** The hash of each file of templates/payment that has a changed copy, as it was when last looked at. */
const SEEN = join(PRIZES, 'base.json');

/** What the directories hold beside the template: made by running it, or for this repository only. */
const LEFT_OUT = new Set([
  'node_modules',
  'dist',
  'data',
  '.game',
  '.hydraone',
  '.wrangler',
  '.env',
  '.DS_Store',
  'base.json',
]);

const filesIn = (directory) =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (LEFT_OUT.has(entry.name)) return [];
    const path = join(directory, entry.name);
    return entry.isDirectory() ? filesIn(path) : [path];
  });

/** The files of templates/prizes, relative to it. */
export const overlay = () =>
  filesIn(PRIZES)
    .map((path) => relative(PRIZES, path).split(sep).join('/'))
    .sort();

const hashes = () =>
  Object.fromEntries(
    overlay()
      .filter((file) => existsSync(join(BASE, file)))
      .map((file) => [file, createHash('sha256').update(readFileSync(join(BASE, file))).digest('hex')]),
  );

/** The files whose first version changed since the changed copy was last looked at. */
export function unseen() {
  const now = hashes();
  const seen = existsSync(SEEN) ? JSON.parse(readFileSync(SEEN, 'utf8')) : {};
  return [...new Set([...Object.keys(now), ...Object.keys(seen)])].filter((file) => now[file] !== seen[file]).sort();
}

const COMMANDS = {
  // Writes only what differs, so that lint, the type check and the tests can run at the same time.
  build() {
    const wanted = new Map([
      ...filesIn(BASE).map((path) => [relative(BASE, path), path]),
      ...overlay().map((file) => [join(file), join(PRIZES, file)]),
    ]);
    mkdirSync(GAME, { recursive: true });
    for (const path of filesIn(GAME)) if (!wanted.has(relative(GAME, path))) rmSync(path);
    for (const [file, source] of wanted) {
      const target = join(GAME, file);
      if (existsSync(target) && readFileSync(target).equals(readFileSync(source))) continue;
      mkdirSync(dirname(target), { recursive: true });
      cpSync(source, target);
    }
    // Both templates have the same dependencies.
    try {
      symlinkSync(join(BASE, 'node_modules'), join(GAME, 'node_modules'), 'junction');
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  },
  check() {
    const changed = unseen();
    if (changed.length === 0) return;
    console.error(`Changed in templates/payment, or new in templates/prizes, and not looked at yet:\n  ${changed.join('\n  ')}`);
    console.error('Bring the change into templates/prizes, then run "node scripts/template.mjs accept".');
    process.exitCode = 1;
  },
  accept() {
    writeFileSync(SEEN, `${JSON.stringify(hashes(), null, 2)}\n`);
  },
};

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const command = COMMANDS[process.argv[2]];
  if (command) command();
  else {
    console.error('Usage: node scripts/template.mjs build|check|accept');
    process.exitCode = 2;
  }
}
