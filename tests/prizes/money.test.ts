// One case for each way the prizes and the studio's part could lose money or pay twice. The head is a
// stand-in; the database, the match play and the queue are those of the game.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import manifest from '../../templates/prizes/.game/hydraone.json' with { type: 'json' }
import { deploy } from '../../templates/prizes/.game/server/cloudflare/deploy-flow.ts'
import { setValue } from '../../templates/prizes/.game/server/cloudflare/wrangler-config.ts'
import { openDb } from '../../templates/prizes/.game/server/db-node.ts'
import { parseCatalog } from '../../templates/prizes/.game/server/economy/catalog.ts'
import { createGrants, type Grants } from '../../templates/prizes/.game/server/economy/grants.ts'
import { createShop } from '../../templates/prizes/.game/server/economy/shop.ts'
import { createMatches } from '../../templates/prizes/.game/server/match/index.ts'
import { createMatchStore } from '../../templates/prizes/.game/server/match/store.ts'
import type { HydraNode } from '../../templates/prizes/.game/server/payments/node.ts'
import { prizeFor } from '../../templates/prizes/.game/server/prize/amount.ts'
import { unresolvedPayouts } from '../../templates/prizes/.game/server/prize/books.ts'
import { createPayouts } from '../../templates/prizes/.game/server/prize/payouts.ts'
import { prizePerDriver } from '../../templates/prizes/.game/server/prize/rules.ts'
import { loadPrizeWallet } from '../../templates/prizes/.game/server/prize/wallet-file.ts'
import type { Standing } from '../../templates/prizes/.game/src/game/versus.ts'
import type { Command, ServerEvent } from '../../templates/prizes/.game/src/match/protocol.ts'
import { addressOf, createHead, outputsOf, txIdOf } from './support.ts'

const catalog = parseCatalog(manifest)
const PER_DRIVER = 900_000n
const [ann, bob, cat] = [addressOf('44'), addressOf('55'), addressOf('66')]
const studio = addressOf('22')

const car = (slot: number, place: number | null, bot = false): Standing => ({
  slot,
  place,
  bot,
  finishTick: null,
  coins: 0,
})

describe('who wins and how much', () => {
  const driver = (player: string, slot: number) => ({ player, slot, left_at: null as number | null })
  const [a, b, c, d] = [driver('a', 0), driver('b', 1), driver('c', 2), driver('d', 3)]
  const gone = (one: typeof a) => ({ ...one, left_at: 1 })

  it.each([
    ['a bot ahead of everybody', [a, b], [car(2, 1, true), car(1, 2), car(0, 3)], 'b', 1_800_000n],
    // Slot 2 starts in lane 0, slot 0 in lane 1.
    ['two who tie: the lower starting lane', [a, c], [car(0, 1), car(2, 1)], 'c', 1_800_000n],
    ['who left is counted and wins nothing', [gone(a), b, c], [car(0, 1), car(2, 2), car(1, 3)], 'c', 2_700_000n],
    ['four drivers', [a, b, c, d], [car(3, 1), car(0, 2), car(1, 3), car(2, 4)], 'd', 3_600_000n],
  ])('%s', (_case, drivers, standings, player, lovelace) => {
    expect(prizeFor(drivers, standings, PER_DRIVER)).toEqual({ player, lovelace })
  })

  it('pays nothing when everybody left, or one driver alone raced', () => {
    expect(prizeFor([gone(a), gone(b)], [car(0, null), car(1, null)], PER_DRIVER)).toBeNull()
    expect(prizeFor([a], [car(0, 1)], PER_DRIVER)).toBeNull()
  })

  it('refuses a prize the sales cannot cover, compared without rounding', () => {
    const withPrize = (prizePerDriverLovelace: string, amount = 5, priceLovelace = '5000000') => {
      const products = [{ id: 'turns', kind: 'turns', amount, priceLovelace }]
      const file = { ...manifest, payment: { products }, economy: { ...manifest.economy, prizePerDriverLovelace } }
      return () => prizePerDriver(file, parseCatalog(file))
    }
    expect(withPrize('1000000')()).toBe(1_000_000n)
    expect(withPrize('1000001')).toThrow('costs')
    // A turn of this pack costs 999999.66.
    expect(withPrize('1000000', 3, '2999999')).toThrow('costs')
    expect(withPrize('499999')).toThrow('at least 1000000')
  })

  it('refuses a pack that cannot pay its last prize', () => {
    const withPacks = (prizePerDriverLovelace: string, ...packs: [number, string][]) => {
      const products = packs.map(([amount, priceLovelace], i) => ({ id: `turns${i}`, kind: 'turns', amount, priceLovelace }))
      const file = { ...manifest, payment: { products }, economy: { ...manifest.economy, prizePerDriverLovelace } }
      return () => prizePerDriver(file, parseCatalog(file))
    }
    // What a pack costs over its prizes: 0.5 ADA each, or nothing with a prize of 1 ADA.
    expect(withPacks('900000', [5, '5000000'])()).toBe(900_000n)
    expect(withPacks('1000000', [5, '5000000'], [3, '3000000'])()).toBe(1_000_000n)
    expect(withPacks('900000', [5, '5000000'], [10, '10000000'])()).toBe(900_000n)
    for (const [prize, amount, price] of [
      ['950000', 5, '5000000'],
      ['900000', 3, '3000000'],
      ['900000', 1, '1000000'],
      ['900000', 10, '9000000'],
    ] as const) {
      expect(withPacks(prize, [amount, price])).toThrow('could wait for ever')
    }
    // Nothing over one pack is no help when another keeps too little.
    expect(withPacks('1000000', [5, '5000000'], [3, '3400000'])).toThrow('turns1')
  })
})

