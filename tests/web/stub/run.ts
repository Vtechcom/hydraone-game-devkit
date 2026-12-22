// Starts the stub: the game with the stub API on one origin, and a page that
// plays the HydraOne host on another.
//
//   pnpm --filter web-tests stub           # the game from source
//   pnpm --filter web-tests stub --built   # templates/payment/dist/web
import { resolve } from 'node:path';

import { createServer, preview, type Plugin } from 'vite';

import { stubApi } from './api.ts';

const GAME_PORT = 5188;
const HOST_PORT = 4488;
const gameRoot = resolve(import.meta.dirname, '../../../templates/payment');
// Two origins of one site, like a local dev host.
const hostOrigin = `http://localhost:${HOST_PORT}`;

const api = stubApi([hostOrigin]);
const plugin: Plugin = {
  name: 'stub-api',
  configureServer: (server) => void server.middlewares.use(api),
  configurePreviewServer: (server) => void server.middlewares.use(api),
};
const game = { host: 'localhost', port: GAME_PORT, strictPort: true };

if (process.argv.includes('--built')) {
  await preview({
    configFile: false,
    root: gameRoot,
    build: { outDir: 'dist/web' },
    preview: game,
    plugins: [plugin],
  });
} else {
  await (await createServer({ configFile: false, root: gameRoot, server: game, plugins: [plugin] })).listen();
}

const host = await createServer({
  configFile: false,
  root: resolve(import.meta.dirname, 'host'),
  cacheDir: resolve(import.meta.dirname, '../node_modules/.vite-host'),
  define: { __GAME_URL__: JSON.stringify(`http://localhost:${GAME_PORT}/`) },
  server: { host: 'localhost', port: HOST_PORT, strictPort: true },
});
await host.listen();
console.log(`Stub host: ${hostOrigin}/`);
