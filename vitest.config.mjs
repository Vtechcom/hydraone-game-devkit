import { configDefaults, defineConfig } from 'vitest/config';

// Tests that need Docker or a running head are named *.integration.test.ts.
const integration = '**/*.integration.test.ts';
// The second template laid over the first. Its tests are in tests/prizes, which imports from it.
const exclude = [...configDefaults.exclude, '**/.game/**', integration];

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', exclude } },
      {
        test: {
          name: 'integration',
          // No "exclude" here: it would override the --exclude of the CI jobs (scripts/ci-suites.mjs).
          include: [integration],
          testTimeout: 120_000,
          hookTimeout: 120_000,
          // Test files share the hexcore-hN container names of one Docker daemon.
          fileParallelism: false,
          sequence: { groupOrder: 1 },
          // Builds the CLI and starts the offline head that the files share.
          globalSetup: ['packages/cli/test/global-setup.ts'],
        },
      },
    ],
  },
});
