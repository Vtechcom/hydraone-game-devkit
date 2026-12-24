import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { APART, groupsFor, jobsFor } from './ci-suites.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

/** The files `entry` loads, itself included, by its relative imports. */
function closure(entry, seen = new Set()) {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  const source = readFileSync(resolve(root, entry), 'utf8');
  for (const [, specifier] of source.matchAll(/(?:from\s+|import\(\s*)'(\.[^']+)\.js'/g)) {
    closure(relative(root, resolve(root, dirname(entry), `${specifier}.ts`)), seen);
  }
  return seen;
}

describe('the choice of integration jobs', () => {
  it('runs every suite for what starts the head of the payment suites', () => {
    // bin.ts loads the command by its name, so the command is an entry of its own.
    const loaded = ['packages/cli/src/bin.ts', 'packages/cli/src/commands/head.ts', 'packages/cli/test/global-setup.ts']
      .flatMap((entry) => [...closure(entry)]);
    expect(loaded).toContain('packages/cli/src/hexcore/heads.ts');
    expect(loaded.filter((file) => !groupsFor(file).includes('payment'))).toEqual([]);
  });

  it('runs nothing only when every file is one that no suite reads', () => {
    expect(jobsFor(['apps/landing/src/main.ts', 'README.md', '.github/workflows/release.yml'])).toEqual([]);
    expect(jobsFor(['README.md', 'some/new/file'])).toEqual(jobsFor([]));
  });

  it('names payment files that exist', () => {
    expect(APART.filter((file) => !existsSync(resolve(root, file)))).toEqual([]);
  });
});
