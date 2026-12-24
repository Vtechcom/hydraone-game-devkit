import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

import { sign, verify } from 'hono/jwt'

import { parsePlayerAddress } from '../address.ts'
import type { Db } from '../db.ts'
import { ApiError } from '../errors.ts'
import { checkSignedMessage, type SignedData } from './cip8.ts'

export const CHALLENGE_TTL_MS = 5 * 60_000
export const SESSION_TTL_SECONDS = 12 * 60 * 60

export function createSessions(db: Db, secret: string, slug: string) {
  // A challenge is not stored: its nonce proves by itself that this server issued it, for whom and
  // until when. Only used nonces are written down, until they would have expired anyway.
  const purge = db.prepare<[number]>('DELETE FROM auth_nonces WHERE expires_at <= ?')
  // The primary key is what makes a nonce single use: only one caller can get changes === 1.
  const use = db.prepare<[string, string, number]>(
    'INSERT INTO auth_nonces (nonce, address, expires_at) VALUES (?, ?, ?) ON CONFLICT (nonce) DO NOTHING',
  )

  // The web address is for the player to read: a signature asked for by another site shows ours.
  // It is that of PUBLIC_ORIGIN, which production requires. Without it, in local development, it is
  // the Host header, which whoever calls the server chooses. Either way nothing stops a player from
  // signing without reading it.
  const messageFor = (address: string, host: string, nonce: string) =>
    `Sign in to ${slug}\nWeb address: ${host}\nAddress: ${address}\nNonce: ${nonce}`

  const macOf = (address: string, host: string, expiresAt: string, random: string) =>
    createHmac('sha256', secret).update(`challenge|${slug}|${address}|${host}|${expiresAt}|${random}`).digest('hex')

  /** The web address of the game. Only characters a host name and port can have. */
  const webAddress = (value: string | undefined) => {
    if (!value || value.length > 253 || !/^[A-Za-z0-9.:_[\]-]+$/.test(value)) {
      throw new ApiError(400, 'INVALID_REQUEST', 'The Host header is missing or not a web address.')
    }
    return value.toLowerCase()
  }

  /** The expiry time of a nonce this server issued for `address` at `host`, or null. */
  function expiryOf(address: string, host: string, nonce: string): number | null {
    const [expiresAt = '', random = '', mac = '', ...rest] = nonce.split('.')
    const expected = Buffer.from(macOf(address, host, expiresAt, random))
    const given = Buffer.from(mac)
    if (rest.length > 0 || given.length !== expected.length || !timingSafeEqual(given, expected)) return null
    return Number(expiresAt) > Date.now() ? Number(expiresAt) : null
  }

  const playerAddress = (value: string) => {
    const address = parsePlayerAddress(value)
    if (!address) throw new ApiError(400, 'INVALID_ADDRESS', 'A testnet wallet address is required.')
    return address
  }

  return {
    challenge(addressText: string, gameHost: string | undefined) {
      const host = webAddress(gameHost)
      const address = playerAddress(addressText).bech32
      const expiresAt = Date.now() + CHALLENGE_TTL_MS
      const random = randomBytes(12).toString('hex')
      const nonce = `${expiresAt}.${random}.${macOf(address, host, String(expiresAt), random)}`
      const message = messageFor(address, host, nonce)
      return {
        nonce,
        message,
        payload: Buffer.from(message, 'utf8').toString('hex'),
        expiresAt: new Date(expiresAt).toISOString(),
      }
    },

    async verify(addressText: string, nonce: string, signed: SignedData, gameHost: string | undefined) {
      const host = webAddress(gameHost)
      const address = playerAddress(addressText)
      const invalid = new ApiError(401, 'INVALID_SIGNATURE', 'Sign-in failed. Request a new challenge and try again.')
      const expiresAt = expiryOf(address.bech32, host, nonce)
      if (expiresAt === null) throw invalid
      // Verify first, so a request with a bad signature cannot use up somebody else's nonce.
      const checked = checkSignedMessage(address, messageFor(address.bech32, host, nonce), signed)
      if (checked === 'other-key') {
        throw new ApiError(
          401,
          'WRONG_SIGNING_KEY',
          'The wallet signed with a key that is not the payment key of this address, such as its stake key.',
        )
      }
      if (checked !== 'ok') throw invalid
      purge.run(Date.now())
      if (use.run(nonce, address.bech32, expiresAt).changes !== 1) throw invalid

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
