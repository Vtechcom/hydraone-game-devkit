// PAYMENTS=off: a game without a head, where signed-in players get free runs every day. No server
// process and no head: the services of game.ts on a SQLite file, asked through their HTTP app.
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import manifest from '../../templates/payment/hydraone.json' with { type: 'json' }
import { loadConfig } from '../../templates/payment/server/config.ts'
import { openDb } from '../../templates/payment/server/db-node.ts'
import { parseCatalog } from '../../templates/payment/server/economy/catalog.ts'
import { createGrants } from '../../templates/payment/server/economy/grants.ts'
import { createGame } from '../../templates/payment/server/game.ts'
import { createMatchStore } from '../../templates/payment/server/match/store.ts'
import { createWallet, signData } from './support/wallet.ts'

const PER_DAY = 3
const catalog = parseCatalog({ ...manifest, economy: { ...manifest.economy, demoTurnsPerDay: PER_DAY } })
const env = {
  HOST_ORIGINS: 'https://host.example',
  SESSION_SECRET: 'test-only-session-secret',
  PUBLIC_ORIGIN: 'https://game.example',
}
/** Six hours before the day ends in UTC: less than a sign-in lasts, so a test can cross midnight. */
const EVENING = Date.UTC(2027, 0, 1, 18)
const MIDNIGHT = Date.UTC(2027, 0, 2)

let dir: string
let db: ReturnType<typeof openDb>

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: EVENING })
  dir = mkdtempSync(join(tmpdir(), 'demo-test-'))
  db = openDb(dir)
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
  vi.useRealTimers()
})

function serve(settings: NodeJS.ProcessEnv) {
  return createGame({
    config: loadConfig({ ...env, ...settings }),
    db,
    catalog,
    version: '0.0.0',
    versus: false,
    remoteAddress: () => undefined,
  })
}

type Server = ReturnType<typeof serve>

async function call(server: Server, method: string, path: string, token?: string, body?: unknown) {
  const response = await server.app.request(path, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: (await response.json()) as Record<string, unknown> }
}

async function signIn(server: Server) {
  const wallet = createWallet()
  const challenge = (await call(server, 'POST', '/api/auth/challenge', undefined, { address: wallet.address })).body
  const session = await call(server, 'POST', '/api/auth/verify', undefined, {
    address: wallet.address,
    nonce: challenge['nonce'],
    ...signData(wallet, challenge['payload'] as string),
  })
  return session.body['token'] as string
}

const race = async (server: Server, token: string) => {
  const started = await call(server, 'POST', '/api/runs', token)
  if (started.status === 200) {
    await call(server, 'POST', `/api/runs/${started.body['runId'] as string}/finish`, token, { score: 1, coins: 1 })
  }
  return started.status
}

const me = async (server: Server, token: string) => (await call(server, 'GET', '/api/me', token)).body

