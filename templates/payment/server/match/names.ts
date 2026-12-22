// The names versus play shows. A player may choose one; until then the address gives one.
import { createHash } from 'node:crypto'

import { MAX_NAME_LENGTH } from '../../src/match/protocol.ts'
import { text } from '../../src/text.ts'

const { first, second } = text.versus.callsigns

/** Always the same for an address, and says nothing about it. Two addresses can share one. */
export function callsign(address: string): string {
  const hash = createHash('sha256').update(address).digest()
  return `${first[hash[0]! % first.length]} ${second[hash[1]! % second.length]}`
}

/**
 * Latin letters, Vietnamese included, the ten digits and a few separators: what the font of the
 * game can draw. Other scripts have letters that look like these or like nothing at all.
 */
const ALLOWED = /^[A-Za-zÀ-ÖØ-öø-ƿǄ-ɏḀ-ỿ0-9 _.-]+$/u

/** The name as it is kept, or null when it cannot be one. */
export function cleanName(input: string): string | null {
  const name = input.normalize('NFKC').replace(/\s+/g, ' ').trim()
  const length = Array.from(name).length
  const allowed = ALLOWED.test(name) && /[^ _.-]/u.test(name)
  return allowed && length >= 2 && length <= MAX_NAME_LENGTH ? name : null
}

/**
 * Two names with the same key count as one name: capitals and separators do not tell names
 * apart, nor do the characters that are easy to mistake for each other.
 */
export const nameKey = (name: string) =>
  name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ _.-]+/g, '')
    .replace(/[i1]/g, 'l')
    .replace(/0/g, 'o')

/** Every name the server may give out. */
const CALLSIGNS = new Set(first.flatMap((one) => second.map((two) => nameKey(`${one} ${two}`))))

/** Names a player must not take: they would pass for a bot, for "you" or for someone else's. */
export const isReserved = (key: string) => /^(bot|you)[\dlo]*$/.test(key) || CALLSIGNS.has(key)
