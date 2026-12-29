// Builds the CLI into dist/, with the dev host page and the game templates that `create` copies.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { overlay, PRIZES } from '../../../scripts/template.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const template = join(root, '../../templates/payment');
const out = join(root, 'dist');

// What a game consists of. Anything else in the template directory (node_modules, dist, the data
// and keys of a game that was run there) stays out of the package.
const FILES = [
  '.dockerignore',
  'Dockerfile',
  'dev.mjs',
  'hydraone.json',
  'index.html',
  'package.json',
  'public',
  'server',
  'src',
  'tsconfig.json',
  'vite.config.mjs',
  'wrangler.jsonc',
];
// npm leaves these two names out of a package, so they travel under another one.
const RENAMED = ['.gitignore', '.npmrc'];

rmSync(out, { recursive: true, force: true });

const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
for (const project of ['tsconfig.build.json', 'src/dev-host/page/tsconfig.json']) {
  execFileSync(process.execPath, [tsc, '-p', project], { cwd: root, stdio: 'inherit' });
}
for (const file of ['index.html', 'style.css']) {
  cpSync(join(root, 'src/dev-host/page', file), join(out, 'dev-host/page', file));
}

mkdirSync(join(out, 'template'), { recursive: true });
for (const file of FILES) {
  cpSync(join(template, file), join(out, 'template', file), {
    recursive: true,
    // Hidden files and tests inside the source directories are not part of a game.
    filter: (source) => source === join(template, file) || !/^\.|\.test\./.test(basename(source)),
  });
}
for (const file of RENAMED) cpSync(join(template, file), join(out, 'template', file.slice(1)));

// The second template: only what it lays over the first, under the same rules.
for (const file of overlay()) {
  const renamed = RENAMED.includes(file);
  if (!renamed && file.split('/').some((part) => /^\.|\.test\./.test(part))) continue;
  // A new entry at the top of a game is added to FILES, so that a stray file is not published.
  if (!renamed && !FILES.includes(file.split('/')[0])) {
    throw new Error(`templates/prizes/${file} is not one of the files a game consists of.`);
  }
  cpSync(join(PRIZES, file), join(out, 'template-prizes', renamed ? file.slice(1) : file));
}
