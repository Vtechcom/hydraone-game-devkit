// Stands in for the server of the template until it exists. It follows the same contract: the
// variables of the environment, everything on PORT, and GET /healthz.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const names = ['HYDRA_NODE_URL', 'HYDRA_NODE_TOKEN', 'STUDIO_ADDRESS', 'HOST_ORIGINS', 'SESSION_SECRET', 'PORT', 'HOST'];
const missing = names.filter((name) => !process.env[name]);
if (missing.length > 0) throw new Error(`Missing ${missing.join(', ')}`);
if (process.env.FIXTURE_EXIT) process.exit(Number(process.env.FIXTURE_EXIT));

// A helper process that ignores SIGTERM, as a stuck build watcher would.
const helper = spawn(process.execPath, ['-e', 'process.on("SIGTERM", () => {}); setInterval(() => {}, 1000)'], {
  stdio: 'inherit',
});
writeFileSync('pids.json', JSON.stringify([process.pid, helper.pid]));
writeFileSync('env.json', JSON.stringify(Object.fromEntries(names.map((name) => [name, process.env[name]]))), {
  mode: 0o600,
});

createServer((request, response) => {
  response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>Fixture game</title>');
}).listen(Number(process.env.PORT), process.env.HOST, () => {
  console.log(`token=${process.env.HYDRA_NODE_TOKEN} secret=${process.env.SESSION_SECRET}`);
});
