// The names versus play shows. A player may choose one; until then the address gives one.
import { createHash } from 'node:crypto'

import { MAX_NAME_LENGTH } from '../../src/match/protocol.ts'
import { text } from '../../src/text.ts'

const { first, second } = text.versus.callsigns

/** Always the same for an address, and says nothing about it. */
export function callsign(address: string): string {
  const hash = createHash('sha256').update(address).digest()
  return `${first[hash[0]! % first.length]} ${second[hash[1]! % second.length]}`
}

/** The name as it is kept, or null when it cannot be one. */
export function cleanName(input: string): string | null {
  const name = input.normalize('NFC').replace(/\s+/g, ' ').trim()
  const length = Array.from(name).length
  // No combining marks or symbols: they could draw over the rest of the screen.
  const allowed = /^[\p{L}\p{N} _.-]+$/u.test(name) && /[\p{L}\p{N}]/u.test(name)
  return allowed && length >= 2 && length <= MAX_NAME_LENGTH ? name : null
}

/** Two names that fold to the same text count as one name. */
export const foldName = (name: string) => name.normalize('NFKC').toLowerCase()

/** Names a player must not take: they would pass for a bot, for "you" or for someone else's. */
export function isReserved(folded: string): boolean {
  if (/^(bot|you)( ?\d+)?$/.test(folded)) return true
  const [adjective, animal, ...rest] = folded.split(' ')
  const has = (words: readonly string[], word: string | undefined) =>
    words.some((candidate) => candidate.toLowerCase() === word)
  return rest.length === 0 && has(first, adjective) && has(second, animal)
}
