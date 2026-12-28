// @ts-check
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  // templates/prizes holds parts of a game, which have no types where they lie. scripts/prizes.mjs
  // lints them in templates/prizes/.game, the whole game.
  globalIgnores(['**/dist/**', '**/.hydraone/**', '**/.wrangler/**', 'docs/internal/**', 'templates/prizes/**']),
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs,cjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{ts,mts,cts}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
);
