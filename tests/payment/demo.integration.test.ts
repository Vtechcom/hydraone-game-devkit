// The server with PAYMENTS=off as a real process, on both runtimes and with no head.
import { afterEach, describe, expect, it } from 'vitest'

import { createGame, type Game, type Target } from './support/game.ts'
import { createWallet } from './support/wallet.ts'

/** What templates/payment/hydraone.json declares. */
const PER_DAY = 10

const picked = process.env['PAYMENT_TARGET']
const targets: Target[] = picked ? [picked as Target] : ['node', 'cloudflare']

describe.each(targets)('a game without a head, %s', { timeout: 300_000 }, (target) => {
  let game: Game
  afterEach(async () => {
    await game.destroy()
  })

  it('starts, sells nothing, and counts the free runs of the day over a restart', async () => {
    game = await createGame({ target, payments: 'off' })
    expect((await game.call('GET', '/healthz')).body).toMatchObject({
      payments: 'off',
      node: { connected: false },
      head: { status: null },
    })
    const alice = await game.login(createWallet())
    expect((await alice.buy()).body.error?.code).toBe('PAYMENTS_OFF')

    const startRun = () => game.call<{ runId: string }>('POST', '/api/runs', alice.token)
    const race = async () => {
      const started = await startRun()
      if (started.status === 200) {
        await game.call('POST', `/api/runs/${started.body.runId}/finish`, alice.token, { score: 1, coins: 1 })
      }
      return started.status
    }
    const both = await Promise.all([startRun(), startRun()])
    expect(new Set(both.map((answer) => answer.body.runId)).size).toBe(1)
    for (let i = 0; i < PER_DAY; i++) expect(await race(), `race ${i + 1}`).toBe(200)
    expect(await race()).toBe(409)

    await game.stop()
    await game.start()
    expect((await alice.me()).turns).toBe(0)
    expect(await race()).toBe(409)
  })

  it.skipIf(target === 'node')('says that the free visits of the day are used up', async () => {
    game = await createGame({ target, payments: 'off' })
    expect(await game.call('GET', '/api/__test/used-up')).toMatchObject({
      status: 503,
      body: { error: { code: 'DAILY_LIMIT' } },
    })
    const broken = await fetch(`${game.url}/api/__test/broken`)
    expect([broken.status, (await broken.text()).includes('DAILY_LIMIT')]).toEqual([500, false])
  })
})
