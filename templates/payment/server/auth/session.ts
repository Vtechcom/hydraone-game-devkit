import { randomBytes } from 'node:crypto'

import { sign, verify } from 'hono/jwt'

import { parsePlayerAddress } from '../address.ts'
import type { Db } from '../db.ts'
import { ApiError } from '../errors.ts'
import { verifySignedMessage, type SignedData } from './cip8.ts'

export const CHALLENGE_TTL_MS = 5 * 60_000
export const SESSION_TTL_SECONDS = 12 * 60 * 60

export function createSessions(db: Db, secret: string, slug: string) {
  const purge = db.prepare<[number]>('DELETE FROM auth_nonces WHERE expires_at <= ?')
  const insert = db.prepare<[string, string, number]>(
    'INSERT INTO auth_nonces (nonce, address, expires_at) VALUES (?, ?, ?)',
  )
  // Deleting is what makes the nonce single use: only one caller can get changes === 1.
  const consume = db.prepare<[string, string, number]>(
    'DELETE FROM auth_nonces WHERE nonce = ? AND address = ? AND expires_at > ?',
  )

  const messageFor = (address: string, nonce: string) => `Sign in to ${slug}\nAddress: ${address}\nNonce: ${nonce}`

  const playerAddress = (value: string) => {
    const address = parsePlayerAddress(value)
    if (!address) throw new ApiError(400, 'INVALID_ADDRESS', 'A testnet wallet address is required.')
    return address
  }

  return {
    challenge(addressText: string) {
      const address = playerAddress(addressText).bech32
      const nonce = randomBytes(16).toString('hex')
      const expiresAt = Date.now() + CHALLENGE_TTL_MS
      purge.run(Date.now())
      insert.run(nonce, address, expiresAt)
      const message = messageFor(address, nonce)
      return {
        nonce,
        message,
        payload: Buffer.from(message, 'utf8').toString('hex'),
        expiresAt: new Date(expiresAt).toISOString(),
      }
    },

    async verify(addressText: string, nonce: string, signed: SignedData) {
      const address = playerAddress(addressText)
      const invalid = new ApiError(401, 'INVALID_SIGNATURE', 'Sign-in failed. Request a new challenge and try again.')
      // Verify first, so a request with a bad signature cannot use up somebody else's nonce.
      if (!verifySignedMessage(address, messageFor(address.bech32, nonce), signed)) throw invalid
      if (consume.run(nonce, address.bech32, Date.now()).changes !== 1) throw invalid

      const expires = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
      // `aud` ties the token to this game: studios may reuse one secret for several games.
      const token = await sign({ sub: address.bech32, aud: slug, exp: expires }, secret, 'HS256')
      return { token, address: address.bech32, expiresAt: new Date(expires * 1000).toISOString() }
    },

    /** Returns the player address of a Bearer token. */
    async authenticate(authorization: string | undefined): Promise<string> {
      const token = authorization?.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : ''
      try {
        const { sub, exp } = await verify(token, secret, { alg: 'HS256', aud: slug })
        if (typeof sub !== 'string' || typeof exp !== 'number') throw new Error('incomplete token')
        return sub
      } catch {
        throw new ApiError(401, 'UNAUTHORIZED', 'Sign in again.')
      }
    },
  }
}

export type Sessions = ReturnType<typeof createSessions>
