// The headers of the built files on Cloudflare: wrangler puts a .env file into the environment of the
// script that writes them, and only the "vars" of wrangler.jsonc reach a deployed Worker.
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterAll, describe, expect, it } from 'vitest'

const template = new URL('../../templates/payment/', import.meta.url)
const script = fileURLToPath(new URL('server/cloudflare/assets.ts', template))
const config = readFileSync(new URL('wrangler.jsonc', template), 'utf8')

const game = mkdtempSync(join(tmpdir(), 'assets-test-'))
mkdirSync(join(game, 'dist', 'cloudflare'), { recursive: true })
afterAll(() => rmSync(game, { recursive: true, force: true }))

/** Runs the script as wrangler's build does, and returns who may frame the built files. */
function framedBy(command: string | undefined, wranglerJsonc = config): string {
  writeFileSync(join(game, 'wrangler.jsonc'), wranglerJsonc)
  const run = spawnSync(process.execPath, ['--experimental-strip-types', script], {
    cwd: game,
    // As after wrangler has loaded a .env file of this machine.
    env: { PATH: process.env['PATH'], HOST_ORIGINS: 'http://localhost:4400', WRANGLER_COMMAND: command },
    encoding: 'utf8',
  })
  if (run.status !== 0) return run.stderr
  return /frame-ancestors (.*)/.exec(readFileSync(join(game, 'dist', 'cloudflare', '_headers'), 'utf8'))![1]!
}

describe('the _headers of the built files', () => {
  it('takes only the vars of wrangler.jsonc, checked as production, unless under "wrangler dev"', () => {
    for (const command of ['deploy', 'versions upload', undefined]) {
      expect(framedBy(command), command).toBe('https://beta.hydraone.app')
    }
    expect(framedBy('dev')).toBe('http://localhost:4400')

    const local = config.replace('"https://beta.hydraone.app"', '"http://localhost:4400"')
    expect(framedBy('deploy', local)).toContain('HOST_ORIGINS must not contain localhost in production')
  })
})
