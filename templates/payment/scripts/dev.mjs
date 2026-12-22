// `npm run dev`: runs every process of the game and stops all of them together.
import { spawn } from 'node:child_process'

/** Node arguments of each process. A frontend watcher belongs in this list too. */
const commands = [['--experimental-strip-types', '--watch', 'server/index.ts']]

const children = commands.map((args) => spawn(process.execPath, args, { stdio: 'inherit' }))

function stop(code = 0) {
  children.forEach((child) => child.kill('SIGTERM'))
  process.exitCode = code
  clearInterval(orphaned)
}

process.once('SIGINT', () => stop())
process.once('SIGTERM', () => stop())
children.forEach((child) => child.once('exit', (code) => stop(code ?? 0)))

// Some shells (dash on Linux) die on SIGTERM without passing it on, leaving this process behind.
const parent = process.ppid
const orphaned = setInterval(() => {
  if (process.ppid !== parent) stop()
}, 500)
