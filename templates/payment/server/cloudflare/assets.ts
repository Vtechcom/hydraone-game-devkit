// Writes the _headers file of Workers Static Assets, so that the pages Cloudflare serves without
// the Worker carry the same headers as the API. The last step of "npm run build:cloudflare".
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

import { parseHostOrigins } from '../config.ts'
import { securityHeaders } from '../headers.ts'

/**
 * HOST_ORIGINS as the Worker will see it. A deployed Worker gets the "vars" of wrangler.jsonc, while
 * wrangler puts a .env file into the environment of this script for every command: only under
 * "wrangler dev" may the value come from elsewhere, and only its form is checked there. Everything
 * else, a deploy above all, is checked as a production Worker checks it.
 */
function hostOrigins(): string[] {
  const dev = process.env['WRANGLER_COMMAND'] === 'dev'
  const value = (dev ? localValue() : undefined) ?? wranglerVars()['HOST_ORIGINS']
  if (typeof value !== 'string' || !value.trim()) throw new Error('Set HOST_ORIGINS in the "vars" of wrangler.jsonc.')
  return parseHostOrigins(value, !dev)
}

/** What "wrangler dev" takes over the vars: the environment, or .dev.vars. */
function localValue(): string | undefined {
  const file = existsSync('.dev.vars') ? parseEnv(readFileSync('.dev.vars', 'utf8')) : {}
  return process.env['HOST_ORIGINS'] ?? file['HOST_ORIGINS']
}

/** The "vars" of wrangler.jsonc, which is JSON with comments and trailing commas. */
function wranglerVars(): Record<string, unknown> {
  // Strings are matched first and kept, so that "//" inside one is not taken for a comment.
  const strip = (text: string, pattern: RegExp) => text.replace(pattern, (_match, string: string | undefined) => string ?? '')
  const comments = /("(?:\\.|[^"\\])*")|\/\/.*|\/\*[\s\S]*?\*\//g
  const trailingCommas = /("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g
  const json = strip(strip(readFileSync('wrangler.jsonc', 'utf8'), comments), trailingCommas)
  return (JSON.parse(json) as { vars?: Record<string, unknown> }).vars ?? {}
}

const headers = securityHeaders(hostOrigins())
const lines = Object.entries(headers).map(([name, value]) => `  ${name}: ${value}`)
writeFileSync('dist/cloudflare/_headers', ['/*', ...lines, ''].join('\n'))
