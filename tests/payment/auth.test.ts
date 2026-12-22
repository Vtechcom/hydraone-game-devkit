import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { sign } from 'hono/jwt'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'

import { CHALLENGE_TTL_MS, createSessions } from '../../templates/payment/server/auth/session.ts'
import { openDb } from '../../templates/payment/server/db.ts'
import { createWallet, signData, type TestWallet } from './support/wallet.ts'

const dataDir = mkdtempSync(join(tmpdir(), 'auth-test-'))
const db = openDb(dataDir)
const sessions = createSessions(db, 'test-only-session-secret', 'payment-game')

afterAll(() => {
  db.close()
  rmSync(dataDir, { recursive: true, force: true })
})
afterEach(() => {
  vi.useRealTimers()
})

const rejected = { code: 'INVALID_SIGNATURE' }

function signedChallenge(wallet: TestWallet) {
  const { nonce, payload } = sessions.challenge(wallet.address)
  return { nonce, payload, signed: signData(wallet, payload) }
}

describe('CIP-8 sign-in', () => {
  it('accepts a signature once', async () => {
    const alice = createWallet()
    const { nonce, signed } = signedChallenge(alice)

    const session = await sessions.verify(alice.address, nonce, signed)
    await expect(sessions.authenticate(`Bearer ${session.token}`)).resolves.toBe(alice.address)
    await expect(sessions.verify(alice.address, nonce, signed)).rejects.toMatchObject(rejected)
  })

  it('stores nothing for a challenge and takes no nonce it did not issue', async () => {
    const alice = createWallet()
    const used = () => (db.prepare('SELECT COUNT(*) AS n FROM auth_nonces').get() as { n: number }).n
    const before = used()
    const { nonce } = signedChallenge(alice)
    expect(used()).toBe(before)

    const [expiresAt, random, mac] = nonce.split('.')
    const later = `${Number(expiresAt) + 60_000}.${random}.${mac}`
    for (const forged of [later, `${expiresAt}.${random}`, 'x']) {
      const signed = signData(alice, Buffer.from(`Sign in to payment-game\nAddress: ${alice.address}\nNonce: ${forged}`).toString('hex'))
      await expect(sessions.verify(alice.address, forged, signed)).rejects.toMatchObject(rejected)
    }
  })

  it('rejects an expired nonce', async () => {
    const alice = createWallet()
    const { nonce, signed } = signedChallenge(alice)

    vi.useFakeTimers({ now: Date.now() + CHALLENGE_TTL_MS + 1 })
    await expect(sessions.verify(alice.address, nonce, signed)).rejects.toMatchObject(rejected)
  })

  it('rejects a key that does not belong to the claimed address', async () => {
    const alice = createWallet()
    const mallory = createWallet()
    const { nonce, payload, signed } = signedChallenge(alice)

    // Mallory signs Alice's challenge, naming Alice's address in the signed header.
    const forged = signData({ address: alice.address, paymentKey: mallory.paymentKey }, payload)
    await expect(sessions.verify(alice.address, nonce, forged)).rejects.toMatchObject(rejected)
    // Alice's own signature presented with Mallory's key.
    await expect(
      sessions.verify(alice.address, nonce, { signature: signed.signature, key: forged.key }),
    ).rejects.toMatchObject(rejected)
    // A failed attempt does not use up the nonce.
    await expect(sessions.verify(alice.address, nonce, signed)).resolves.toHaveProperty('token')
  })

  it('rejects a signature over another message, another address or a changed signature', async () => {
    const alice = createWallet()
    const bob = createWallet()
    const { nonce, payload, signed } = signedChallenge(alice)
    const flipped = signed.signature.slice(0, -2) + (signed.signature.endsWith('00') ? '01' : '00')

    for (const attempt of [
      signData(alice, Buffer.from('something else').toString('hex')),
      signData(bob, payload),
      { ...signed, signature: flipped },
      { signature: 'zz', key: signed.key },
    ]) {
      await expect(sessions.verify(alice.address, nonce, attempt)).rejects.toMatchObject(rejected)
    }
  })

  it('takes a token only in the game it was made for', async () => {
    const alice = createWallet()
    const { nonce, signed } = signedChallenge(alice)
    const { token } = await sessions.verify(alice.address, nonce, signed)

    const otherGame = createSessions(db, 'test-only-session-secret', 'another-game')
    await expect(otherGame.authenticate(`Bearer ${token}`)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })

    const withoutAudience = await sign(
      { sub: alice.address, exp: Math.floor(Date.now() / 1000) + 60 },
      'test-only-session-secret',
      'HS256',
    )
    await expect(sessions.authenticate(`Bearer ${withoutAudience}`)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  })

  it('serves testnet addresses only', () => {
    expect(() => sessions.challenge(createWallet(1).address)).toThrow('A testnet wallet address is required.')
  })
})
