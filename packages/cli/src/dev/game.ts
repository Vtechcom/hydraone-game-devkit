import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { Readable } from 'node:stream';
import { setTimeout as sleep } from 'node:timers/promises';

const STOP_TIMEOUT_MS = 5_000;

export interface Game {
  /** Resolves with what happened when the game ends, on its own or through `stop`. */
  ended: Promise<string>;
  /** Stops the script and every process it started. */
  stop(): Promise<void>;
}

export interface GameOptions {
  dir: string;
  /** The npm script of the project to run. */
  script: 'dev' | 'start';
  env: NodeJS.ProcessEnv;
  /** Values that are replaced in the game's output. */
  secrets: string[];
  stdout: (line: string) => void;
  stderr: (line: string) => void;
}

/** Runs a script of the project in a process group of its own, so that all of it can be stopped. */
export function startGame({ dir, script, env, secrets, stdout, stderr }: GameOptions): Game {
  const windows = process.platform === 'win32';
  const child = spawn('npm', ['run', script], {
    cwd: dir,
    env,
    detached: !windows,
    shell: windows,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stopping = false;
  const forward = (stream: Readable, write: (line: string) => void) => {
    createInterface({ input: stream }).on('line', (line) => {
      // What npm prints about the signal it was stopped with is noise.
      if (!stopping) write(secrets.reduce((text, secret) => text.replaceAll(secret, '[redacted]'), line));
    });
  };
  forward(child.stdout, stdout);
  forward(child.stderr, stderr);

  const ended = new Promise<string>((resolve) => {
    child.once('error', (error) => resolve(`could not be run: ${error.message}`));
    child.once('exit', (code, signal) => resolve(signal ? `was ended by ${signal}` : `exited with code ${code}`));
  });
  // Covers an exit of the CLI that skips stop(), such as an uncaught error.
  const killOnExit = () => signalTree(child, 'SIGKILL');
  process.once('exit', killOnExit);

  return {
    ended,
    async stop() {
      stopping = true;
      signalTree(child, 'SIGTERM');
      const deadline = Date.now() + STOP_TIMEOUT_MS;
      while (treeIsAlive(child) && Date.now() < deadline) await sleep(100);
      if (treeIsAlive(child)) signalTree(child, 'SIGKILL');
      // Bounded: where nothing reaps orphans, such as in some containers, a dead group stays listed.
      const gone = Date.now() + STOP_TIMEOUT_MS;
      while (treeIsAlive(child) && Date.now() < gone) await sleep(50);
      // A process that left the group could still hold the pipes and keep the CLI alive.
      child.stdout.destroy();
      child.stderr.destroy();
      process.removeListener('exit', killOnExit);
    },
  };
}

function signalTree(child: ChildProcess, signal: NodeJS.Signals): void {
  if (child.pid === undefined) return;
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
    } else {
      process.kill(-child.pid, signal);
    }
  } catch {
    // Already gone.
  }
}

function treeIsAlive(child: ChildProcess): boolean {
  if (child.pid === undefined) return false;
  if (process.platform === 'win32') return child.exitCode === null && child.signalCode === null;
  try {
    // A group exists as long as any process in it does, also after the script itself has ended.
    process.kill(-child.pid, 0);
    return true;
  } catch {
    return false;
  }
}
