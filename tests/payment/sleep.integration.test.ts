// On Cloudflare the game is connected to the head only while that is needed, and an alarm looks after
// an undecided order meanwhile. Runs on "wrangler dev" against a real offline head. Node.js keeps
// its connection, so none of this applies there.
//
// "wrangler dev" drops an object ten seconds after its last request, unless a timer or a connection
// holds it, as Cloudflare does. An object that is made anew after a pause therefore held nothing.
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { WebSocket } from 'ws'

import { SOCKET_PATH } from '../../templates/payment/src/match/protocol.ts'
import { connectChain, type Chain } from './support/chain.ts'
import { missingVariables } from './support/env.ts'
import { createGame, waitFor, type Game, type GameOptions } from './support/game.ts'
import { startProxy, type Proxy } from './support/proxy.ts'
import { createWallet } from './support/wallet.ts'

const ADA = 1_000_000n
// "turns-5" of templates/payment/hydraone.json.
const PRICE = 2n * ADA
const TURNS = 5
/** Short enough to wait for, long enough for the requests of a test to follow one another. */
const IDLE_MS = 2_000
/** Longer than "wrangler dev" keeps an object that nothing holds. */
const EVICTED_AFTER_MS = 13_000

const runs = missingVariables.length === 0 && process.env['PAYMENT_TARGET'] !== 'node'

