import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

import { CliError } from './cli.js';

/**
 * Reads one line that holds a secret. On a terminal nothing typed or pasted is shown; otherwise
 * one line is taken from the pipe. `prompt` goes to stderr, so that stdout stays for the result.
 */
export function readSecretLine(prompt: string): Promise<string> {
  const input = process.stdin;
  const terminal = input.isTTY === true;
  // The line editor echoes into this, which drops everything.
  const hidden = new Writable({ write: (_chunk, _encoding, done) => done() });
  const lines = createInterface({ input, ...(terminal ? { output: hidden } : {}), terminal });
  // Written after the terminal stopped echoing, so that a quick paste is not shown either.
  process.stderr.write(prompt);

  return new Promise((resolve, reject) => {
    let line: string | undefined;
    let interrupted = false;
    lines.once('line', (text) => {
      line = text;
      lines.close();
    });
    lines.once('SIGINT', () => {
      interrupted = true;
      lines.close();
    });
    lines.once('close', () => {
      // The Enter of the user was not echoed either.
      if (terminal) process.stderr.write('\n');
      if (interrupted) reject(new CliError('Cancelled; nothing was changed.', 'Run the command again when ready.'));
      else if (!line?.trim()) reject(new CliError('Nothing was pasted.', 'Run the command again and paste it when asked.'));
      else resolve(line);
    });
  });
}