let dir: string
let db: ReturnType<typeof openDb>
let grants: Grants
let head: ReturnType<typeof createHead>
let wallet: ReturnType<typeof loadPrizeWallet>

/** The queue of a server on this database: called again, it is the server after a restart. */
function server(acceptWallet?: string) {
  const node = head.node as unknown as HydraNode
  const payouts = createPayouts({ db, node, wallet, studioAddress: studio, perDriver: PER_DRIVER, acceptWallet })
  payouts.start()
  const store = createMatchStore(db, grants, { maxCoinsPerRun: 20, winnerCoins: 0 }, payouts.stakes)
  return { payouts, store }
}

/** A pack of 5 turns for 5 ADA: its money is in the head at once, the turns once it is confirmed. */
function buy(player: string, id: string) {
  head.fund(wallet.address, 5_000_000n)
  db.prepare(
    `INSERT INTO orders (id, player, product_id, kind, amount, price_lovelace, tx_id, unsigned_cbor, status,
                         created_at, expires_at)
     VALUES (?, ?, 'turns-5', 'turns', 5, '5000000', ?, '', 'submitted', 0, 0)`,
  ).run(id, player, id)
  return {
    confirm(): void {
      db.prepare("UPDATE orders SET status = 'confirmed' WHERE id = ?").run(id)
      grants.apply(player, 'turns', 5)
    },
  }
}

const paidToStudio = () =>
  db.prepare("SELECT lovelace FROM payouts WHERE kind = 'studio' ORDER BY rowid").pluck().all()

/** Lets the queue take its next step. */
const tick = () => vi.advanceTimersByTimeAsync(2_000)

/** Two drivers race; `winner` is the one in slot 0. */
function race(store: ReturnType<typeof server>['store'], winner: string, loser: string): string {
  const { matchId } = store.start(1, [
    { address: winner, slot: 0 },
    { address: loser, slot: 1 },
  ])!
  store.finish(matchId, [car(0, 1), car(1, 2)])
  return matchId
}

