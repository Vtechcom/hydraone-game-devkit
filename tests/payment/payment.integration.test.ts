import { setTimeout as sleep } from 'node:timers/promises'

import { CardanoWASM } from '@hydra-sdk/cardano-wasm'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { connectChain, type Chain } from './support/chain.ts'
import { head, missingVariables } from './support/env.ts'
import { createGame, PLAYER_POLL_MS, waitFor, type Game, type GameOptions, type Target } from './support/game.ts'
import { DEEP_CBOR, startProxy, type Proxy } from './support/proxy.ts'
import { createWallet, signData, signTx } from './support/wallet.ts'

const ADA = 1_000_000n
// The products of templates/payment/hydraone.json.
const PRICE = 2n * ADA // "turns-5"
const TURNS = 5
const COINS_PRICE = ADA // "coins-100"
const COINS = 100
/** Long enough for the server's periodic check to have run at least twice. */
const RETRY_WAIT_MS = 22_000

// Every case runs against both runtimes of the template, unless PAYMENT_TARGET picks one.
const picked = process.env['PAYMENT_TARGET']
const targets: Target[] = picked ? [picked as Target] : ['node', 'cloudflare']
if (targets.some((target) => !['node', 'cloudflare'].includes(target))) {
  throw new Error('PAYMENT_TARGET must be "node" or "cloudflare".')
}

if (missingVariables.length > 0) {
  // Written directly: Vitest's default reporter does not show console output of a skipped file.
  process.stderr.write(
    `Payment tests skipped: set ${missingVariables.join(', ')} to run them on a real offline head.\n`,
  )
}

