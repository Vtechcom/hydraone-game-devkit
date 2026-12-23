// Writes the _headers file of Workers Static Assets, so that the pages Cloudflare serves without
// the Worker carry the same headers as the API. The last step of "npm run build:cloudflare".
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

import { parseHostOrigins } from '../config.ts'
import { securityHeaders } from '../headers.ts'

/** HOST_ORIGINS as the Worker will see it. Only its form is checked: the Worker checks the rest. */
function hostOrigins(): string {
  const local = process.env['WRANGLER_COMMAND'] === 'dev' && existsSync('.dev.vars')
  const value =
    process.env['HOST_ORIGINS'] ??
    (local ? parseEnv(readFileSync('.dev.vars', 'utf8'))['HOST_ORIGINS'] : undefined) ??
    wranglerVars()['HOST_ORIGINS']
  if (typeof value !== 'string' || !value.trim()) throw new Error('Set HOST_ORIGINS in the "vars" of wrangler.jsonc.')
  return value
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

const headers = securityHeaders(parseHostOrigins(hostOrigins(), false))
const lines = Object.entries(headers).map(([name, value]) => `  ${name}: ${value}`)
writeFileSync('dist/cloudflare/_headers', ['/*', ...lines, ''].join('\n'))