describe('the money of the prize wallet', () => {
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'prizes-'))
    db = openDb(dir)
    grants = createGrants(db)
    head = createHead()
    wallet = loadPrizeWallet(dir)
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })

  it('pays a race once, also when it is closed twice', async () => {
    const { store } = server()
    buy(ann, 'a').confirm()
    buy(bob, 'b').confirm()
    const matchId = race(store, ann, bob)
    expect(store.finish(matchId, [car(1, 1), car(0, 2)])).toBeNull()
    store.abort(matchId)

    await tick()
    expect(head.sent).toHaveLength(1)
    expect(outputsOf(head.sent[0]!)[0]).toEqual([ann, 1_800_000n])
    head.confirm(head.sent[0]!)
    await tick()
    expect(head.sent).toHaveLength(1)
    expect(store.outcome(matchId, ann)).toMatchObject({ result: { prize: { lovelace: '1800000', paid: true } } })
    expect(head.balanceOf(ann)).toBe(1_800_000n)
    expect(grants.coinsOf(ann)).toBe(0)
  })

  it('sends the same transaction again after a restart, and no other', async () => {
    const before = server()
    buy(ann, 'a').confirm()
    buy(bob, 'b').confirm()
    race(before.store, ann, bob)
    await tick()
    await before.payouts.stop()

    server()
    await tick()
    expect(head.sent).toHaveLength(2)
    expect(head.sent[1]).toBe(head.sent[0])
    head.confirm(head.sent[1]!)
    await vi.advanceTimersByTimeAsync(3_600_000)
    expect(head.sent).toHaveLength(2)
  })

  it('keeps a prize the wallet cannot cover yet, and pays it later', async () => {
    const { store } = server()
    // Turns that are in the database with no money in the head, as after a reset of a test head.
    grants.apply(ann, 'turns', 1)
    grants.apply(bob, 'turns', 1)
    head.fund(wallet.address, 1_200_000n)
    race(store, ann, bob)
    await tick()
    expect(head.sent).toHaveLength(0)

    head.fund(wallet.address, 1_800_000n)
    await tick()
    expect(head.sent).toHaveLength(1)
    head.confirm(head.sent[0]!)
    expect(head.balanceOf(ann)).toBe(1_800_000n)
    expect(head.balanceOf(wallet.address)).toBe(1_200_000n)
  })

  it('pays the studio only what is not set aside, also while a sale is not credited yet', async () => {
    const { payouts, store } = server()
    buy(ann, 'a').confirm()
    buy(bob, 'b').confirm()
    // In the head, so in the balance of the wallet, but its turns are not the player's yet.
    const late = buy(cat, 'c')
    payouts.look()
    expect(paidToStudio()).toEqual([])

    // Three single runs of Ann: 10 ADA sold - 7 turns x 0.9 - 1 ADA.
    for (let i = 0; i < 3; i++) grants.spendTurn(ann)
    payouts.look()
    expect(paidToStudio()).toEqual(['2700000'])
    await tick()
    head.confirm(head.sent[0]!)
    expect(head.balanceOf(studio)).toBe(2_700_000n)

    // A running race sets aside both its turns, and the prize goes before anything for the studio.
    const { matchId } = store.start(1, [
      { address: ann, slot: 0 },
      { address: bob, slot: 1 },
    ])!
    payouts.look()
    expect(paidToStudio()).toEqual(['2700000'])
    store.finish(matchId, [car(0, 1), car(1, 2)])
    late.confirm()
    payouts.look()
    await tick()
    head.confirm(head.sent[1]!)
    expect(head.balanceOf(ann)).toBe(1_800_000n)
    // 15 - 1.8 - 2.7 - 10 turns x 0.9 - 1 = 0.5: too little to send, so it stays.
    expect(paidToStudio()).toEqual(['2700000'])
    expect(head.balanceOf(wallet.address)).toBeGreaterThanOrEqual(10n * PER_DRIVER + 1_000_000n)
    expect(new Set(head.sent.map(txIdOf)).size).toBe(head.sent.length)
  })

  it('counts no money of sales from before the prizes, but sets aside their unused turns', () => {
    // Sold by the game without prizes: the money went to the studio, not to the prize wallet.
    buy(ann, 'old').confirm()
    for (let i = 0; i < 4; i++) grants.spendTurn(ann)

    const { payouts } = server()
    payouts.look()
    expect(paidToStudio()).toEqual([])

    buy(cat, 'new').confirm()
    for (let i = 0; i < 5; i++) grants.spendTurn(cat)
    payouts.look()
    // 5 ADA sold since - 1 old turn x 0.9 - 1 ADA.
    expect(paidToStudio()).toEqual(['3100000'])
  })

  it('stops with another wallet, and starts its books at 0 once told the old key is lost', async () => {
    const before = server()
    buy(ann, 'a').confirm()
    buy(bob, 'b').confirm()
    race(before.store, ann, bob)
    await before.payouts.stop()
    const old = wallet.address

    wallet = loadPrizeWallet(join(dir, 'new'))
    expect(() => server()).toThrow(`${wallet.address}, but the database is that of ${old}`)
    expect(() => server(old)).toThrow('Put the old key back')

    const { payouts } = server(wallet.address)
    // The waiting prize is the new wallet's to pay, out of what is sold from now on.
    await tick()
    expect(head.sent).toHaveLength(0)
    buy(cat, 'c').confirm()
    await tick()
    head.confirm(head.sent[0]!)
    expect(head.balanceOf(ann)).toBe(1_800_000n)
    for (let i = 0; i < 5; i++) grants.spendTurn(cat)
    payouts.look()
    // 5 ADA sold to the new wallet - the 1.8 it owed - 8 old turns x 0.9 - 1 ADA is below 0.
    expect(paidToStudio()).toEqual([])
    // Changing back is another change.
    wallet = loadPrizeWallet(dir)
    expect(() => server(head.node.headId)).toThrow('Put the old key back')
  })

  it('releases a payout that cannot be decided, so that nothing waits behind it', async () => {
    const { payouts, store } = server()
    const unresolved = unresolvedPayouts(db, true)
    buy(ann, 'a').confirm()
    buy(bob, 'b').confirm()
    const lost = race(store, ann, bob)
    await tick()
    expect(head.sent).toHaveLength(1)

    head.replace()
    await tick()
    expect(unresolved()).toBe(1)
    expect(payouts.nextCheckAt()).toBeNull()

    // What the wallet owes after it is paid as before, the studio's part included.
    head.fund(wallet.address, 10_000_000n)
    for (let i = 0; i < 4; i++) {
      grants.spendTurn(ann)
      grants.spendTurn(bob)
    }
    payouts.look()
    // 10 sold - the 1.8 still subtracted - 1 ADA.
    expect(paidToStudio()).toEqual(['7200000'])
    await tick()
    head.confirm(head.sent[1]!)
    expect(head.balanceOf(studio)).toBe(7_200_000n)

    // Confirmed after all: it is marked paid, and needs nobody any more.
    head.node.onEvent({ type: 'confirmed', transactions: [{ txId: txIdOf(head.sent[0]!), cborHex: head.sent[0]! }] })
    expect(store.outcome(lost, ann)).toMatchObject({ result: { prize: { paid: true } } })
    expect(unresolved()).toBe(0)
  })

  it('keeps books equal to the sums over the tables through a random play', async () => {
    const { payouts, store } = server()
    const players = [ann, bob, cat]
    // Seeded, so that a failure can be played again.
    let seed = 7
    const random = (below: number) => {
      seed = (seed * 48_271) % 2_147_483_647
      return seed % below
    }
    const sum = (query: string) => BigInt(db.prepare(query).pluck().get() as number)
    const figures = () =>
      db.prepare('SELECT sold, recorded, studio_paid FROM prize_books').get() as Record<string, number>
    // One unconfirmed order a player, as the database allows.
    const waiting = new Map<string, { confirm(): void }>()
    let confirmed = 0

    for (let step = 0; step < 400; step++) {
      const player = players[random(players.length)]!
      const other = players[(players.indexOf(player) + 1) % players.length]!
      switch (random(6)) {
        case 0:
          if (!waiting.has(player)) waiting.set(player, buy(player, `order${step}`))
          break
        case 1:
          waiting.get(player)?.confirm()
          waiting.delete(player)
          break
        case 2:
          grants.spendTurn(player)
          break
        case 3: {
          if (grants.turnsOf(player) < 1 || grants.turnsOf(other) < 1) break
          const { matchId } = store.start(step, [
            { address: player, slot: 0 },
            { address: other, slot: 1 },
          ])!
          const winner = random(2)
          if (random(4) === 0) store.abort(matchId)
          else store.finish(matchId, [car(winner, 1), car(1 - winner, 2)])
          break
        }
        case 4:
          await tick()
          break
        case 5:
          if (confirmed < head.sent.length) head.confirm(head.sent[confirmed++]!)
          break
      }
      payouts.look()
      const books = figures()
      expect({ step, ...books }).toEqual({
        step,
        sold: Number(sum("SELECT COALESCE(SUM(price_lovelace), 0) FROM orders WHERE status = 'confirmed'")),
        recorded: Number(sum('SELECT COALESCE(SUM(lovelace), 0) FROM payouts')),
        studio_paid: Number(sum("SELECT COALESCE(SUM(lovelace), 0) FROM payouts WHERE kind = 'studio' AND status = 'paid'")),
      })
    }
    const { sold, recorded, studio_paid } = figures()
    // The play reached all three.
    expect(Math.min(sold!, recorded!, studio_paid!)).toBeGreaterThan(0)
  })

  it('takes no turn and starts no race with fewer than two drivers who can pay', async () => {
    const { payouts } = server()
    const sessions = { authenticate: (header: string) => Promise.resolve(header.replace('Bearer ', '')) }
    const matches = createMatches({
      db,
      grants,
      shop: createShop(db, grants, []),
      sessions: sessions as never,
      catalog,
      stakes: payouts.stakes,
    })

    /** A signed-in driver on a socket that answers every ping. */
    async function join(address: string) {
      const events: ServerEvent[] = []
      const listener = matches.rules.accept({
        open: true,
        bufferedAmount: 0,
        send: (data) => void events.push(JSON.parse(data) as ServerEvent),
        close: () => {},
        terminate: () => {},
        probe: () => () => true,
        beat: () => true,
      })
      listener.message(JSON.stringify({ type: 'hello', token: address }))
      await vi.advanceTimersByTimeAsync(0)
      const last = <T extends ServerEvent['type']>(type: T) =>
        events.filter((event): event is Extract<ServerEvent, { type: T }> => event.type === type).at(-1)
      return { events, last, send: (command: Command) => listener.message(JSON.stringify(command)) }
    }
    for (const player of [ann, bob, cat]) grants.apply(player, 'turns', 1)

    // Quick match: one driver waits as long as it takes, and the count begins with the second.
    const a = await join(ann)
    a.send({ type: 'quick' })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(a.last('room')).toMatchObject({ startsInMs: null, starting: false })
    expect(a.last('race')).toBeUndefined()

    // A private room: its host cannot start it alone.
    const c = await join(cat)
    c.send({ type: 'create' })
    c.send({ type: 'start' })
    expect(c.last('error')).toMatchObject({ code: 'NEED_DRIVERS' })

    // Two in the room, and one of them has no turn left when the count ends: nobody is charged.
    const code = c.last('room')!.code!
    const b = await join(bob)
    b.send({ type: 'join', code })
    c.send({ type: 'start' })
    grants.spendTurn(bob)
    await vi.advanceTimersByTimeAsync(3_000)
    expect(b.last('error')).toMatchObject({ code: 'NO_TURNS' })
    expect(c.last('room')).toMatchObject({ starting: false })
    expect([grants.turnsOf(ann), grants.turnsOf(cat)]).toEqual([1, 1])
    expect([a.last('race'), c.last('race')]).toEqual([undefined, undefined])

    grants.apply(bob, 'turns', 1)
    b.send({ type: 'quick' })
    await vi.advanceTimersByTimeAsync(13_000)
    expect(a.last('race')).toBeDefined()
    expect([grants.turnsOf(ann), grants.turnsOf(bob)]).toEqual([0, 0])
    matches.close()
  })
})