describe.skipIf(missingVariables.length > 0).each(targets)('payments on an offline head, %s', { timeout: 300_000 }, (target) => {
  let chain: Chain
  let game: Game
  let proxy: Proxy | undefined

  beforeAll(async () => {
    chain = await connectChain()
  })
  afterAll(async () => {
    await chain.close()
  })
  afterEach(async () => {
    await game.destroy()
    await proxy?.close()
    proxy = undefined
  })

  const newGame = (options: Omit<GameOptions, 'target'> = {}) => createGame({ target, ...options })

  /** A signed-in player whose wallet holds one UTxO per amount. */
  async function player(...amounts: bigint[]) {
    const wallet = createWallet()
    if (amounts.length > 0) await chain.fund(wallet.address, ...amounts)
    return game.login(wallet)
  }

  const statusOf = async (orderId: string) =>
    (await game.sql<{ status: string }>('SELECT status FROM orders WHERE id = ?', orderId))[0]!.status

  const turnsInDb = async (address: string) =>
    (await game.sql<{ turns: number }>('SELECT turns FROM players WHERE address = ?', address))[0]?.turns ?? 0

  const becomes = (orderId: string, status: string) => async () => (await statusOf(orderId)) === status

  /** Moves an order's deadline into the past instead of waiting five minutes. */
  const age = (orderId: string) => game.sql('UPDATE orders SET expires_at = ? WHERE id = ?', Date.now() - 1, orderId)

  /** A player who was not there during the attack signs in and buys. */
  async function expectGameStillWorks() {
    const bystander = await player(10n * ADA)
    const order = (await bystander.buy()).body
    expect((await bystander.submit(order.orderId, bystander.sign(order))).body.status).toBe('confirmed')
    expect((await bystander.me()).turns).toBe(TURNS)
  }

  it('survives deeply nested CBOR in the sign-in request', async () => {
    game = await newGame()
    const mallory = createWallet()
    const { key } = signData(mallory, '00')
    // A COSE_Sign1 whose headers nest, directly and inside the protected header's byte string.
    const unprotected = '84' + '40' + 'a1' + '6178' + DEEP_CBOR + '4100' + '40'
    const protectedHeader = 'a1' + '6178' + DEEP_CBOR
    const inBytes = '84' + '59' + (protectedHeader.length / 2).toString(16).padStart(4, '0') + protectedHeader + 'a0' + '4100' + '40'
    const verify = (signature: string, coseKey: string) =>
      game.call('POST', '/api/auth/verify', undefined, {
        address: mallory.address,
        nonce: 'x',
        signature,
        key: coseKey,
      })

    // The same request many times over also used to end the process.
    for (let i = 0; i < 40; i++) {
      for (const [signature, coseKey] of [[unprotected, key], [inBytes, key], ['00', 'a1' + '6178' + DEEP_CBOR]]) {
        expect((await verify(signature!, coseKey!)).status).toBe(401)
      }
    }
    await expectGameStillWorks()
  })

  it('survives a deeply nested transaction on submit', async () => {
    game = await newGame()
    const mallory = await player(10n * ADA)
    const order = (await mallory.buy()).body
    // Deep witness data, small enough to pass the size limit of the order.
    const deep = '84' + 'a300d9010280018002' + '00' + 'a104' + '81' + '81'.repeat(900) + '00' + 'f5' + 'f6'
    // The same as an inline datum (tag 24) of an output, split into 32-byte chunks.
    const chunks = ('81'.repeat(400) + '00').match(/.{1,64}/g)!
    const datum = '5f' + chunks.map((c) => '58' + (c.length / 2).toString(16).padStart(2, '0') + c).join('') + 'ff'
    const address = '00'.repeat(29)
    const chunked = '84' + 'a300d901028001' + '81' + 'a300581d' + address + '010002' + '8201d818' + datum + '0200' + 'a0f5f6'
    // Within one player's rate limit, and many more than it took to break the parser.
    for (let i = 0; i < 45; i++) {
      const refused = await mallory.submit(order.orderId, [deep, '84' + DEEP_CBOR, chunked][i % 3]!)
      expect([refused.status, refused.body.error?.code]).toEqual([400, 'INVALID_TRANSACTION'])
    }
    await expectGameStillWorks()
    expect((await mallory.submit(order.orderId, mallory.sign(order))).body.status).toBe('confirmed')
  })

  it('survives data in the head that nests deeply', async () => {
    proxy = await startProxy()
    proxy.faults.hostileHead = true
    // As on a head with no history yet, where the bridge reads the UTxOs before any snapshot event.
    proxy.faults.truncateHistory = true
    game = await newGame({ nodeUrl: proxy.url })
    await expectGameStillWorks()
    await expectGameStillWorks()
  })

  it('shares one read of the head between balance requests, but not past a payment', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body
    await sleep(1_100)

    const before = proxy.snapshotReads()
    const all = await Promise.all(Array.from({ length: 10 }, () => alice.me()))
    expect(new Set(all.map((me) => me.balanceLovelace))).toEqual(new Set([String(10n * ADA)]))
    expect(proxy.snapshotReads() - before).toBe(1)

    await alice.submit(order.orderId, alice.sign(order))
    // Within the second of that read, but after a confirmation.
    expect((await alice.me()).balanceLovelace).toBe(String(10n * ADA - PRICE))
  })

  it('limits how fast one player or one address can ask, not what the UI polls', async () => {
    game = await newGame()
    const alice = await player()
    const bob = await player()
    const ask = (token: string) => game.call('GET', '/api/me', token)

    const burst = await Promise.all(Array.from({ length: 90 }, () => ask(alice.token)))
    expect(burst.filter((r) => r.status === 200).length).toBeGreaterThanOrEqual(55)
    const refused = burst.filter((r) => r.status === 429)
    expect(refused.length).toBeGreaterThan(0)
    expect(refused[0]!.body.error?.code).toBe('RATE_LIMITED')
    // Another player is not affected, and the first one is served again shortly.
    expect((await ask(bob.token)).status).toBe(200)
    await sleep(1_500)
    expect((await ask(alice.token)).status).toBe(200)

    const signIns = await Promise.all(
      Array.from({ length: 300 }, () =>
        game.call('POST', '/api/auth/challenge', undefined, { address: alice.wallet.address }),
      ),
    )
    expect(signIns.some((r) => r.status === 429)).toBe(true)
    expect(signIns.filter((r) => r.status === 200).length).toBeGreaterThanOrEqual(150)
  })

  const signedCborOf = async (orderId: string) =>
    (await game.sql<{ signed_cbor: string }>('SELECT signed_cbor FROM orders WHERE id = ?', orderId))[0]!.signed_cbor

  it('sends its own copy of the transaction with only the player’s witness', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body

    // The player's signature, one more from somebody else, and the "script failed" flag.
    const extra = CardanoWASM.FixedTransaction.from_hex(alice.sign(order))
    extra.sign_and_add_vkey_signature(createWallet().paymentKey)
    extra.set_is_valid(false)
    expect((await alice.submit(order.orderId, extra.to_hex())).body.status).toBe('confirmed')

    const sent = CardanoWASM.FixedTransaction.from_hex(await signedCborOf(order.orderId))
    expect(sent.is_valid()).toBe(true)
    expect(sent.witness_set().vkeys()?.len()).toBe(1)
    expect(await signedCborOf(order.orderId)).toBe(alice.sign(order))
  })

  it('refuses a witness with the player’s key and a wrong signature', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body

    const forged = CardanoWASM.FixedTransaction.from_hex(order.txCbor)
    const key = alice.wallet.paymentKey
    forged.add_vkey_witness(
      CardanoWASM.Vkeywitness.new(CardanoWASM.Vkey.new(key.to_public()), key.sign(Buffer.from('other bytes'))),
    )
    const refused = await alice.submit(order.orderId, forged.to_hex())
    expect([refused.status, refused.body.error?.code]).toEqual([400, 'MISSING_SIGNATURE'])
    expect(await statusOf(order.orderId)).toBe('created')
  })

  it('never marks an order confirmed without crediting it', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body
    await game.sql("CREATE TRIGGER no_credit BEFORE INSERT ON players BEGIN SELECT RAISE(ABORT, 'no credit'); END")

    expect((await alice.submit(order.orderId, alice.sign(order))).body.status).toBe('submitted')
    expect(await statusOf(order.orderId)).toBe('submitted')
    expect(await turnsInDb(alice.wallet.address)).toBe(0)

    await game.sql('DROP TRIGGER no_credit')
    await waitFor('the order to be confirmed', becomes(order.orderId, 'confirmed'))
    expect((await alice.me()).turns).toBe(TURNS)
  })

  it('answers 413 to a body that is too large, with or without a declared length', async () => {
    game = await newGame()
    const large = JSON.stringify({ address: 'a'.repeat(70_000) })
    expect((await game.call('POST', '/api/auth/challenge', undefined, { address: 'a'.repeat(70_000) })).body.error?.code).toBe(
      'PAYLOAD_TOO_LARGE',
    )
    const chunked = await fetch(`${game.url}/api/auth/challenge`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: new Blob([large]).stream(),
      duplex: 'half',
    })
    expect(chunked.status).toBe(413)
    expect(game.output()).not.toContain('HTTPException')
  })

  it('takes a sign-in signature once', async () => {
    game = await newGame()
    const wallet = createWallet()
    const challenge = await game.call<{ nonce: string; payload: string }>('POST', '/api/auth/challenge', undefined, {
      address: wallet.address,
    })
    const signed = { address: wallet.address, nonce: challenge.body.nonce, ...signData(wallet, challenge.body.payload) }
    const verify = () => game.call('POST', '/api/auth/verify', undefined, signed)

    const both = await Promise.all([verify(), verify()])
    expect(both.map((r) => r.status).sort()).toEqual([200, 401])
    expect((await verify()).body.error?.code).toBe('INVALID_SIGNATURE')
  })

  it('lets only the host origins frame it, and says whether there is versus play', async () => {
    game = await newGame()
    const api = await fetch(`${game.url}/api/catalog`)
    const page = await fetch(`${game.url}/`)

    expect(api.headers.get('content-security-policy')).toBe(`frame-ancestors ${game.hostOrigin}`)
    expect(api.headers.get('x-content-type-options')).toBe('nosniff')
    for (const header of ['content-security-policy', 'x-content-type-options']) {
      expect(page.headers.get(header)).toBe(api.headers.get(header))
    }
    // The UI is served by Workers Static Assets there; here only once somebody has built it.
    if (target === 'cloudflare') expect(page.status).toBe(200)
    expect(((await api.json()) as { versus: boolean }).versus).toBe(target === 'node')
  })

  it.runIf(target === 'cloudflare')('is made anew when its object could not start for a passing reason', async () => {
    // Ready only once a second object has started: the first one is not kept with its error.
    game = await newGame({ failStarts: 1 })
    expect(game.output()).toContain('test: the database does not answer')
    await expectGameStillWorks()
  })

  // On Node.js a commit is on disk when it returns; here the server has to wait for it.
  it.runIf(target === 'cloudflare')('sends nothing to the head before the signed transaction is on disk', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body

    await game.holdDisk()
    const request = alice.submit(order.orderId, alice.sign(order)).catch(() => null)
    await waitFor('the order to be written', becomes(order.orderId, 'submitted'))
    await sleep(RETRY_WAIT_MS)
    expect(proxy.count('NewTx')).toBe(0)

    await game.stop('SIGKILL')
    await request
    await game.start()
    await waitFor('the order to be confirmed', becomes(order.orderId, 'confirmed'))
    expect((await alice.me()).turns).toBe(TURNS)
    expect(proxy.count('NewTx')).toBe(1)
  })

  const startRun = (token: string) =>
    game.call<{ runId: string; resumed: boolean; turns: number }>('POST', '/api/runs', token)
  const finishRun = (token: string, runId: string) =>
    game.call<{ coinsAwarded: number }>('POST', `/api/runs/${runId}/finish`, token, { score: 1, coins: 1 })

  it('resumes an unfinished run without taking another turn', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body
    await alice.submit(order.orderId, alice.sign(order))

    // Two starts at once take one turn.
    const [first, second] = await Promise.all([startRun(alice.token), startRun(alice.token)])
    expect(second.body.runId).toBe(first.body.runId)
    expect([first.body.resumed, second.body.resumed].sort()).toEqual([false, true])
    // The answer was lost: asking again costs nothing, and the account shows the run.
    expect((await startRun(alice.token)).body).toEqual({ runId: first.body.runId, resumed: true, turns: TURNS - 1 })
    expect(await alice.me()).toMatchObject({ turns: TURNS - 1, openRun: { runId: first.body.runId } })

    expect((await finishRun(alice.token, first.body.runId)).body.coinsAwarded).toBe(1)
    expect((await finishRun(alice.token, first.body.runId)).body.error?.code).toBe('RUN_ALREADY_FINISHED')
    expect(await alice.me()).toMatchObject({ openRun: null, coins: 1 })
    const next = await startRun(alice.token)
    expect(next.body).toMatchObject({ resumed: false, turns: TURNS - 2 })
    expect(next.body.runId).not.toBe(first.body.runId)
  })

  it('refuses a transaction changed before submit', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body

    // Same inputs, but a lower price and another recipient, signed by the player.
    const attacker = createWallet()
    const coins = await chain.coinsOf(alice.wallet.address)
    const cheaper = await chain.build(alice.wallet, coins, [[attacker.address, ADA]])

    const changed = await alice.submit(order.orderId, signTx(cheaper, alice.wallet.paymentKey))
    expect([changed.status, changed.body.error?.code]).toEqual([409, 'TX_MISMATCH'])

    // The right transaction, signed by somebody else.
    const unsigned = await alice.submit(order.orderId, signTx(order.txCbor, attacker.paymentKey))
    expect([unsigned.status, unsigned.body.error?.code]).toEqual([400, 'MISSING_SIGNATURE'])

    expect((await alice.me()).turns).toBe(0)
    expect(await chain.balanceOf(alice.wallet.address)).toBe(10n * ADA)

    expect((await alice.submit(order.orderId, alice.sign(order))).body.status).toBe('confirmed')
    expect((await alice.me()).turns).toBe(TURNS)
    expect(await chain.balanceOf(game.studio.address)).toBe(PRICE)
  })

  it('credits once when the same transaction is submitted twice', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body
    const signed = alice.sign(order)

    const both = await Promise.all([alice.submit(order.orderId, signed), alice.submit(order.orderId, signed)])
    expect(both.map((r) => r.body.status)).toEqual(['confirmed', 'confirmed'])
    expect((await alice.submit(order.orderId, signed)).body.status).toBe('confirmed')

    expect((await alice.me()).turns).toBe(TURNS)
    expect(await chain.balanceOf(alice.wallet.address)).toBe(10n * ADA - PRICE)

    // Turns are also spent exactly once each.
    for (let used = 1; used <= TURNS; used++) {
      const run = await startRun(alice.token)
      expect(run.body).toMatchObject({ resumed: false, turns: TURNS - used })
      await finishRun(alice.token, run.body.runId)
    }
    expect((await startRun(alice.token)).body.error?.code).toBe('NO_TURNS')
  })

  it.each([
    { moment: 'after the node confirmed it', fault: 'dropConfirmations', reached: 'SnapshotConfirmed' },
    { moment: 'before it reached the node', fault: 'dropNewTx', reached: 'NewTx' },
  ] as const)('credits once when the server is killed $moment, then restarted', async ({ fault, reached }) => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body

    proxy.faults[fault] = true
    const request = alice.submit(order.orderId, alice.sign(order)).catch(() => null)
    await waitFor(reached, () => proxy!.saw(reached, reached === 'NewTx' ? undefined : order.txId))
    await game.stop('SIGKILL')
    await request

    expect(await statusOf(order.orderId)).toBe('submitted')
    expect(await turnsInDb(alice.wallet.address)).toBe(0)

    proxy.faults[fault] = false
    await game.start()
    await waitFor('the order to be confirmed', becomes(order.orderId, 'confirmed'))
    expect((await alice.me()).turns).toBe(TURNS)
    expect(await chain.balanceOf(alice.wallet.address)).toBe(10n * ADA - PRICE)

    // Another restart must not credit again.
    await game.stop()
    await game.start()
    expect((await alice.me()).turns).toBe(TURNS)
  })

  it('keeps one open order when a player orders twice at once', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const bob = await player(10n * ADA)

    const [first, second, other] = await Promise.all([alice.buy(), alice.buy(), bob.buy()])
    expect(second.body.orderId).toBe(first.body.orderId)
    expect(other.body.orderId).not.toBe(first.body.orderId)

    await Promise.all([
      alice.submit(first.body.orderId, alice.sign(first.body)),
      bob.submit(other.body.orderId, bob.sign(other.body)),
    ])
    expect((await alice.me()).turns).toBe(TURNS)
    expect((await bob.me()).turns).toBe(TURNS)
    expect(await chain.balanceOf(game.studio.address)).toBe(2n * PRICE)
  })

  it('leaves nothing or at least 1 ADA, and spends small UTxOs first', async () => {
    game = await newGame()

    const odd = await player(2_500_000n)
    const refused = await odd.buy()
    expect([refused.status, refused.body.error?.code]).toEqual([409, 'REMAINDER_TOO_SMALL'])
    expect((await odd.me()).turns).toBe(0)

    const poor = await player(1_500_000n)
    expect((await poor.buy()).body.error?.code).toBe('INSUFFICIENT_BALANCE')

    // Spending everything leaves nothing; 3 ADA leaves exactly 1 ADA.
    for (const [amount, left] of [
      [PRICE, []],
      [3n * ADA, [ADA]],
    ] as [bigint, bigint[]][]) {
      const buyer = await player(amount)
      const order = (await buyer.buy()).body
      expect((await buyer.submit(order.orderId, buyer.sign(order))).body.status).toBe('confirmed')
      expect((await buyer.me()).turns).toBe(TURNS)
      expect((await chain.coinsOf(buyer.wallet.address)).map((c) => c.lovelace)).toEqual(left)
    }

    const fragmented = await player(9n * ADA, 1_200_000n, 1_500_000n, 1_100_000n)
    const order = (await fragmented.buy()).body
    await fragmented.submit(order.orderId, fragmented.sign(order))
    expect((await fragmented.me()).turns).toBe(TURNS)
    // 1.1 + 1.2 leaves change of 0.3, so 1.5 is spent too; the large UTxO is not touched.
    expect((await chain.coinsOf(fragmented.wallet.address)).map((c) => c.lovelace).sort()).toEqual(
      [1_800_000n, 9n * ADA].sort(),
    )
  })

  it('credits an expired order whose transaction is confirmed anyway', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body
    const signed = alice.sign(order)
    await age(order.orderId)

    // The server no longer sends it.
    expect((await alice.submit(order.orderId, signed)).body.error?.code).toBe('ORDER_EXPIRED')
    expect((await alice.me()).turns).toBe(0)
    expect(await chain.balanceOf(alice.wallet.address)).toBe(10n * ADA)

    // Somebody else sends it to the head.
    await chain.submit(signed)
    await waitFor('the order to be confirmed', becomes(order.orderId, 'confirmed'))
    expect((await alice.me()).turns).toBe(TURNS)
  })

  it('credits an expired order confirmed while the server was down, from the node history', async () => {
    game = await newGame()
    const alice = await player(PRICE)
    const order = (await alice.buy()).body
    await age(order.orderId)
    expect((await alice.order(order.orderId)).body.status).toBe('expired')
    await game.stop()

    await chain.submit(alice.sign(order))
    // The studio spends the payment, so the snapshot no longer shows the transaction.
    await chain.send(game.studio, await chain.coinsOf(game.studio.address), [[createWallet().address, PRICE]])

    await game.start()
    await waitFor('the order to be confirmed', becomes(order.orderId, 'confirmed'))
    expect((await alice.me()).turns).toBe(TURNS)
  })

  it('logs a command the node cannot take, for the order it belongs to', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body

    proxy.faults.mangleNewTx = true
    expect((await alice.submit(order.orderId, alice.sign(order))).body.status).toBe('submitted')
    await waitFor('the log line', () => game.output().includes(`Node refused order ${order.orderId}`))
    expect(game.output()).toContain('InvalidInput')
    expect(game.output()).not.toContain(head.token)
  })

  /** Moves the submit of an order into the past instead of waiting ten minutes. */
  const ageSubmit = (orderId: string) =>
    game.sql('UPDATE orders SET submitted_at = ? WHERE id = ?', Date.now() - 11 * 60_000, orderId)

  it('lets the player order again once the head is another one', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(10n * ADA)
    const stuck = (await alice.buy()).body
    proxy.faults.dropNewTx = true
    await alice.submit(stuck.orderId, alice.sign(stuck))
    expect((await alice.me()).openOrder?.orderId).toBe(stuck.orderId)

    proxy.faults.dropNewTx = false
    proxy.faults.headId = `6f66666c696e652d${'00'.repeat(23)}ff`
    proxy.seen.length = 0
    proxy.disconnectAll()
    await waitFor('the order to be released', async () => (await alice.me()).openOrder === null, PLAYER_POLL_MS)

    const next = (await alice.buy()).body
    expect(next.orderId).not.toBe(stuck.orderId)
    expect((await alice.submit(next.orderId, alice.sign(next))).body.status).toBe('confirmed')
    expect((await alice.order(stuck.orderId)).body.status).toBe('submitted')
    expect((await alice.me()).turns).toBe(TURNS)
    // Only the new order was sent: the old one is not sent to the new head.
    expect(proxy.count('NewTx')).toBe(1)
  })

  it('stops blocking after ten minutes without its inputs, and still credits a late confirmation', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(PRICE)
    const first = (await alice.buy()).body

    // Confirmed, but neither an event, the history nor the snapshot shows it to the server.
    proxy.faults.dropConfirmations = true
    proxy.faults.truncateHistory = true
    const request = alice.submit(first.orderId, alice.sign(first)).catch(() => null)
    await waitFor('the confirmation', () => proxy!.saw('SnapshotConfirmed', first.txId))
    await request
    await chain.send(game.studio, await chain.coinsOf(game.studio.address), [[createWallet().address, PRICE]])
    proxy.faults.dropConfirmations = false
    await chain.fund(alice.wallet.address, PRICE)

    // Not yet ten minutes: it is still the open order.
    expect((await alice.buy()).body.orderId).toBe(first.orderId)
    const unresolved = async () => (await game.call<{ orders: object }>('GET', '/healthz')).body.orders
    expect(await unresolved()).toEqual({ unresolved: 0 })
    await ageSubmit(first.orderId)
    const second = (await alice.buy()).body
    expect(second.orderId).not.toBe(first.orderId)
    // The owner is told: /healthz counts it, and the log names the transaction.
    expect(await unresolved()).toEqual({ unresolved: 1 })
    const line = `Order ${first.orderId} may have been paid and cannot be decided: check transaction ${first.txId}.`
    await waitFor('the log line', () => game.output().includes(line))
    expect((await alice.order(first.orderId)).body.status).toBe('submitted')
    expect((await alice.me()).openOrder?.orderId).toBe(second.orderId)
    expect((await alice.submit(second.orderId, alice.sign(second))).body.status).toBe('confirmed')
    expect((await alice.me()).turns).toBe(TURNS)

    // The history comes back: the first payment is credited too, once.
    proxy.faults.truncateHistory = false
    proxy.disconnectAll()
    await waitFor('the late confirmation', becomes(first.orderId, 'confirmed'))
    expect(await unresolved()).toEqual({ unresolved: 0 })
    proxy.disconnectAll()
    await sleep(3_000)
    expect((await alice.me()).turns).toBe(2 * TURNS)
  })

  it('does not send a released order again when its inputs are back on the same head', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(10n * ADA)
    const released = (await alice.buy()).body
    const signed = alice.sign(released)
    proxy.faults.dropNewTx = true
    expect((await alice.submit(released.orderId, signed)).body.status).toBe('submitted')

    // Its inputs disappear and nothing says why, for more than ten minutes.
    proxy.faults.hideUtxosOf = alice.wallet.address
    await ageSubmit(released.orderId)
    await waitFor('the order to be released', async () => (await alice.me()).openOrder === null, PLAYER_POLL_MS)

    // They come back on the same head, as after an offline head is reset.
    proxy.faults.hideUtxosOf = undefined
    proxy.faults.dropNewTx = false
    await sleep(RETRY_WAIT_MS)
    expect(proxy.count('NewTx')).toBe(1)
    expect((await alice.me()).turns).toBe(0)

    // The player can order again, paying with another UTxO.
    await chain.fund(alice.wallet.address, PRICE)
    // The dropped send left the node silent, so the server may be reconnecting right now.
    let bought = await alice.buy()
    await waitFor('the head to be back', async () => bought.status === 200 || (bought = await alice.buy()).status === 200, PLAYER_POLL_MS)
    const next = bought.body
    expect(next.orderId).not.toBe(released.orderId)
    expect((await alice.submit(next.orderId, alice.sign(next))).body.status).toBe('confirmed')
    expect((await alice.me()).turns).toBe(TURNS)

    // The old transaction is confirmed after all: credited, once.
    await chain.submit(signed)
    await waitFor('the late confirmation', becomes(released.orderId, 'confirmed'))
    proxy.disconnectAll()
    await sleep(3_000)
    expect((await alice.me()).turns).toBe(2 * TURNS)
    expect(await chain.balanceOf(game.studio.address)).toBe(2n * PRICE)
  })

  it('keeps blocking while the inputs of the order are still in the head', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body
    proxy.faults.dropNewTx = true
    await alice.submit(order.orderId, alice.sign(order))
    await ageSubmit(order.orderId)

    expect((await alice.buy()).body.orderId).toBe(order.orderId)
    await sleep(RETRY_WAIT_MS)
    expect((await alice.me()).openOrder?.orderId).toBe(order.orderId)
  })

  it('credits from the snapshot when the head is no longer open', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body

    proxy.faults.dropConfirmations = true
    const request = alice.submit(order.orderId, alice.sign(order)).catch(() => null)
    await waitFor('the confirmation', () => proxy!.saw('SnapshotConfirmed', order.txId))
    await game.stop('SIGKILL')
    await request

    proxy.faults.dropConfirmations = false
    proxy.faults.truncateHistory = true
    proxy.faults.closedHead = true
    proxy.seen.length = 0
    await game.start('Closed')
    await waitFor('the order to be confirmed', becomes(order.orderId, 'confirmed'))
    expect((await alice.me()).turns).toBe(TURNS)
    expect(proxy.count('NewTx')).toBe(0)
    expect((await alice.buy()).body.error?.code).toBe('NODE_UNAVAILABLE')
  })

  it('reads the history again by itself while an order cannot be decided', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(PRICE)
    const order = (await alice.buy()).body
    await age(order.orderId)
    expect((await alice.order(order.orderId)).body.status).toBe('expired')
    await game.stop()
    await chain.submit(alice.sign(order))
    await chain.send(game.studio, await chain.coinsOf(game.studio.address), [[createWallet().address, PRICE]])

    // The first replay misses the transaction, as hydra-node does while another client reads it.
    proxy.faults.truncateHistory = true
    await game.start()
    await sleep(1_000)
    expect(await statusOf(order.orderId)).toBe('expired')
    proxy.faults.truncateHistory = false
    const before = proxy.connections()

    // No restart and no lost connection: the server reconnects on its own.
    await waitFor('the order to be confirmed', becomes(order.orderId, 'confirmed'))
    expect((await alice.me()).turns).toBe(TURNS)
    expect(proxy.connections()).toBeGreaterThan(before)
    expect(proxy.mostConnections()).toBe(1)
  })

  it('gives up reading the history again for an old order never sent, and still credits it', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const [alice, bob] = [await player(PRICE), await player(PRICE)]
    const [unseen, held] = [(await alice.buy()).body, (await bob.buy()).body]
    // Both expired a month ago.
    for (const order of [unseen, held]) {
      await game.sql(
        "UPDATE orders SET status = 'expired', expires_at = ? WHERE id = ?",
        Date.now() - 30 * 24 * 60 * 60_000,
        order.orderId,
      )
    }
    await game.stop()
    // Alice's payment was spent by the studio since, Bob's is still in the head.
    await chain.submit(alice.sign(unseen))
    await chain.send(game.studio, await chain.coinsOf(game.studio.address), [[createWallet().address, PRICE]])
    await chain.submit(bob.sign(held))

    // With a history that shows neither, only the snapshot can tell about Bob's.
    proxy.faults.truncateHistory = true
    const before = proxy.connections()
    await game.start()
    await waitFor('the order the head still holds', becomes(held.orderId, 'confirmed'))
    // Longer than a followed order takes to have the history read again.
    await sleep(25_000)
    expect(proxy.connections()).toBe(before + 1)
    expect(await statusOf(unseen.orderId)).toBe('expired')

    // The history shows it after all, at the next connection.
    proxy.faults.truncateHistory = false
    proxy.disconnectAll()
    await waitFor('the order the history shows', becomes(unseen.orderId, 'confirmed'))
    expect((await alice.me()).turns).toBe(TURNS)
    expect((await bob.me()).turns).toBe(TURNS)
  })

  it('does not let a player submit for another player’s order', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const mallory = await player(10n * ADA)
    const order = (await alice.buy()).body

    for (const signed of [mallory.sign(order), alice.sign(order)]) {
      const stolen = await mallory.submit(order.orderId, signed)
      expect([stolen.status, stolen.body.error?.code]).toEqual([404, 'ORDER_NOT_FOUND'])
    }
    expect((await mallory.order(order.orderId)).status).toBe(404)
    expect((await alice.me()).turns).toBe(0)
    expect((await mallory.me()).turns).toBe(0)

    await alice.submit(order.orderId, alice.sign(order))
    expect((await alice.me()).turns).toBe(TURNS)
    expect((await mallory.me()).turns).toBe(0)
  })

  it('does not reject a confirmed transaction when its resend returns TxInvalid', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    // An exact balance: after the studio spends the payment, no output of the transaction is left.
    const alice = await player(PRICE)
    const order = (await alice.buy()).body

    const signed = alice.sign(order)
    // Neither the live events nor a replay of the history tell the server that it was confirmed.
    proxy.faults.dropConfirmations = true
    proxy.faults.truncateHistory = true
    const request = alice.submit(order.orderId, signed).catch(() => null)
    await waitFor('the confirmation', () => proxy!.saw('SnapshotConfirmed', order.txId))
    await chain.send(game.studio, await chain.coinsOf(game.studio.address), [[createWallet().address, PRICE]])

    // The same transaction is sent again, and the node answers everybody with TxInvalid.
    await expect(chain.submit(signed)).rejects.toMatchObject({ tag: 'TxInvalid' })
    await waitFor('TxInvalid', () => proxy!.saw('TxInvalid', order.txId))
    await sleep(1_000)
    expect(await statusOf(order.orderId)).toBe('submitted')
    expect((await alice.me()).turns).toBe(0)
    await request

    // Its inputs are gone from the head, so the server does not send it any more.
    await sleep(RETRY_WAIT_MS)
    expect(proxy.count('NewTx')).toBe(1)
    await game.stop('SIGKILL')

    // After a restart without that part of the history, it still cannot tell what happened.
    proxy.faults.dropConfirmations = false
    proxy.seen.length = 0
    await game.start()
    await sleep(RETRY_WAIT_MS)
    expect(proxy.count('NewTx')).toBe(0)
    expect(await statusOf(order.orderId)).toBe('submitted')
    expect((await alice.me()).turns).toBe(0)

    // With the history, a reconnect is enough to find the confirmation.
    proxy.faults.truncateHistory = false
    proxy.disconnectAll()
    await waitFor('the order to be confirmed', becomes(order.orderId, 'confirmed'))
    expect((await alice.me()).turns).toBe(TURNS)
  })

  it('rejects a submitted order whose UTxOs another transaction spent, without sending it again', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body

    proxy.faults.dropNewTx = true
    expect((await alice.submit(order.orderId, alice.sign(order))).body.status).toBe('submitted')
    await chain.send(alice.wallet, await chain.coinsOf(alice.wallet.address), [[createWallet().address, ADA]])
    proxy.faults.dropNewTx = false

    await waitFor('the order to be rejected', becomes(order.orderId, 'rejected'))
    expect(proxy.count('NewTx')).toBe(1)
    expect((await alice.me()).turns).toBe(0)
  })

  it('sends an unanswered order again only at growing intervals', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body

    proxy.faults.dropNewTx = true
    await alice.submit(order.orderId, alice.sign(order))
    // Sent on submit, again after about 10 seconds, and not before another minute.
    await sleep(35_000)
    expect(proxy.count('NewTx')).toBe(2)
    expect(await statusOf(order.orderId)).toBe('submitted')
  })

  it('gives a rebuilt order its own txId and credits its payment once', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const expired = (await alice.buy()).body
    await age(expired.orderId)

    // Same player, price and UTxOs.
    const rebuilt = (await alice.buy()).body
    expect(rebuilt.orderId).not.toBe(expired.orderId)
    expect(rebuilt.txId).not.toBe(expired.txId)
    expect(await statusOf(expired.orderId)).toBe('expired')

    expect((await alice.submit(rebuilt.orderId, alice.sign(rebuilt))).body.status).toBe('confirmed')
    expect((await alice.me()).turns).toBe(TURNS)
    expect(await statusOf(expired.orderId)).toBe('expired')
  })

  it('replaces an unsent order when another product is picked', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const turns = (await alice.buy('turns-5')).body
    const signed = alice.sign(turns)
    const coins = (await alice.buy('coins-100')).body
    expect(coins).toMatchObject({ productId: 'coins-100', status: 'created' })
    expect(await statusOf(turns.orderId)).toBe('expired')
    expect((await alice.me()).openOrder?.orderId).toBe(coins.orderId)

    expect((await alice.submit(turns.orderId, signed)).body.error?.code).toBe('ORDER_EXPIRED')
    expect(await alice.me()).toMatchObject({ turns: 0, coins: 0 })
    expect(await chain.balanceOf(alice.wallet.address)).toBe(10n * ADA)

    expect((await alice.submit(coins.orderId, alice.sign(coins))).body.status).toBe('confirmed')
    expect(await alice.me()).toMatchObject({ turns: 0, coins: COINS })
    expect(await chain.balanceOf(alice.wallet.address)).toBe(10n * ADA - COINS_PRICE)
  })

  it('credits a replaced order once if its transaction is confirmed after all', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const turns = (await alice.buy('turns-5')).body
    const coins = (await alice.buy('coins-100')).body

    // Somebody else sends the replaced transaction. It spends what the new order needs.
    await chain.submit(alice.sign(turns))
    await waitFor('the replaced order to be confirmed', becomes(turns.orderId, 'confirmed'))
    expect((await alice.submit(coins.orderId, alice.sign(coins))).body.status).toBe('rejected')
    expect(await alice.me()).toMatchObject({ turns: TURNS, coins: 0 })
  })

  it('either sends the old order or expires it when a submit races its replacement', async () => {
    game = await newGame()
    for (const submitFirst of [true, false, true, false]) {
      const alice = await player(10n * ADA)
      const turns = (await alice.buy('turns-5')).body
      const signed = alice.sign(turns)

      const submit = () => alice.submit(turns.orderId, signed)
      const replace = () => alice.buy('coins-100')
      const [submitted, replacement] = submitFirst
        ? await Promise.all([submit(), replace()])
        : await Promise.all([replace(), submit()]).then(([b, a]) => [a, b] as const)

      if (submitted.status === 200) {
        await waitFor('the old order to be confirmed', becomes(turns.orderId, 'confirmed'))
        // Either the old order was returned, or it was already confirmed and a new one was made.
        if (replacement.body.orderId !== turns.orderId) expect(replacement.body.productId).toBe('coins-100')
        expect(await alice.me()).toMatchObject({ turns: TURNS, coins: 0 })
        expect(await chain.balanceOf(alice.wallet.address)).toBe(10n * ADA - PRICE)
      } else {
        expect(submitted.body.error?.code).toBe('ORDER_EXPIRED')
        expect(await statusOf(turns.orderId)).toBe('expired')
        expect(replacement.body.productId).toBe('coins-100')
        expect(await alice.me()).toMatchObject({ turns: 0, coins: 0 })
        expect(await chain.balanceOf(alice.wallet.address)).toBe(10n * ADA)
      }
    }
  })

  it('credits a coin pack once, and the shop never spends more than the player has', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const order = (await alice.buy('coins-100')).body

    const signed = alice.sign(order)
    await Promise.all([alice.submit(order.orderId, signed), alice.submit(order.orderId, signed)])
    await alice.submit(order.orderId, signed)
    expect(await alice.me()).toMatchObject({ coins: COINS, turns: 0 })
    expect(await chain.balanceOf(game.studio.address)).toBe(COINS_PRICE)

    // 100 coins pay for one of these 60-coin upgrades, not both.
    const buy = (item: string) => game.call<{ coins: number }>('POST', `/api/shop/${item}/purchase`, alice.token)
    const purchases = await Promise.all([buy('speed-1'), buy('grip-1')])
    expect(purchases.map((r) => r.status).sort()).toEqual([200, 409])
    expect(purchases.find((r) => r.status === 409)!.body.error?.code).toBe('NOT_ENOUGH_COINS')

    const after = await alice.me()
    expect(after.coins).toBe(COINS - 60)
    expect(after.items).toHaveLength(1)
    expect((await buy(after.items[0]!)).body.error?.code).toBe('ALREADY_OWNED')
    expect((await alice.me()).coins).toBe(COINS - 60)

    // The same item twice at once, with coins for two: it is paid for once.
    const more = (await alice.buy('coins-100')).body
    await alice.submit(more.orderId, alice.sign(more))
    const twice = await Promise.all([buy('shield-1'), buy('shield-1')])
    expect(twice.map((r) => r.status).sort()).toEqual([200, 409])
    expect(twice.find((r) => r.status === 409)!.body.error?.code).toBe('ALREADY_OWNED')
    expect((await alice.me()).coins).toBe(2 * COINS - 60 - 80)
  })

  it('pays a run once, to its owner, up to the cap', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const mallory = await player()
    const order = (await alice.buy()).body
    await alice.submit(order.orderId, alice.sign(order))

    const run = await game.call<{ runId: string; turns: number }>('POST', '/api/runs', alice.token)
    expect(run.body.turns).toBe(TURNS - 1)
    const finish = (token: string) =>
      game.call<{ coinsAwarded: number; coins: number }>('POST', `/api/runs/${run.body.runId}/finish`, token, {
        score: 10,
        coins: 1_000_000,
      })

    expect((await finish(mallory.token)).body.error?.code).toBe('RUN_NOT_FOUND')
    const both = await Promise.all([finish(alice.token), finish(alice.token)])
    expect(both.map((r) => r.status).sort()).toEqual([200, 409])
    expect(both.find((r) => r.status === 200)!.body).toMatchObject({ coinsAwarded: 20, coins: 20 })
    expect((await finish(alice.token)).body.error?.code).toBe('RUN_ALREADY_FINISHED')
    expect((await alice.me()).coins).toBe(20)
    expect((await mallory.me()).coins).toBe(0)
  })

  it('rejects an order whose UTxOs another transaction spent', async () => {
    game = await newGame()
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body

    await chain.send(alice.wallet, await chain.coinsOf(alice.wallet.address), [[createWallet().address, ADA]])
    expect((await alice.submit(order.orderId, alice.sign(order))).body.status).toBe('rejected')
    expect((await alice.me()).turns).toBe(0)

    const next = (await alice.buy()).body
    await alice.submit(next.orderId, alice.sign(next))
    expect((await alice.me()).turns).toBe(TURNS)
  })

  const healthOf = async () =>
    (await game.call<{ head: { status: string | null } }>('GET', '/healthz')).body

  it('reconnects when the connection stays open and says nothing', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(10n * ADA)
    const order = (await alice.buy()).body
    const before = proxy.connections()

    proxy.mute()
    await alice.submit(order.orderId, alice.sign(order))
    await waitFor('a new connection', () => proxy!.connections() > before)
    expect(game.output()).toContain('stopped answering')

    // The new connection works.
    await waitFor('the order to be confirmed', becomes(order.orderId, 'confirmed'))
    await waitFor('the head to be back', async () => (await healthOf()).head.status === 'Open')
    const next = (await alice.buy()).body
    expect((await alice.submit(next.orderId, alice.sign(next))).body.status).toBe('confirmed')
    expect((await alice.me()).turns).toBe(2 * TURNS)
  })

  it('refuses orders while the node refuses connections, then reconnects and finishes them', async () => {
    proxy = await startProxy()
    game = await newGame({ nodeUrl: proxy.url })
    const alice = await player(10n * ADA)
    const bob = await player(10n * ADA)
    const order = (await alice.buy()).body

    proxy.faults.dropNewTx = true
    expect((await alice.submit(order.orderId, alice.sign(order))).body.status).toBe('submitted')
    // A submitted order is never replaced, whatever product is asked for.
    expect((await alice.buy('coins-100')).body).toMatchObject({ orderId: order.orderId, productId: 'turns-5' })
    proxy.faults.refuse = true
    proxy.disconnectAll()

    await waitFor('the server to notice', async () => (await bob.buy()).status === 503, PLAYER_POLL_MS)
    // The server stays healthy for `hydraone dev` and reports the lost node in the body.
    const health = await game.call<{ node: { connected: boolean } }>('GET', '/healthz')
    expect([health.status, health.body.node.connected]).toEqual([200, false])
    expect((await bob.buy()).body.error?.code).toBe('NODE_UNAVAILABLE')
    expect((await alice.order(order.orderId)).body.status).toBe('submitted')
    expect((await alice.me()).turns).toBe(0)

    proxy.faults.refuse = false
    proxy.faults.dropNewTx = false
    await waitFor('the order to be confirmed', becomes(order.orderId, 'confirmed'))
    expect((await alice.me()).turns).toBe(TURNS)
    expect((await bob.buy()).status).toBe(200)
    expect(proxy.mostConnections()).toBe(1)
    // The log covers a lost connection and reconnects, and must not show the node token.
    expect(game.output()).not.toContain(head.token)
  })
})
