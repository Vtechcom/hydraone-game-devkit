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

/**
 * Local pages besides the dev host that may embed the game (HOST_ORIGINS, comma-separated). The
 * game lets any page listed there ask the player to sign, so only this machine is accepted.
 */
export function localHostOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const values = (env.HOST_ORIGINS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  for (const value of values) {
    const url = URL.canParse(value) ? new URL(value) : undefined;
    // `origin` drops a path, and port 80, which a browser leaves out of an origin.
    const local = url?.origin === value && url.protocol === 'http:' && url.port !== '';
    if (!local || !['localhost', '127.0.0.1'].includes(url.hostname)) {
      throw new CliError(
        `HOST_ORIGINS holds "${value}". "hydraone dev" only takes http://localhost:<port> or http://127.0.0.1:<port>.`,
        'Remove it from HOST_ORIGINS, or unset the variable, then run "hydraone dev" again.',
      );
    }
  }
  return values;
}
