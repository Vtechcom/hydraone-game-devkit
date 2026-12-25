import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { totalmem } from 'node:os';
import { promisify } from 'node:util';

import { devHostPort, gamePort } from '../env.js';
import { devkitConfig, HEXCORE_INSTALL, HEXCORE_START, HEXCORE_VERSION } from '../hexcore/config.js';
import { isInstalled } from '../hexcore/install.js';
import { findProcess } from '../hexcore/process.js';
import { isPortFree } from '../ports.js';

const exec = promisify(execFile);

const GIB = 1024 ** 3;
/**
 * About twice what hydra-node, Hexcore, the dev host and the template's game used together, measured
 * on macOS arm64 (about 0.7 GB). It only warns: a lower limit has not been measured.
 */
const RECOMMENDED_MEMORY = 1.5 * GIB;

export interface Check {
  name: 'node' | 'docker' | 'hexcore' | 'ports' | 'memory' | 'batcher' | 'fees';
  status: 'ok' | 'warn' | 'fail';
  message: string;
  /** What the user should do, for `warn` and `fail`. */
  fix?: string;
}

/** Checks what a local head needs from this machine. No project is required. */
export async function checkMachine(): Promise<Check[]> {
  const docker = await checkDocker();
  return [
    checkNode(process.versions.node),
    docker,
    await checkHexcore(),
    ...(await checkPorts()),
    await checkMemory(docker.status === 'ok'),
  ];
}

/**
 * The template's SQLite driver (better-sqlite3 13) needs Node-API 10, which arrived in 22.14. On
 * older releases the game server crashes without a message. The `engines` of this package agree.
 */
export function checkNode(version: string): Check {
  const [major = 0, minor = 0] = version.split('.').map(Number);
  if (major >= 24 || (major === 22 && minor >= 14)) {
    return { name: 'node', status: 'ok', message: `Node.js ${version}` };
  }
  return {
    name: 'node',
    status: 'fail',
    message: `Node.js ${version} is not supported; 22.14 or newer, or 24, is needed.`,
    fix: 'Update to the latest Node.js 22 or 24: https://nodejs.org/en/download',
  };
}

async function checkDocker(): Promise<Check> {
  const fail = (message: string, fix: string): Check => ({ name: 'docker', status: 'fail', message, fix });
  let version;
  try {
    const { stdout } = await exec('docker', ['version', '--format', '{{.Server.Version}}'], { timeout: 30_000 });
    version = stdout.trim();
  } catch (error) {
    const { code, stderr } = error as { code?: string; stderr?: string };
    if (code === 'ENOENT') {
      return fail(
        'Docker is not installed.',
        process.platform === 'linux'
          ? 'Install Docker Engine: https://docs.docker.com/engine/install/'
          : 'Install Docker Desktop: https://docs.docker.com/get-started/get-docker/',
      );
    }
    if (process.platform === 'linux' && /permission denied/i.test(stderr ?? '')) {
      return fail(
        'This user may not use Docker.',
        'Run "sudo usermod -aG docker $USER", then sign out and in again.',
      );
    }
    return fail(
      'Docker is not running or cannot be reached.',
      process.platform === 'linux'
        ? 'Start it, for example with "sudo systemctl start docker".'
        : 'Start Docker Desktop and wait until it reports that it is running.',
    );
  }

  // Hexcore talks to Docker through a socket and reads only DOCKER_SOCKET, not the docker context.
  const socket = process.env.DOCKER_SOCKET || '/var/run/docker.sock';
  if (process.platform !== 'win32' && !existsSync(socket)) {
    return fail(
      `The Docker socket ${socket} does not exist.`,
      'Set DOCKER_SOCKET to the path shown by "docker context inspect --format \'{{.Endpoints.docker.Host}}\'", without "unix://".',
    );
  }
  return { name: 'docker', status: 'ok', message: `Docker ${version}` };
}

/** The port Hexcore listens on unless told otherwise. */
const HEXCORE_PORT = 4000;

/**
 * The Hexcore a user runs for "head connect". Never a failure: "head up" brings its own.
 */