describe('PAYMENTS=off', () => {
  it('opens no connection to a node, even one that is configured, and sells nothing', async () => {
    let connections = 0
    const node = createServer((socket) => {
      connections++
      socket.destroy()
    })
    await once(node.listen(0, '127.0.0.1'), 'listening')
    const server = serve({
      PAYMENTS: 'off',
      HYDRA_NODE_URL: `ws://127.0.0.1:${(node.address() as AddressInfo).port}`,
      HYDRA_NODE_TOKEN: 'token',
    })
    server.start()
    try {
      const token = await signIn(server)
      expect(await call(server, 'POST', '/api/orders', token, { productId: 'turns-5' })).toMatchObject({
        status: 503,
        body: { error: { code: 'PAYMENTS_OFF' } },
      })
      expect((await call(server, 'GET', '/healthz')).body).toMatchObject({
        payments: 'off',
        node: { connected: false },
        head: { status: null },
      })
      expect((await call(server, 'GET', '/api/catalog')).body['payments']).toBe('off')
      await sleep(500)
      expect(connections).toBe(0)
    } finally {
      await server.stop()
      node.close()
    }
  })

  it('gives each player so many free runs a day, over a restart, and new ones at 00:00 UTC', async () => {
    let server = serve({ PAYMENTS: 'off' })
    const alice = await signIn(server)
    const bob = await signIn(server)
    expect(await me(server, alice)).toMatchObject({ turns: PER_DAY, freeTurns: { left: PER_DAY, perDay: PER_DAY } })

    for (let i = 0; i < PER_DAY; i++) expect(await race(server, alice)).toBe(200)
    expect(await race(server, alice)).toBe(409)
    expect(await me(server, bob)).toMatchObject({ turns: PER_DAY })

    db.close()
    db = openDb(dir)
    server = serve({ PAYMENTS: 'off' })
    expect(await race(server, alice)).toBe(409)

    vi.setSystemTime(MIDNIGHT - 1)
    expect(await race(server, alice)).toBe(409)
    vi.setSystemTime(MIDNIGHT)
    expect(await me(server, alice)).toMatchObject({ turns: PER_DAY })
    for (let i = 0; i < PER_DAY; i++) expect(await race(server, alice)).toBe(200)
    expect(await race(server, alice)).toBe(409)
  })

  it('takes one free run for two requests at once', async () => {
    const server = serve({ PAYMENTS: 'off' })
    const token = await signIn(server)
    const both = await Promise.all([call(server, 'POST', '/api/runs', token), call(server, 'POST', '/api/runs', token)])
    expect(new Set(both.map((answer) => answer.body['runId'])).size).toBe(1)
    expect(await me(server, token)).toMatchObject({ turns: PER_DAY - 1 })
  })

  it('keeps what was paid for, and spends the free runs first', () => {
    createGrants(db).apply('ann', 'turns', 2)
    const grants = createGrants(db, PER_DAY)
    for (let i = 0; i < PER_DAY; i++) expect(grants.spendTurn('ann')).toBe(true)
    expect([grants.turnsOf('ann'), grants.freeTurnsOf('ann')?.left]).toEqual([2, 0])
    expect(createGrants(db).turnsOf('ann')).toBe(2)
  })

  it('makes no run free while payments are on', async () => {
    const server = serve({
      HYDRA_NODE_URL: 'ws://127.0.0.1:1',
      HYDRA_NODE_TOKEN: 'token',
      STUDIO_ADDRESS: createWallet().address,
    })
    const token = await signIn(server)
    expect(await me(server, token)).toMatchObject({ turns: 0, freeTurns: null })
    expect(await race(server, token)).toBe(409)
  })
})

describe('the turn of an interrupted versus race', () => {
  const entrants = [
    { address: 'ann', slot: 0 },
    { address: 'bob', slot: 1 },
  ]
  const matchStore = (grants: ReturnType<typeof createGrants>) =>
    createMatchStore(db, grants, { maxCoinsPerRun: 20, winnerCoins: 10 })
  const paidOf = (player: string) => createGrants(db).turnsOf(player)

  it('comes back as the free run or the paid one that it was', () => {
    createGrants(db).apply('bob', 'turns', 1)
    const grants = createGrants(db, 1)
    // Bob's free run of the day is gone, so the race takes his paid one.
    grants.spendTurn('bob')
    const store = matchStore(grants)
    const { matchId } = store.start(1, entrants)!
    expect([grants.turnsOf('ann'), grants.turnsOf('bob')]).toEqual([0, 0])

    expect(store.abort(matchId)).toBe(true)
    expect(store.abort(matchId)).toBe(false)
    expect([grants.freeTurnsOf('ann')?.left, paidOf('ann')]).toEqual([1, 0])
    expect([grants.freeTurnsOf('bob')?.left, paidOf('bob')]).toEqual([0, 1])
  })

  it('is not paid for later by turning payments on', () => {
    const { matchId } = matchStore(createGrants(db, 1)).start(1, entrants)!
    // As after a restart with payments on, which closes the races left running.
    expect(matchStore(createGrants(db)).recover()).toBe(1)
    expect([paidOf('ann'), paidOf('bob'), matchId]).toEqual([0, 0, matchId])
  })

  it('is gone with its day', () => {
    const grants = createGrants(db, 1)
    const store = matchStore(grants)
    const { matchId } = store.start(1, entrants)!
    vi.setSystemTime(MIDNIGHT)
    grants.spendTurn('ann')
    store.abort(matchId)
    expect([grants.freeTurnsOf('ann')?.left, paidOf('ann')]).toEqual([0, 0])
  })
})

describe('economy.demoTurnsPerDay', () => {
  it('is 10 when hydraone.json does not say, and at least 1 when it does', () => {
    const withTurns = (demoTurnsPerDay: unknown) =>
      parseCatalog({ ...manifest, economy: { ...manifest.economy, demoTurnsPerDay } })
    expect(withTurns(undefined).demoTurnsPerDay).toBe(10)
    for (const value of [0, -1, 1.5, '10']) {
      expect(() => withTurns(value), String(value)).toThrow('economy.demoTurnsPerDay')
    }
  })
})