describe('deploying a game that sells', () => {
  it('makes the key of the prize wallet once, when confirmed, and sends none to a Worker that has it', async () => {
    const game = mkdtempSync(join(tmpdir(), 'prize-deploy-'))
    const stateFile = join(game, 'state.json')
    const account = 'a'.repeat(32)
    const worker = `${account}/payment-game`
    const state = () =>
      JSON.parse(readFileSync(stateFile, 'utf8')) as {
        workers: Record<string, Record<string, string>>
        secretsFile?: { path: string }
      }
    const change = (changes: object) => writeFileSync(stateFile, JSON.stringify({ ...state(), ...changes }))
    const template = new URL('../../templates/prizes/.game/', import.meta.url)
    let config = readFileSync(new URL('wrangler.jsonc', template), 'utf8')
    for (const [name, value] of [['PAYMENTS', ''], ['HYDRA_NODE_URL', 'wss://head.example'], ['STUDIO_ADDRESS', studio]]) {
      config = setValue(config, ['vars', name!], value!)
    }
    writeFileSync(join(game, 'wrangler.jsonc'), config)
    writeFileSync(join(game, 'hydraone.json'), JSON.stringify(manifest))
    writeFileSync(join(game, 'package.json'), '{}')
    mkdirSync(join(game, 'node_modules', 'vite'), { recursive: true })
    writeFileSync(join(game, 'node_modules', 'vite', 'package.json'), '{}')
    // A demo this folder put online, whose owner has now opened sales.
    writeFileSync(join(game, 'cloudflare.json'), JSON.stringify({ accountId: account, worker: 'payment-game' }))
    const accounts = [{ id: account, name: 'Studio' }]
    const workers = { [worker]: { SESSION_SECRET: 'kept', HYDRA_NODE_TOKEN: 'kept' } }
    writeFileSync(stateFile, JSON.stringify({ loggedIn: true, accounts, workers, calls: [] }))

    const run = async (...args: string[]) => {
      const said: string[] = []
      const code = await deploy(args, {
        directory: game,
        interactive: false,
        nodeVersion: '24.0.0',
        env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: undefined, FAKE_WRANGLER_STATE: stateFile },
        wrangler: [process.execPath, fileURLToPath(new URL('../payment/support/fake-wrangler.mjs', import.meta.url))],
        log: (message) => said.push(message),
        ask: () => Promise.resolve(''),
        fetch: ((url: string) =>
          Promise.resolve(
            Response.json(url.includes('api.cloudflare.com') ? { success: true, result: { subdomain: 'studio' } } : { payments: 'on' }),
          )) as typeof fetch,
        health: { everyMs: 0, forMs: 200 },
      })
      return { code, said: said.join('\n') }
    }
    const file = join(game, '.secrets', 'payment-game-prize-wallet.key')

    const shown = await run()
    expect(shown.code, shown.said).toBe(0)
    expect(shown.said).toContain('PRIZE_WALLET_KEY (new, kept in .secrets/payment-game-prize-wallet.key)')
    expect(existsSync(file)).toBe(false)

    change({ deployFails: true })
    expect((await run('--yes')).code).toBe(1)
    const key = readFileSync(file, 'utf8')
    expect(key).toMatch(/^[0-9a-f]{64}$/)
    if (process.platform !== 'win32') expect(statSync(file).mode & 0o777).toBe(0o600)
    expect(existsSync(state().secretsFile!.path)).toBe(false)

    change({ deployFails: false })
    const sent = await run('--yes')
    expect(sent.code, sent.said).toBe(0)
    expect(state().workers[worker]).toMatchObject({ PRIZE_WALLET_KEY: key, SESSION_SECRET: 'kept' })
    expect(shown.said + sent.said).not.toContain(key)

    // The Worker has one now: whatever the file holds is not sent over it.
    writeFileSync(file, 'ab'.repeat(32))
    const again = await run('--yes')
    expect(again.said).not.toContain('PRIZE_WALLET_KEY')
    expect(state().workers[worker]!['PRIZE_WALLET_KEY']).toBe(key)
    rmSync(game, { recursive: true, force: true })
  })
})
