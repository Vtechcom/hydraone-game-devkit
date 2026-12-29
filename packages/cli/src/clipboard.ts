// The clipboard of this computer, through the programs the system already has. A value goes to them
// on standard input and comes back on standard output, never as an argument, and is never printed.
import { spawn } from 'node:child_process';

import { CliError } from './cli.js';

interface Tool {
  read: [string, ...string[]];
  write: [string, ...string[]];
}

const POWERSHELL: [string, ...string[]] = ['powershell', '-NoProfile', '-NonInteractive', '-Command'];
/** A program that does not come back by itself, such as one without a display, is stopped. */
const TIMEOUT_MS = 10_000;

/** The programs of this system, the preferred one first. */
function tools(): Tool[] {
  if (process.platform === 'darwin') return [{ read: ['pbpaste'], write: ['pbcopy'] }];
  if (process.platform === 'win32') {
    return [
      {
        read: [...POWERSHELL, 'Get-Clipboard'],
        write: [...POWERSHELL, 'Set-Clipboard -Value ([Console]::In.ReadToEnd())'],
      },
    ];
  }
  return [
    { read: ['wl-paste', '--no-newline'], write: ['wl-copy'] },
    { read: ['xclip', '-selection', 'clipboard', '-o'], write: ['xclip', '-selection', 'clipboard', '-i'] },
    { read: ['xsel', '--clipboard', '--output'], write: ['xsel', '--clipboard', '--input'] },
  ];
}

/** The one line that the clipboard holds. `otherwise` says how to do without the clipboard. */
export async function readClipboard(otherwise: string): Promise<string> {
  const text = await useClipboard('read', undefined, otherwise);
  const [line, more] = text
    .split(/\r?\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (line === undefined) {
    throw new CliError('The clipboard is empty.', 'Copy the value, then run the command again.');
  }
  if (more !== undefined) {
    throw new CliError('The clipboard holds more than one line.', 'Copy only the value, then run the command again.');
  }
  return line;
}

export async function writeClipboard(value: string): Promise<void> {
  await useClipboard('write', value, 'The secret stays in its file in .secrets/.');
}

/** Runs the first program that is there and does it. Returns what it wrote. */
async function useClipboard(what: keyof Tool, input: string | undefined, otherwise: string): Promise<string> {
  let found = false;
  for (const tool of tools()) {
    const result = await runProgram(tool[what], input);
    if (!result) continue;
    found = true;
    // One that is installed but cannot work, as wl-paste on X11, leaves it to the next.
    if (result.ok) return result.stdout;
  }
  const next =
    process.platform === 'linux'
      ? `Install wl-clipboard (Wayland), xclip or xsel, then run the command again. ${otherwise}`
      : `Run the command in a terminal of your desktop session. ${otherwise}`;
  if (!found) throw new CliError('No clipboard program was found.', next);
  throw new CliError(
    what === 'read' ? 'The clipboard could not be read; it may be empty.' : 'The clipboard could not be written.',
    next,
  );
}

/** Undefined when the program is not there. */
function runProgram(
  [command, ...args]: [string, ...string[]],
  input: string | undefined,
): Promise<{ ok: boolean; stdout: string } | undefined> {
  return new Promise((resolve) => {
    const reading = input === undefined;
    // A program that writes the clipboard may stay behind to serve it, and would keep a pipe of its
    // output open for as long: it gets none.
    const child = spawn(command, args, {
      stdio: [reading ? 'ignore' : 'pipe', reading ? 'pipe' : 'ignore', 'ignore'],
      timeout: TIMEOUT_MS,
    });
    const chunks: Buffer[] = [];
    child.stdout?.on('data', (chunk: Buffer) => chunks.push(chunk));
    // A program that ends early closes its input: its exit code says what happened.
    child.stdin?.on('error', () => undefined);
    child.stdin?.end(input);
    child.once('error', (error: NodeJS.ErrnoException) =>
      resolve(error.code === 'ENOENT' ? undefined : { ok: false, stdout: '' }),
    );
    child.once('close', (code) => resolve({ ok: code === 0, stdout: Buffer.concat(chunks).toString('utf8') }));
  });
}