describe.skipIf(!runs)('the sleep of the game on Cloudflare', { timeout: 300_000 }, () => {
  let chain: Chain
  let game: Game
  let proxy: Proxy

  beforeAll(async () => {
    chain = await connectChain()
  })
  afterAll(async () => {
    await chain.close()
  })
  afterEach(async () => {
    await game.destroy()
    await proxy.close()
  })

  async function newGame(options: Omit<GameOptions, 'target' | 'nodeUrl'> = { idleMs: IDLE_MS }) {
    proxy = await startProxy()
    game = await createGame({ target: 'cloudflare', nodeUrl: proxy.url, ...options })
  }

  async function player(amount = 10n * ADA) {
    const wallet = createWallet()
    await chain.fund(wallet.address, amount)
    return game.login(wallet)
  }

  const statusOf = async (orderId: string) =>
    (await game.sql<{ status: string }>('SELECT status FROM orders WHERE id = ?', orderId))[0]!.status
  const turnsInDb = async (address: string) =>
    (await game.sql<{ turns: number }>('SELECT turns FROM players WHERE address = ?', address))[0]?.turns ?? 0

  const disconnected = () => waitFor('the connection to close', () => proxy.openConnections() === 0)
  const confirmations = (orderId: string) => game.output().split(`Order ${orderId} confirmed`).length - 1
  /** Read from the log of the server, so that waiting sends it no request. */
  const confirmed = (orderId: string, timeoutMs?: number) =>
    waitFor('the alarm to settle the order', () => confirmations(orderId) > 0, 100, timeoutMs)

  /** A submitted order that has not reached the node, so that nothing has decided it. */
  async function undecidedOrder() {
    const alice = await player()
    const order = (await alice.buy()).body
    proxy.faults.dropNewTx = true
    expect((await alice.submit(order.orderId, alice.sign(order))).body.status).toBe('submitted')
    return { alice, order }
  }

  it('closes the connection after the idle time and keeps nothing that would keep it awake', async () => {
    // Kept connected, the object stays.
    await newGame({})
    const kept = await game.state()
    await sleep(EVICTED_AFTER_MS)
    expect(proxy.openConnections()).toBe(1)
    expect((await game.state()).instance).toBe(kept.instance)
    await game.destroy()
    await proxy.close()

    await newGame()
    await player()
    const node = async () => (await game.call<{ node: object }>('GET', '/healthz')).body.node
    // /healthz, asked as a monitor would, neither keeps the connection nor makes one.
    const monitor = setInterval(() => void node().catch(() => {}), 500)
    await disconnected().finally(() => clearInterval(monitor))
    expect(await node()).toEqual({ connected: false, sleeping: true })
    const before = await game.state()
    expect(before.alarm).toBeNull()
    await sleep(EVICTED_AFTER_MS)
    // Still closed: no timer came back to connect. And the object was dropped.
    expect(proxy.openConnections()).toBe(0)
    expect((await game.state()).instance).not.toBe(before.instance)
  })

  it('connects again for a purchase, which waits for the history to be replayed', async () => {
    await newGame()
    const alice = await player()
    await disconnected()

    proxy.faults.delayGreetingMs = 2_000
    const order = await alice.buy()
    expect(order.status).toBe(200)
    expect((await alice.submit(order.body.orderId, alice.sign(order.body))).body.status).toBe('confirmed')
    expect((await alice.me()).turns).toBe(TURNS)
    await disconnected()
  })

  it('says a balance is loading rather than unavailable, and holds no request for long', async () => {
    await newGame()
    const alice = await player()
    await disconnected()
    const health = async () =>
      (await game.call<{ node: { connected: boolean; connecting?: boolean } }>('GET', '/healthz')).body.node
    const timed = async <T>(request: Promise<T>) => {
      const from = Date.now()
      return { answer: await request, ms: Date.now() - from }
    }

    // A node that takes long to replay its history.
    proxy.faults.delayGreetingMs = 25_000
    const me = await timed(alice.me())
    expect(me.answer).toMatchObject({ balanceLovelace: null, headConnecting: true })
    expect(me.ms).toBeLessThan(6_000)
    expect((await health()).connecting).toBe(true)
    const early = await timed(alice.buy())
    expect([early.answer.status, early.answer.body.error?.code]).toEqual([503, 'HEAD_CONNECTING'])
    expect(early.ms).toBeGreaterThan(8_000)
    expect(early.ms).toBeLessThan(13_000)
    await disconnected()

    // No node at all: that is known at once, and it is not "loading".
    proxy.faults.delayGreetingMs = 0
    proxy.faults.refuse = true
    const without = await timed(alice.buy())
    expect([without.answer.status, without.answer.body.error?.code]).toEqual([503, 'NODE_UNAVAILABLE'])
    expect(without.ms).toBeLessThan(3_000)
    expect(await alice.me()).not.toHaveProperty('headConnecting')
    expect((await health()).connecting).toBeUndefined()
    await disconnected()
  })

  it('settles an undecided order by its alarm alone, exactly once', async () => {
    await newGame()
    const { alice, order } = await undecidedOrder()
    proxy.faults.dropNewTx = false
    await disconnected()
    expect(confirmations(order.orderId)).toBe(0)

    await confirmed(order.orderId)
    expect(proxy.count('NewTx')).toBe(2)
    // Nothing is left to do: the alarm stops, and the object closes its connection.
    await disconnected()
    await sleep(EVICTED_AFTER_MS)
    expect((await game.state()).alarm).toBeNull()
    expect(confirmations(order.orderId)).toBe(1)
    expect((await alice.me()).turns).toBe(TURNS)
    expect(await chain.balanceOf(alice.wallet.address)).toBe(10n * ADA - PRICE)
  })

  it('does so after a hard kill between writing the order and sending it', async () => {
    await newGame()
    const alice = await player()
    const order = (await alice.buy()).body

    await game.holdDisk()
    const request = alice.submit(order.orderId, alice.sign(order)).catch(() => null)
    await waitFor('the order to be written', async () => (await statusOf(order.orderId)) === 'submitted')
    await game.stop('SIGKILL')
    await request
    expect(proxy.count('NewTx')).toBe(0)

    // No request reaches the new server: only what was on disk can bring it to the order.
    await game.startQuietly()
    await confirmed(order.orderId)
    expect(proxy.count('NewTx')).toBe(1)
    expect(await turnsInDb(alice.wallet.address)).toBe(TURNS)
  })

  it('keeps an alarm while the node cannot be reached, at growing intervals', async () => {
    await newGame()
    const { alice, order } = await undecidedOrder()
    proxy.faults.dropNewTx = false
    proxy.faults.refuse = true
    await disconnected()

    // The first run, about ten seconds after the submit, gets no connection.
    await waitFor('the alarm run', () => proxy.refusedConnections() > 0)
    await waitFor('the next alarm', async () => ((await game.state()).alarm ?? 0) > Date.now() + 30_000, 500, 10_000)
    proxy.faults.refuse = false
    await disconnected()

    await confirmed(order.orderId, 90_000)
    expect(await turnsInDb(alice.wallet.address)).toBe(TURNS)
  })

  it('has its next alarm set while a run is under way, so that a kill loses nothing', async () => {
    await newGame()
    const { alice, order } = await undecidedOrder()
    await disconnected()

    proxy.faults.holdSnapshot = true
    await waitFor('the alarm run to read the head', () => proxy.heldReads() > 0)
    expect((await game.state()).alarm).toBeGreaterThan(Date.now())
    await game.stop('SIGKILL')

    proxy.faults.holdSnapshot = false
    proxy.faults.dropNewTx = false
    await game.startQuietly()
    await confirmed(order.orderId, 90_000)
    expect(await turnsInDb(alice.wallet.address)).toBe(TURNS)
  })

  it('sends an order no more often for having slept', async () => {
    await newGame()
    const { alice, order } = await undecidedOrder()
    // The alarm sends it a second time; the third send is due a minute later.
    await waitFor('the second send', () => proxy.count('NewTx') === 2)
    await disconnected()
    const before = await game.state()
    await sleep(EVICTED_AFTER_MS)
    expect((await game.state()).instance).not.toBe(before.instance)

    expect((await alice.me()).openOrder?.orderId).toBe(order.orderId)
    await sleep(1_000)
    expect(proxy.count('NewTx')).toBe(2)
  })

  it('sets an alarm again for a submitted order that has none', async () => {
    await newGame()
    await undecidedOrder()
    // As an order submitted before there were alarms.
    await game.deleteAlarm()
    await game.stop('SIGKILL')

    await game.startQuietly()
    expect((await game.state()).alarm).toBeGreaterThan(Date.now())
  })

  it('credits once a purchase signed for a server that was still connecting again', async () => {
    await newGame()
    const alice = await player()
    const order = (await alice.buy()).body
    // Signing took longer than the connection was kept, and the replay is slow this time.
    await disconnected()
    proxy.faults.delayGreetingMs = 12_000
    const early = await alice.submit(order.orderId, alice.sign(order))
    expect([early.status, early.body.error?.code]).toEqual([503, 'HEAD_CONNECTING'])
    expect((await alice.order(order.orderId)).body.status).toBe('created')

    // Buying again gives the same order and transaction, so nothing can be paid twice.
    proxy.faults.delayGreetingMs = 0
    const again = (await alice.buy()).body
    expect([again.orderId, again.txId]).toEqual([order.orderId, order.txId])
    expect((await alice.submit(again.orderId, alice.sign(again))).body.status).toBe('confirmed')
    expect((await alice.me()).turns).toBe(TURNS)
    expect(proxy.count('NewTx')).toBe(1)
  })

  it('keeps an alarm when the database fails as a run starts', async () => {
    await newGame()
    await undecidedOrder()
    // The read that says whether anything is undecided.
    await game.breakSql("status = 'submitted' AND submitted_at")
    await waitFor('the alarm run', async () => (await game.state()).alarmRuns > 0, 200)
    // Not left to the retries of the runtime, which are soon given up.
    expect((await game.state()).alarm).toBeGreaterThan(Date.now() + 30_000)
  })

  it('sets a lost alarm again before it goes to sleep', async () => {
    await newGame()
    const { alice } = await undecidedOrder()
    const { instance } = await game.state()
    // As after the runtime gave up on it.
    await game.deleteAlarm()
    await disconnected()
    // Once its time has passed, a visit connects, and the connection closes after it.
    await sleep(5_000)
    await alice.me()
    await disconnected()
    const after = await game.state()
    expect(after.instance).toBe(instance)
    expect(after.alarm).not.toBeNull()
  })

  it('credits on the next request what was confirmed while it slept', async () => {
    await newGame()
    const alice = await player(PRICE)
    const order = (await alice.buy()).body
    // The server never sent it, and no alarm follows an order that was not submitted.
    await game.sql('UPDATE orders SET expires_at = ? WHERE id = ?', Date.now() - 1, order.orderId)
    expect((await alice.order(order.orderId)).body.status).toBe('expired')
    await disconnected()
    await sleep(EVICTED_AFTER_MS)

    await chain.submit(alice.sign(order))
    // The studio spends the payment, so only the history of the node still shows it.
    await chain.send(game.studio, await chain.coinsOf(game.studio.address), [[createWallet().address, PRICE]])
    expect(confirmations(order.orderId)).toBe(0)

    expect((await alice.me()).turns).toBe(TURNS)
    await disconnected()
    expect((await alice.me()).turns).toBe(TURNS)
    expect(confirmations(order.orderId)).toBe(1)
  })

  it('makes no connection to the head for an open versus socket', async () => {
    await newGame()
    const alice = await game.login(createWallet())
    await disconnected()
    const connections = proxy.connections()

    const socket = new WebSocket(game.url.replace('http', 'ws') + SOCKET_PATH, { origin: game.pageOrigin })
    const events: string[] = []
    socket.on('message', (data: Buffer) => events.push((JSON.parse(data.toString()) as { type: string }).type))
    try {
      await once(socket, 'open')
      socket.send(JSON.stringify({ type: 'hello', token: alice.token }))
      await waitFor('the welcome', () => events.includes('welcome'))
      // Well past the time a connection to the head would have been kept.
      await sleep(2 * IDLE_MS)
      expect(socket.readyState).toBe(WebSocket.OPEN)
      expect(proxy.openConnections()).toBe(0)
      expect(proxy.connections()).toBe(connections)
    } finally {
      socket.terminate()
    }
  })

  it('with payments off connects to nothing and sets no alarm, whatever was left submitted', async () => {
    // The idle time of a real game: a timer left behind would keep the object past the eviction.
    await newGame({})
    const { order } = await undecidedOrder()
    await game.stop('SIGKILL')
    // As left long ago by a run with payments on, no longer blocking its player.
    const monthAgo = Date.now() - 30 * 24 * 60 * 60_000
    await game.sql('UPDATE orders SET submitted_at = ?, released = 1 WHERE id = ?', monthAgo, order.orderId)
    game.turnPaymentsOff()
    const connections = proxy.connections()
    await game.start()

    // The alarm left from before runs once, and no other follows it.
    await waitFor('the old alarm to run', async () => (await game.state()).alarmRuns > 0, 200)
    await game.login(createWallet())
    const health = (await game.call<{ node: object }>('GET', '/healthz')).body
    expect(health).toMatchObject({ payments: 'off', orders: { unresolved: 1 } })
    expect(health.node).toEqual({ connected: false })
    const before = await game.state()
    expect(before.alarm).toBeNull()
    await sleep(EVICTED_AFTER_MS)
    expect((await game.state()).instance).not.toBe(before.instance)
    expect(proxy.connections()).toBe(connections)
  })
})
