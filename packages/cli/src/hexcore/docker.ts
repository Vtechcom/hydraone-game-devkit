import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { CliError } from '../cli.js';

const exec = promisify(execFile);

export async function requireDocker(): Promise<void> {
  try {
    await exec('docker', ['version', '--format', '{{.Server.Version}}'], { timeout: 30_000 });
  } catch {
    throw new CliError('Docker is not available.', 'Install or start Docker, then run the command again.');
  }
}

/**
 * Container names that look like a Hexcore node, whoever made them. The devkit only reads this list:
 * it never stops or removes a container itself.
 */
export async function hexcoreContainerNames(): Promise<Set<string>> {
  const { stdout } = await exec('docker', ['ps', '--all', '--filter', 'name=hexcore-h', '--format', '{{.Names}}']);
  return new Set(stdout.split('\n').filter((name) => /^hexcore-h\d+-n\d+$/.test(name)));
}