async function checkHexcore(): Promise<Check> {
  const warn = (message: string, fix: string): Check => ({ name: 'hexcore', status: 'warn', message, fix });
  const running = await isHexcore(HEXCORE_PORT);
  const where = running ? ` It is running at http://localhost:${HEXCORE_PORT}.` : '';
  let version;
  try {
    const { stdout } = await exec('hexcore', ['--version'], { timeout: 30_000, shell: process.platform === 'win32' });
    version = stdout.trim().split('\n')[0]!;
  } catch {
    return warn(
      `No "hexcore" command found.${where} "hydraone head connect" needs a Hexcore; "hydraone head up" brings its own.`,
      `${HEXCORE_INSTALL}, then ${HEXCORE_START}`,
    );
  }
  // Betas of 2.0.0 and older releases are not supported.
  if (!/^([2-9]|[1-9]\d+)\.\d+\.\d+$/.test(version)) {
    return warn(`hexcore ${version} is older than the devkit expects.${where}`, HEXCORE_INSTALL);
  }
  if (!running && !(await isPortFree(HEXCORE_PORT))) {
    return warn(
      `hexcore ${version}. Another program uses port ${HEXCORE_PORT}, where Hexcore listens.`,
      `Stop that program, or start Hexcore on another port: ${HEXCORE_START} --port <port>`,
    );
  }
  if (version.startsWith('2.0.')) {
    return warn(
      `hexcore ${version} works; the devkit describes the screens of ${HEXCORE_VERSION}.${where}`,
      `To upgrade, stop Hexcore, then run: ${HEXCORE_INSTALL} (heads, keys and tokens are kept)`,
    );
  }
  return { name: 'hexcore', status: 'ok', message: `hexcore ${version}.${where}` };
}

/** Whether Hexcore, and not some other program, answers on `port`. */
async function isHexcore(port: number): Promise<boolean> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(2000) });
    const body = (await response.json()) as { data?: { chainBackend?: unknown } };
    return typeof body.data?.chainBackend === 'string';
  } catch {
    return false;
  }
}

async function checkPorts(): Promise<Check[]> {
  const config = devkitConfig();
  const running = await findProcess(config);
  const busy: Check[] = [];
  const need = async (port: number, use: string, fix: string) => {
    if (!(await isPortFree(port))) {
      busy.push({ name: 'ports', status: 'fail', message: `Port ${port} (${use}) is already in use.`, fix });
    }
  };

  if (running?.port !== config.port) {
    await need(config.port, 'Hexcore', 'Stop the program using it, or set HYDRAONE_HEXCORE_PORT to a free port.');
  }
  await need(
    devHostPort(),
    'dev host',
    'Stop the program using it. If it is another "hydraone dev", stop that one with Ctrl+C.',
  );
  await need(gamePort(), 'game', 'Stop the program using it, or set PORT to a free port.');
  // Once the devkit has run, these ports belong to its own heads.
  if (!isInstalled(config)) {
    for (const port of [config.portBase, config.portBase + 1, config.portBase + 2]) {
      await need(port, 'hydra-node', 'Stop the program using it, or set HYDRAONE_PORT_BASE to a free range.');
    }
  }
  return busy.length > 0 ? busy : [{ name: 'ports', status: 'ok', message: 'The ports the devkit needs are free.' }];
}

/** Containers run in a virtual machine on macOS and Windows, so Docker's own memory counts too. */
async function checkMemory(dockerReachable: boolean): Promise<Check> {
  let available = totalmem();
  if (dockerReachable) {
    const { stdout } = await exec('docker', ['info', '--format', '{{.MemTotal}}'], { timeout: 30_000 });
    available = Math.min(available, Number(stdout.trim()) || available);
  }
  const message = `${(available / GIB).toFixed(1)} GB of memory for the head and the game.`;
  if (available >= RECOMMENDED_MEMORY) return { name: 'memory', status: 'ok', message };
  return {
    name: 'memory',
    status: 'warn',
    message,
    fix: 'If the game is slow or stops, close other programs or give Docker more memory in its settings.',
  };
}
