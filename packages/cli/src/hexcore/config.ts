import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

import { CliError } from '../cli.js';

export const HEXCORE_VERSION = '2.0.0';
export const HYDRA_NODE_IMAGE = 'ghcr.io/cardano-scaling/hydra-node:2.4.2';

/** Where the devkit keeps its own Hexcore. One per machine unless HYDRAONE_HOME says otherwise. */
export interface DevkitConfig {
  /** npm prefix that holds the Hexcore package. */
  installDir: string;
  /** HEXCORE_HOME and STATE_DIR: database, heads and keys. */
  stateDir: string;
  bin: string;
  passwordFile: string;
  processFile: string;
  logFile: string;
  lockFile: string;
  /** Port of the Hexcore API (HYDRAONE_HEXCORE_PORT). */
  port: number;
  /** First port of the hydra-node containers (HYDRAONE_PORT_BASE). */
  portBase: number;
}

export function devkitConfig(env: NodeJS.ProcessEnv = process.env): DevkitConfig {
  const installDir = join(resolve(env.HYDRAONE_HOME || join(homedir(), '.hydraone')), 'hexcore');
  return {
    installDir,
    stateDir: join(installDir, 'home'),
    bin: join(installDir, 'node_modules', '@vtechcom', 'hexcore', 'dist', 'cli', 'hexcore.js'),
    passwordFile: join(installDir, 'admin-password'),
    processFile: join(installDir, 'process.json'),
    logFile: join(installDir, 'hexcore.log'),
    lockFile: join(installDir, 'lock'),
    port: port(env, 'HYDRAONE_HEXCORE_PORT', 4310),
    portBase: port(env, 'HYDRAONE_PORT_BASE', 24000),
  };
}

function port(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new CliError(`${name} is not a port number: "${raw}".`, `Set ${name} to a number from 1 to 65535, or unset it.`);
  }
  return value;
}
