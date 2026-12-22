// Settings read from the environment. Kept free of heavy imports: doctor has to load on any machine.
import { CliError } from './cli.js';

export const DEFAULT_DEV_HOST_PORT = 4400;
const DEFAULT_GAME_PORT = 3000;

/** Port of the game that `hydraone dev` runs (PORT). */
export function gamePort(env: NodeJS.ProcessEnv = process.env): number {
  return portFrom(env, 'PORT', DEFAULT_GAME_PORT);
}

/** Port of the dev host (HYDRAONE_DEV_HOST_PORT). */
export function devHostPort(env: NodeJS.ProcessEnv = process.env): number {
  return portFrom(env, 'HYDRAONE_DEV_HOST_PORT', DEFAULT_DEV_HOST_PORT);
}

export function portFrom(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new CliError(`${name} is not a port number: "${raw}".`, `Set ${name} to a number from 1 to 65535, or unset it.`);
  }
  return value;
}
