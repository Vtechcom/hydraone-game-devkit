// `npm run dev`: builds the UI into dist/web, rebuilds it on every change, and
// runs the game server, which serves the UI and the API on PORT. Reload the page
// to see a UI change. Stopping this process stops the server as well.
import { spawn } from 'node:child_process';
import { once } from 'node:events';

import { build } from 'vite';

// Vite sets NODE_ENV=production while it builds; the server must not inherit that.
const env = { ...process.env };
let server;
let watcher;
let stopping = false;

// Registered first, so that no signal can leave the server behind.
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => void stop(0));

// The server only serves dist/web if it exists when it starts, so build first.
function startServer() {
  if (server || stopping) return;
  server = spawn(
    process.execPath,
    ['--experimental-strip-types', '--watch', '--watch-preserve-output', 'server/index.ts'],
    { env, stdio: 'inherit' },
  );
  server.once('error', () => void stop(1));
  server.once('exit', (code) => void stop(code ?? 1));
}

watcher = await build({
  build: { watch: {} },
  plugins: [{ name: 'start-server', writeBundle: startServer }],
});

async function stop(code) {
  if (stopping) return;
  stopping = true;
  if (server && server.exitCode === null && server.signalCode === null) {
    const exited = once(server, 'exit');
    // node --watch passes SIGTERM on to the server and waits for it.
    server.kill('SIGTERM');
    await exited;
  }
  await watcher?.close();
  process.exit(code);
}
