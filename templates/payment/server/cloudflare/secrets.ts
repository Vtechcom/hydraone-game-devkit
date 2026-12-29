// The secrets kept in .secrets/ of the folder of the game, one file each, as "hydraone secret save"
// writes them: for this user only and ignored by git. Their values are never printed.
import { chmodSync, lstatSync, mkdirSync, readFileSync, writeFileSync, type Stats } from 'node:fs'
import { join } from 'node:path'

export const SECRETS_FOLDER = '.secrets'

/** The value of `.secrets/<name>`, or undefined when there is no such file. */
export function readSecretFile(directory: string, name: string): string | undefined {
  const folder = join(directory, SECRETS_FOLDER)
  if (!isThere(folder, (entry) => entry.isDirectory(), SECRETS_FOLDER)) return undefined
  const file = join(folder, name)
  if (!isThere(file, (entry) => entry.isFile(), `${SECRETS_FOLDER}/${name}`)) return undefined
  const value = readFileSync(file, 'utf8').trim()
  if (!value) throw new Error(`Not deployed. ${SECRETS_FOLDER}/${name} is empty. Remove it, or store the value again.`)
  return value
}

/** Writes `.secrets/<name>`. A file that is there is never overwritten: it may hold the key to money. */
export function writeSecretFile(directory: string, name: string, value: string): string {
  const folder = join(directory, SECRETS_FOLDER)
  if (!isThere(folder, (entry) => entry.isDirectory(), SECRETS_FOLDER)) mkdirSync(folder, { mode: 0o700 })
  chmodSync(folder, 0o700)
  try {
    writeFileSync(join(folder, '.gitignore'), '*\n', { flag: 'wx' })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
  }
  writeFileSync(join(folder, name), value, { flag: 'wx', mode: 0o600 })
  return value
}

/** A link is refused: it would take a secret from, or to, somewhere else. */
function isThere(path: string, right: (entry: Stats) => boolean, shown: string): boolean {
  let entry
  try {
    entry = lstatSync(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
    throw error
  }
  if (!right(entry)) throw new Error(`Not deployed. ${shown} is a link, or something else than expected. Remove it.`)
  return true
}
