import { defineConfig } from 'vite';

// The game server serves dist/web. During `vite` development its API is proxied.
const server = `http://127.0.0.1:${process.env.PORT ?? 3000}`;

export default defineConfig({
  build: { outDir: 'dist/web', emptyOutDir: true },
  server: { proxy: { '/api': server, '/healthz': server } },
});
