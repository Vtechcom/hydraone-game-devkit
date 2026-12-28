// Paying on Cloudflare, where the connection to the head is closed when a race ends: the object of the
// game over the storage of a Durable Object, with a stand-in for the head.
import Database from 'better-sqlite3'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import manifest from '../../templates/prizes/.game/hydraone.json' with { type: 'json' }
import { gameOnDemand } from '../../templates/prizes/.game/server/cloudflare/head.ts'
import { loadWorkerConfig } from '../../templates/prizes/.game/server/config.ts'
import { openStorage } from '../../templates/prizes/.game/server/db-cloudflare.ts'
import { SCHEMA } from '../../templates/prizes/.game/server/db.ts'
import { parseCatalog } from '../../templates/prizes/.game/server/economy/catalog.ts'
import { createGame } from '../../templates/prizes/.game/server/game.ts'
import { createMatchStore } from '../../templates/prizes/.game/server/match/store.ts'
import { STUDIO_WAIT_MS } from '../../templates/prizes/.game/server/prize/payouts.ts'
import { prizeWalletOf } from '../../templates/prizes/.game/server/prize/wallet.ts'
import type { Standing } from '../../templates/prizes/.game/src/game/versus.ts'
import { addressOf, createHead, outputsOf } from './support.ts'

const head = vi.hoisted(() => ({
  confirms: true,
  open: 0,
  current: undefined as ReturnType<typeof createHead> | undefined,
}))

vi.mock('../../templates/prizes/.game/server/payments/node.ts', () => ({
  HydraNode: class {
    running = false
    connecting = false
    headId = 'head'
    onEvent = (event: unknown): void => void event
    get ready() {
      return this.running
    }
    start() {
      if (!this.running) head.open++
      this.running = true
      // What the stand-in head says reaches whoever listens to this connection.
      head.current!.node.onEvent = (event) => this.onEvent(event)
    }
    stop() {
      if (this.running) head.open--
      this.running = false
    }
    synced = () => Promise.resolve()
    snapshot = () => head.current!.node.snapshot()
    coinsOf = (address: string) => head.current!.node.coinsOf(address)
    protocol = () => head.current!.node.protocol()
    send(cbor: string) {
      head.current!.node.send(cbor)
      if (head.confirms) queueMicrotask(() => head.current!.confirm(cbor))
    }
  },
}))

