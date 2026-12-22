import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, open, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

import { CliError } from '../cli.js';
import { HexcoreClient, isHealthy } from './client.js';
import type { DevkitConfig } from './config.js';
import { isAlive } from './lock.js';

const exec = promisify(execFile);

const START_TIMEOUT_MS = 90_000;
const STOP_TIMEOUT_MS = 20_000;

export interface HexcoreProcess {
  pid: number;
  port: number;
}

/** Passed on from the user's environment. Anything else could silently reconfigure Hexcore. */
const INHERITED = [
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'TMPDIR',
  'TEMP',
  'TMP',
  'LANG',
  'SystemRoot',
  'USERPROFILE',
  'APPDATA',
  'XDG_RUNTIME_DIR',
  'DOCKER_HOST',
  'DOCKER_SOCKET',
  'DOCKER_CONFIG',
];

/** The devkit's Hexcore process, if it is alive. */
export async function findProcess(config: DevkitConfig): Promise<HexcoreProcess | undefined> {
  let record: HexcoreProcess;
  try {
    record = JSON.parse(await readFile(config.processFile, 'utf8')) as HexcoreProcess;
  } catch {
    // Missing, or cut short by a command that was killed while writing it.
    return undefined;
  }
  return (await isOurs(config, record.pid)) ? record : undefined;
}

/** A pid can be reused after a reboot, so the command line has to name this installation. */
async function isOurs(config: DevkitConfig, pid: number): Promise<boolean> {
  if (!isAlive(pid)) return false;
  if (process.platform === 'win32') return true;
  try {
    const { stdout } = await exec('ps', ['-ww', '-p', String(pid), '-o', 'command=']);
    return stdout.includes(config.bin);
  } catch {
    return false;
  }
}

/** Signs in to the devkit's Hexcore, starting it first when it is not running. */
export async function connect(config: DevkitConfig, progress: (message: string) => void): Promise<HexcoreClient> {
  let running = await findProcess(config);
  if (running && !(await waitUntilHealthy(running.port, 10_000, () => false))) {
    await stopProcess(config, running);
    running = undefined;
  }
  const port = running?.port ?? (await start(config, progress));
  return login(config, port);
}

export async function login(config: DevkitConfig, port: number): Promise<HexcoreClient> {
  try {
    return await HexcoreClient.login(port, await readFile(config.passwordFile, 'utf8'));
  } catch (error) {
    throw new CliError(
      `Could not sign in to the devkit's Hexcore on port ${port}: ${(error as Error).message}`,
      `Stop the Hexcore process listed in ${config.processFile}, then run the command again.`,
    );
  }
}

async function start(config: DevkitConfig, progress: (message: string) => void): Promise<number> {
  const { port } = config;
  if (!(await isPortFree(port))) {
    throw new CliError(
      `Port ${port} is already in use by another program.`,
      'Stop that program, or set HYDRAONE_HEXCORE_PORT to a free port, then run the command again.',
    );
  }
  progress(`Starting Hexcore on port ${port}...`);
  await mkdir(config.stateDir, { recursive: true, mode: 0o700 });

  const inherited = Object.fromEntries(
    INHERITED.flatMap((name) => (process.env[name] === undefined ? [] : [[name, process.env[name]]])),
  );
  const log = await open(config.logFile, 'w', 0o600);
  const child = spawn(process.execPath, [config.bin, 'start', '--no-supervisor', '--no-web'], {
    // Hexcore reads a .env from its working directory, so it must not run in the project.
    cwd: config.stateDir,
    env: {
      ...inherited,
      HEXCORE_HOME: config.stateDir,
      STATE_DIR: config.stateDir,
      HOST: '127.0.0.1',
      PORT: String(port),
      PORT_BASE: String(config.portBase),
      CHAIN_BACKEND: 'offline',
      CARDANO_NETWORK: 'preprod',
      ADMIN_PASSWORD: await adminPassword(config),
      UPDATE_CHECK: 'off',
    },
    detached: true,
    stdio: ['ignore', log.fd, log.fd],
  });
  let exited = false;
  child.on('exit', () => (exited = true));
  child.on('error', () => (exited = true));
  child.unref();
  await log.close();
  if (child.pid !== undefined) {
    await writeFile(config.processFile, JSON.stringify({ pid: child.pid, port } satisfies HexcoreProcess));
  }

  if (!(await waitUntilHealthy(port, START_TIMEOUT_MS, () => exited))) {
    child.kill('SIGKILL');
    await rm(config.processFile, { force: true });
    throw new CliError('Hexcore did not start.', `Read ${config.logFile} for the reason, then run the command again.`);
  }
  return port;
}

export async function stopProcess(config: DevkitConfig, running: HexcoreProcess): Promise<void> {
  signal(running.pid, 'SIGTERM');
  const deadline = Date.now() + STOP_TIMEOUT_MS;
  while (isAlive(running.pid) && Date.now() < deadline) await sleep(200);
  if (isAlive(running.pid)) signal(running.pid, 'SIGKILL');
  await rm(config.processFile, { force: true });
}

function signal(pid: number, name: NodeJS.Signals): void {
  try {
    process.kill(pid, name);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error;
  }
}

async function waitUntilHealthy(port: number, timeoutMs: number, gaveUp: () => boolean): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline && !gaveUp()) {
    if (await isHealthy(port)) return true;
    await sleep(300);
  }
  return false;
}

async function adminPassword(config: DevkitConfig): Promise<string> {
  try {
    await writeFile(config.passwordFile, randomBytes(24).toString('base64url'), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
  return readFile(config.passwordFile, 'utf8');
}

function isPortFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once('error', () => resolve(false));
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)));
  });
}
