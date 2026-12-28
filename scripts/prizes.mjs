// What the commands of the root package.json do for the second template, whose whole game only
// exists in templates/prizes/.game. Every mode first checks and builds that directory.
//
//   node scripts/prizes.mjs              only that: the tests import from it
//   node scripts/prizes.mjs lint         lints the files of templates/prizes, where they lie in .game
//   node scripts/prizes.mjs typecheck
//   node scripts/prizes.mjs build        builds its UI
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { GAME, overlay } from './template.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const template = fileURLToPath(new URL('./template.mjs', import.meta.url));
const node = (cwd, ...args) => execFileSync(process.execPath, args, { cwd, stdio: 'inherit' });
// By its path: the shims in node_modules/.bin do not work through the link of .game.
const inGame = (bin, ...args) => node(GAME, join('node_modules', bin), ...args);

const MODES = {
  lint() {
    const files = overlay()
      .filter((file) => /\.[cm]?[jt]s$/.test(file))
      .map((file) => join(GAME, file));
    if (files.length === 0) return;
    const eslint = dirname(createRequire(import.meta.url).resolve('eslint/package.json'));
    // The files are ignored for "eslint .", which cannot type them where they are written.
    node(root, join(eslint, 'bin/eslint.js'), '--no-ignore', ...files);
  },
  typecheck() {
    for (const project of ['tsconfig.json', 'src/tsconfig.json']) inGame('typescript/bin/tsc', '-p', project);
  },
  build() {
    inGame('vite/bin/vite.js', 'build');
  },
};

const mode = process.argv[2];
if (mode !== undefined && !Object.hasOwn(MODES, mode)) {
  console.error('Usage: node scripts/prizes.mjs [lint|typecheck|build]');
  process.exit(2);
}
try {
  for (const command of ['check', 'build']) node(root, template, command);
  MODES[mode]?.();
} catch {
  // What failed has said why.
  process.exitCode = 1;
}
