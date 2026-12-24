import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { CardanoWASM } from '@hydra-sdk/cardano-wasm'
import { sign } from 'hono/jwt'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'

import { CHALLENGE_TTL_MS, createSessions } from '../../templates/payment/server/auth/session.ts'
import { openDb } from '../../templates/payment/server/db-node.ts'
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
const HOST = 'game.example'

function signedChallenge(wallet: TestWallet) {
  const { nonce, payload } = sessions.challenge(wallet.address, HOST)
  return { nonce, payload, signed: signData(wallet, payload) }
}

describe('CIP-8 sign-in', () => {
  it('accepts a signature once', async () => {
    const alice = createWallet()
    const { nonce, signed } = signedChallenge(alice)

    const session = await sessions.verify(alice.address, nonce, signed, HOST)
    await expect(sessions.authenticate(`Bearer ${session.token}`)).resolves.toBe(alice.address)
    await expect(sessions.verify(alice.address, nonce, signed, HOST)).rejects.toMatchObject(rejected)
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
      const signed = signData(alice, Buffer.from(`Sign in to payment-game\nWeb address: game.example\nAddress: ${alice.address}\nNonce: ${forged}`).toString('hex'))
      await expect(sessions.verify(alice.address, forged, signed, HOST)).rejects.toMatchObject(rejected)
    }
  })

  it('rejects an expired nonce', async () => {
    const alice = createWallet()
    const { nonce, signed } = signedChallenge(alice)

    vi.useFakeTimers({ now: Date.now() + CHALLENGE_TTL_MS + 1 })
    await expect(sessions.verify(alice.address, nonce, signed, HOST)).rejects.toMatchObject(rejected)
  })

  it('rejects a key that does not belong to the claimed address', async () => {
    const alice = createWallet()
    const mallory = createWallet()
    const { nonce, payload, signed } = signedChallenge(alice)

    // Mallory signs Alice's challenge, naming Alice's address in the signed header.
    const forged = signData({ address: alice.address, paymentKey: mallory.paymentKey }, payload)
    await expect(sessions.verify(alice.address, nonce, forged, HOST)).rejects.toMatchObject({ code: 'WRONG_SIGNING_KEY' })
    // Alice's own signature presented with Mallory's key.
    await expect(
      sessions.verify(alice.address, nonce, { signature: signed.signature, key: forged.key }, HOST),
    ).rejects.toMatchObject(rejected)
    // A failed attempt does not use up the nonce.
    await expect(sessions.verify(alice.address, nonce, signed, HOST)).resolves.toHaveProperty('token')
  })

  it('rejects a signature over another message, another address or a changed signature', async () => {
    const alice = createWallet()
    const bob = createWallet()
    const { nonce, payload, signed } = signedChallenge(alice)
    const flipped = signed.signature.slice(0, -2) + (signed.signature.endsWith('00') ? '01' : '00')

    for (const attempt of [
      signData(alice, Buffer.from('something else').toString('hex')),
      // Alice's key, naming Bob's address.
      signData({ address: bob.address, paymentKey: alice.paymentKey }, payload),
      { ...signed, signature: flipped },
      { signature: 'zz', key: signed.key },
    ]) {
      await expect(sessions.verify(alice.address, nonce, attempt, HOST)).rejects.toMatchObject(rejected)
    }
    // Bob's whole signature is a good one, by another key than the payment key of Alice.
    await expect(sessions.verify(alice.address, nonce, signData(bob, payload), HOST)).rejects.toMatchObject({
      code: 'WRONG_SIGNING_KEY',
    })
  })

  it('takes a token only in the game it was made for', async () => {
    const alice = createWallet()
    const { nonce, signed } = signedChallenge(alice)
    const { token } = await sessions.verify(alice.address, nonce, signed, HOST)

    const otherGame = createSessions(db, 'test-only-session-secret', 'another-game')
    await expect(otherGame.authenticate(`Bearer ${token}`)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })

    const withoutAudience = await sign(
      { sub: alice.address, exp: Math.floor(Date.now() / 1000) + 60 },
      'test-only-session-secret',
      'HS256',
    )
    await expect(sessions.authenticate(`Bearer ${withoutAudience}`)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  })

  it('names the web address in the message and accepts it only there', async () => {
    const alice = createWallet()
    const { nonce, payload, signed } = signedChallenge(alice)
    expect(Buffer.from(payload, 'hex').toString()).toContain('\nWeb address: game.example\n')

    await expect(sessions.verify(alice.address, nonce, signed, 'another.example')).rejects.toMatchObject(rejected)
    // A message naming the other address, with the same nonce, is no better.
    const other = signData(alice, Buffer.from(Buffer.from(payload, 'hex').toString().replace(HOST, 'another.example')).toString('hex'))
    await expect(sessions.verify(alice.address, nonce, other, 'another.example')).rejects.toMatchObject(rejected)
    for (const host of [undefined, 'a b', 'game.example\nNonce: 1']) {
      expect(() => sessions.challenge(alice.address, host)).toThrow('Host header')
    }
    await expect(sessions.verify(alice.address, nonce, signed, HOST)).resolves.toHaveProperty('token')
  })

  it('signs in with the base address of an extension wallet, however it writes its signature', async () => {
    for (const shape of ['lace', 'eternl'] as const) {
      const alice = createWallet()
      const { nonce, payload } = sessions.challenge(alice.address, HOST)
      const session = await sessions.verify(alice.address, nonce, signData(alice, payload, shape), HOST)
      expect(session.address, shape).toBe(alice.address)
    }
  })

  it('says so when the wallet signed with its stake key', async () => {
    const stakeKey = CardanoWASM.PrivateKey.generate_ed25519()
    const alice = createWallet(0, stakeKey)
    const { nonce, payload, signed } = signedChallenge(alice)
    const rewardAddress = CardanoWASM.RewardAddress.new(0, CardanoWASM.Credential.from_keyhash(stakeKey.to_public().hash()))
      .to_address()
      .to_bech32()

    // Naming the address it was asked for, or its own stake address.
    for (const address of [alice.address, rewardAddress]) {
      const byStakeKey = signData({ address, paymentKey: stakeKey }, payload, 'lace')
      await expect(sessions.verify(alice.address, nonce, byStakeKey, HOST)).rejects.toMatchObject({
        code: 'WRONG_SIGNING_KEY',
        message: expect.stringContaining('not the payment key of this address') as string,
      })
    }
    await expect(sessions.verify(alice.address, nonce, signed, HOST)).resolves.toHaveProperty('token')
  })

  it('serves testnet addresses only', () => {
    expect(() => sessions.challenge(createWallet(1).address, HOST)).toThrow('A testnet wallet address is required.')
  })
})
