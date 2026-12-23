import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

import { portFrom } from '../env.js';

export const HEXCORE_VERSION = '2.0.0';
export const HYDRA_NODE_IMAGE = 'ghcr.io/cardano-scaling/hydra-node:2.4.2';

/** How a user installs and starts a Hexcore of their own, for messages. */
export const HEXCORE_INSTALL = `npm install -g @vtechcom/hexcore@${HEXCORE_VERSION}`;
export const HEXCORE_START = 'hexcore start --host 127.0.0.1';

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
    port: portFrom(env, 'HYDRAONE_HEXCORE_PORT', 4310),
    portBase: portFrom(env, 'HYDRAONE_PORT_BASE', 24000),
  };
}
