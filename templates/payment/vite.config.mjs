import { defineConfig } from 'vite';

// The game server serves dist/web.
export default defineConfig({
  build: { outDir: 'dist/web', emptyOutDir: true },
});
