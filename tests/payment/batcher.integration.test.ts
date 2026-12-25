// Deposit, buy, withdraw on a real offline head: the stand-in batcher of "hydraone dev", the game
// server with BATCHER_URL, and the page's own code for what it checks and signs.
//
// Node.js only: the stand-in is on this machine, which a Worker, counting as production, refuses.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { type StandInServer, startStandInBatcher } from '../../packages/cli/src/stand-in-batcher/index.ts'
import { STAND_IN_SCRIPT_ADDRESS } from '../../packages/cli/src/stand-in-batcher/tx.ts'
import { createBatcher } from '../../templates/payment/src/platform/money/batcher.ts'
import { createMoney, type Money } from '../../templates/payment/src/platform/money/controller.ts'
import { connectChain, type Chain } from './support/chain.ts'
import { head, missingVariables } from './support/env.ts'
import { createGame, type Game, PLAYER_POLL_MS, waitFor } from './support/game.ts'
import { createWallet, signTx } from './support/wallet.ts'

const ADA = 1_000_000n
const FEE = 1_500_000n
// "turns-5" of templates/payment/hydraone.json.
const PRICE = 2n * ADA

const skipped = missingVariables.length > 0 || process.env['PAYMENT_TARGET'] === 'cloudflare'

describe.skipIf(skipped)('deposits and withdrawals on an offline head', { timeout: 300_000 }, () => {
  let standIn: StandInServer
  let game: Game
  let chain: Chain

  beforeAll(async () => {
    chain = await connectChain()
    standIn = await startStandInBatcher({
      head: { headId: 0, nodeUrl: head.url, nodeToken: head.token, nodeSigningKeyPath: head.nodeKeyPath },
      origins: [],
      delays: { submitted: 200, waiting: 200, batched: 200 },
    })
    game = await createGame({ target: 'node', batcherUrl: standIn.url })
  })
  afterAll(async () => {
    await game?.destroy()
    await standIn?.close()
    await chain?.close()
  })

  /** A signed-in player, with the page's deposit code and a wallet that signs what it is asked to. */
  async function open() {
    const wallet = createWallet()
    const player = await game.login(wallet)
    const headId = (await player.me() as unknown as { headId: string }).headId
    const money: Money = createMoney({
      batcher: createBatcher(standIn.url, 'payment-game'),
      wallet: { address: wallet.address, signTx: (cbor) => Promise.resolve(signTx(cbor, wallet.paymentKey)) },
      headId: () => headId,
      async coins() {
        const { body } = await game.call<{ headId: string; coins: { ref: string; lovelace: string }[] }>(
          'GET',
          '/api/coins',
          player.token,
        )
        return { headId: body.headId, coins: body.coins.map(({ ref, lovelace }) => ({ ref, lovelace: BigInt(lovelace) })) }
      },
      changed: () => {},
      balanceChanged: () => {},
    })
    const balance = async () => BigInt((await player.me()).balanceLovelace!)
    const reaches = (status: string) =>
      waitFor(
        `the transfer to be ${status}`,
        async () => {
          await money.refresh()
          return money.state.transfers[0]?.status === status
        },
        PLAYER_POLL_MS,
      )
    return { wallet, player, money, balance, reaches }
  }

  it('deposits, buys a pack and withdraws, in two parts', async () => {
    const { player, money, balance, reaches } = await open()
    const catalog = await game.call<{ batcherUrl: string; game: string }>('GET', '/api/catalog')
    // The slug of templates/payment/hydraone.json.
    expect(catalog.body).toMatchObject({ batcherUrl: standIn.url, game: 'payment-game' })

    await money.deposit(6n * ADA, FEE)
    expect(money.state.notice?.message).toContain('Deposit sent')
    await reaches('done')
    expect(await balance()).toBe(6n * ADA)

    const order = (await player.buy()).body
    expect((await player.submit(order.orderId, player.sign(order))).body.status).toBe('confirmed')
    expect(await balance()).toBe(6n * ADA - PRICE)

    const locked = await chain.balanceOf(STAND_IN_SCRIPT_ADDRESS)
    await money.withdraw(2_200_000n)
    expect(money.state.notice?.message).toContain('Withdrawal sent')
    // It left the balance with the player's own signature, before anything is paid out.
    // What stays is above the smallest withdrawal, so that it can be taken out next.
    expect(await balance()).toBe(1_800_000n)
    await reaches('done')

    await money.withdraw('all')
    await reaches('done')
    expect(await balance()).toBe(0n)
    expect((await chain.balanceOf(STAND_IN_SCRIPT_ADDRESS)) - locked).toBe(4n * ADA)
  })

  it('goes through the other ends of a transfer when the stand-in is told to', async () => {
    const { money, balance, reaches } = await open()
    const { batcher } = standIn

    batcher.set({ paused: true })
    await money.deposit(5n * ADA, FEE)
    expect(money.state.notice?.message).toContain('paused')
    batcher.set({ paused: false, gameOff: true })
    await money.deposit(5n * ADA, FEE)
    expect(money.state.notice?.message).toContain('not available for this game')
    batcher.set({ gameOff: false, deposits: 'refundable' })

    await money.deposit(5n * ADA, FEE)
    await reaches('refundable')
    await money.takeBack(money.state.transfers[0]!.txId)
    await reaches('refunded')

    for (const deposits of ['returned', 'expired'] as const) {
      batcher.set({ deposits })
      await money.deposit(5n * ADA, FEE)
      await reaches(deposits)
    }
    expect(await balance()).toBe(0n)

    batcher.set({ deposits: 'done' })
    await money.deposit(5n * ADA, FEE)
    await reaches('done')
    // Held back at "waiting" while paused, so that it is still there to cancel.
    batcher.set({ slow: true })
    await money.withdraw('all')
    batcher.set({ paused: true })
    await reaches('waiting')
    batcher.cancelWithdrawals()
    await reaches('cancelled')
    expect(await balance()).toBe(5n * ADA)
    batcher.set({ paused: false, slow: false })
  })
})
