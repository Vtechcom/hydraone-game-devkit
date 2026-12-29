// "npm run deploy": puts the game on Cloudflare's free plan, or a new version of it online.
// "npm run deploy -- --dry-run" only builds and packs it. Without a terminal it shows what it would
// do, and "-- --yes" does it. The steps and their options are in deploy-flow.ts.
import { resolve as resolvePath } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

import { deploy } from './deploy-flow.ts'
import { WRANGLER } from './wrangler-config.ts'

/** One question at a time, so that the terminal is wrangler's while it runs. */
function ask(question: string): Promise<string> {
  const terminal = createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve) => {
    // Ctrl+D closes without an answer, which counts as "no".
    terminal.once('close', () => resolve(''))
    // Every question comes before the deployment.
    terminal.once('SIGINT', () => {
      console.log('\nStopped. Nothing was put online.')
      process.exit(130)
    })
    terminal.question(question, (answer) => {
      resolve(answer)
      terminal.close()
    })
  })
}

process.exitCode = await deploy(process.argv.slice(2), {
  // Without the slash at the end: it is shown to the person.
  directory: resolvePath(fileURLToPath(new URL('../../', import.meta.url))),
  interactive: Boolean(process.stdin.isTTY && process.stdout.isTTY),
  nodeVersion: process.versions.node,
  env: process.env,
  wrangler: ['npx', '--yes', WRANGLER],
  log: (message) => console.log(message),
  ask,
  fetch,
  health: { everyMs: 3_000, forMs: 4 * 60_000 },
})