/** The storage of a Durable Object, over SQLite in memory. */
function fakeStorage() {
  const sqlite = new Database(':memory:')
  const storage = {
    alarm: null as number | null,
    sql: {
      exec(query: string, ...bindings: unknown[]) {
        let rows: Record<string, unknown>[] = []
        if (query === SCHEMA) sqlite.exec(query)
        else {
          const statement = sqlite.prepare(query)
          if (statement.reader) rows = statement.all(...bindings) as Record<string, unknown>[]
          else statement.run(...bindings)
        }
        return { toArray: () => rows, one: () => rows[0]! }
      },
    },
    transactionSync: <Result>(work: () => Result): Result => sqlite.transaction(work)(),
    sync: () => Promise.resolve(),
    getAlarm: () => Promise.resolve(storage.alarm),
    setAlarm: (at: number) => Promise.resolve(void (storage.alarm = at)),
    deleteAlarm: () => Promise.resolve(void (storage.alarm = null)),
  }
  return storage
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

it('pays the prize and the studio while nobody is there, never with a second transaction', async () => {
  head.current = createHead()
  const storage = fakeStorage()
  const key = '33'.repeat(32)
  const wallet = prizeWalletOf(key)
  const studio = addressOf('22')
  const [ann, bob] = [addressOf('44'), addressOf('55')]
  const config = loadWorkerConfig({
    HYDRA_NODE_URL: 'wss://head.example',
    HYDRA_NODE_TOKEN: 'token',
    STUDIO_ADDRESS: studio,
    HOST_ORIGINS: 'https://host.example',
    PUBLIC_ORIGIN: 'https://game.example',
    SESSION_SECRET: '0123456789abcdef0123456789abcdef',
  })

  /** A new object over the same storage, as after a sleep or a deploy. */
  async function wake() {
    const db = openStorage(storage)
    const object = gameOnDemand(
      { storage, blockConcurrencyWhile: (work: () => Promise<void>) => work() } as never,
      () => 0,
      (onDemand) =>
        createGame({
          config,
          db,
          catalog: parseCatalog(manifest),
          version: 'test',
          versus: true,
          remoteAddress: () => undefined,
          onDemand,
          prizes: { wallet, perDriver: 900_000n },
        }),
    )
    await vi.advanceTimersByTimeAsync(0)
    const { grants, stakes, upkeep } = object.services
    const store = createMatchStore(db, grants, { maxCoinsPerRun: 20, winnerCoins: 0 }, stakes)

    /** A confirmed pack of 5 turns for 5 ADA. */
    function sell(player: string, id: string) {
      head.current!.fund(wallet.address, 5_000_000n)
      db.prepare(
        `INSERT INTO orders (id, player, product_id, kind, amount, price_lovelace, tx_id, unsigned_cbor, status,
                             created_at, expires_at)
         VALUES (?, ?, 'turns-5', 'turns', 5, '5000000', ?, '', 'submitted', 0, 0)`,
      ).run(id, player, id)
      db.prepare("UPDATE orders SET status = 'confirmed' WHERE id = ?").run(id)
      grants.apply(player, 'turns', 5)
    }
    /** Two drivers race, and Bob wins. */
    function race() {
      const { matchId } = store.start(1, [
        { address: ann, slot: 0 },
        { address: bob, slot: 1 },
      ])!
      const car = (slot: number, place: number): Standing => ({ slot, place, bot: false, finishTick: null, coins: 0 })
      store.finish(matchId, [car(1, 1), car(0, 2)])
      return () => stakes!.prizeOf(matchId, bob)!.paid
    }
    return { object, grants, sell, race, look: () => upkeep!.look() }
  }

  const first = await wake()
  first.sell(ann, 'a')
  first.sell(bob, 'b')
  const paid = first.race()
  expect(head.open).toBe(0)
  // A prize wakes the server at once.
  expect(storage.alarm).toBe(Date.now())

  await first.object.alarm()
  expect(head.current.sent).toHaveLength(1)
  expect(outputsOf(head.current.sent[0]!)[0]).toEqual([bob, 1_800_000n])
  expect(paid()).toBe(true)
  expect(head.open).toBe(0)
  expect(storage.alarm).toBeNull()

  // Six single runs raise the studio's part. It alone is no reason to wake before a day has passed.
  for (let i = 0; i < 3; i++) {
    first.grants.spendTurn(ann)
    first.grants.spendTurn(bob)
  }
  first.look()
  expect(head.open).toBe(0)
  expect(storage.alarm).toBe(Date.now() + STUDIO_WAIT_MS)

  await vi.advanceTimersByTimeAsync(STUDIO_WAIT_MS)
  await first.object.alarm()
  expect(head.current.sent).toHaveLength(2)
  // 10 ADA sold - 1.8 of prizes - 2 turns x 0.9 - 1 ADA.
  expect(outputsOf(head.current.sent[1]!)[0]).toEqual([studio, 5_400_000n])
  expect(storage.alarm).toBeNull()

  // The head is sent the next prize and says nothing: the alarm stays.
  head.confirms = false
  const again = first.race()
  const run = first.object.alarm()
  await vi.advanceTimersByTimeAsync(6_000)
  await run
  expect(head.current.sent).toHaveLength(3)
  expect(again()).toBe(false)
  expect(head.open).toBe(0)
  expect(storage.alarm).toBeGreaterThan(Date.now())

  // The object is gone. The next one sends the transaction it finds, and signs no other.
  head.confirms = true
  await vi.advanceTimersByTimeAsync(60_000)
  const second = await wake()
  await second.object.alarm()
  expect(head.current.sent).toHaveLength(4)
  expect(head.current.sent[3]).toBe(head.current.sent[2])
  expect(head.current.balanceOf(bob)).toBe(3_600_000n)
  expect(storage.alarm).toBeNull()
})
