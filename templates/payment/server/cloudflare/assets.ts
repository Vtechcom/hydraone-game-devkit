// Writes the _headers file of Workers Static Assets, so that the pages Cloudflare serves without
// the Worker carry the same headers as the API. The last step of "npm run build:cloudflare".
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

import { parseBatcherUrl, parseHostOrigins } from '../config.ts'
import { securityHeaders } from '../headers.ts'
import { readWrangler } from './wrangler-config.ts'

/**
 * HOST_ORIGINS as the Worker will see it. A deployed Worker gets the "vars" of wrangler.jsonc, while
 * wrangler puts a .env file into the environment of this script for every command: only under
 * "wrangler dev" may the value come from elsewhere, and only its form is checked there. Everything
 * else, a deploy above all, is checked as a production Worker checks it.
 */
function hostOrigins(): string[] {
  const value = setting('HOST_ORIGINS')
  if (typeof value !== 'string' || !value.trim()) throw new Error('Set HOST_ORIGINS in the "vars" of wrangler.jsonc.')
  return parseHostOrigins(value, !dev)
}

/** BATCHER_URL, or nothing where the game has none or sells nothing. */
function batcherUrl(): string | undefined {
  const value = setting('BATCHER_URL')
  const selling = setting('PAYMENTS') !== 'off'
  return selling && typeof value === 'string' ? parseBatcherUrl(value, !dev) : undefined
}

function setting(name: string): unknown {
  return (dev ? localValue(name) : undefined) ?? wranglerVars()[name]
}

/** What "wrangler dev" takes over the vars: the environment, or .dev.vars. */
function localValue(name: string): string | undefined {
  const file = existsSync('.dev.vars') ? parseEnv(readFileSync('.dev.vars', 'utf8')) : {}
  return process.env[name] ?? file[name]
}

/** The "vars" of wrangler.jsonc. */
function wranglerVars(): Record<string, unknown> {
  return readWrangler(readFileSync('wrangler.jsonc', 'utf8')).vars ?? {}
}

const dev = process.env['WRANGLER_COMMAND'] === 'dev'
const headers = securityHeaders(hostOrigins(), batcherUrl())
const lines = Object.entries(headers).map(([name, value]) => `  ${name}: ${value}`)
writeFileSync('dist/cloudflare/_headers', ['/*', ...lines, ''].join('\n'))
