// Written before sent: a signed transaction reaches the head only once the database has it on disk,
// and only if it is still one to send by then. The node and the disk are stand-ins here, to hold one
// of them back; the order code is the real one.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

import { DEFAULT_PROTOCOL_PARAMETERS } from '@hydra-sdk/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { openDb } from '../../templates/payment/server/db-node.ts'
import { createGrants } from '../../templates/payment/server/economy/grants.ts'
import type { HydraNode } from '../../templates/payment/server/payments/node.ts'
import { createOrders } from '../../templates/payment/server/payments/orders.ts'
import { createWallet, signTx } from './support/wallet.ts'

/** An order the player has just submitted, while the database has not yet written it to disk. */
async function submitHeld() {
  const dataDir = mkdtempSync(join(tmpdir(), 'orders-test-'))
  let written!: () => void
  const onDisk = new Promise<void>((resolve) => (written = resolve))
  const db = Object.assign(openDb(dataDir), { flush: () => onDisk })

  const sent: string[] = []
  const node = {
    ready: true,
    headId: 'head-a',
    headStatus: null,
    onEvent: (event: unknown) => void event,
    coinsOf: () => Promise.resolve([{ txHash: 'ab'.repeat(32), index: 0, lovelace: 10_000_000n }]),
    protocol: () => Promise.resolve(DEFAULT_PROTOCOL_PARAMETERS),
    send: (cbor: string) => void sent.push(cbor),
  }
  const player = createWallet()
  const products = [{ id: 'turns-5', kind: 'turns' as const, amount: 5, priceLovelace: 2_000_000n }]
  const grants = createGrants(db)
  const orders = createOrders(db, node as unknown as HydraNode, grants, createWallet().address, products)
  orders.start()

  const order = await orders.create(player.address, 'turns-5')
  const submitted = orders.submit(player.address, order.id, signTx(order.unsigned_cbor, player.paymentKey))
  await sleep(100)

  /** The head confirms the transaction, which ends the submit request; then everything is closed. */
  async function finish() {
    node.onEvent({ type: 'confirmed', transactions: [{ txId: order.tx_id, cborHex: '' }] })
    const answer = await submitted
    const turns = grants.turnsOf(player.address)
    await orders.stop()
    db.close()
    return { status: answer.status, turns }
  }

  return { db, node, sent, orders, player, order, written, finish }
}

const SECOND = 1000
const MINUTE = 60 * SECOND

describe('sending an order', () => {
  let held: Awaited<ReturnType<typeof submitHeld>>
  const dirs: string[] = []

  beforeEach(async () => {
    held = await submitHeld()
    dirs.push(held.db.name)
  })
  afterEach(() => {
    vi.useRealTimers()
    for (const file of dirs.splice(0)) rmSync(join(file, '..'), { recursive: true, force: true })
  })

  it('waits until the database has the signed transaction on disk', async () => {
    const { orders, player, order, sent, written, finish } = held
    expect(orders.get(player.address, order.id).status).toBe('submitted')
    expect(sent).toEqual([])

    written()
    await expect.poll(() => sent.length).toBe(1)
    expect(await finish()).toEqual({ status: 'confirmed', turns: 5 })
  })

  // What a server that sleeps sets its alarm by.
  it('is looked at again at growing intervals while it is undecided, and no more once decided', async () => {
    const { db, node, orders, order, written, finish } = held
    written()
    await sleep(20)
    /** How long from now the next look is, for an order submitted this long ago and not sent since. */
    const waitAt = (age: number, reached?: boolean) => {
      db.prepare('UPDATE orders SET submitted_at = ? WHERE id = ?').run(Date.now() - age, order.id)
      return orders.nextCheckAt(reached)! - Date.now()
    }
    const near = (wait: number, expected: number) => expect(Math.abs(wait - expected)).toBeLessThan(SECOND)

    // Just sent: when it may be sent again.
    near(orders.nextCheckAt()! - Date.now(), 10 * SECOND)
    // Past that moment with nothing sent, as when the node cannot be reached: the age decides.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + 2 * 60 * MINUTE)
    near(waitAt(0), 10 * SECOND)
    near(waitAt(30 * SECOND), MINUTE)
    near(waitAt(5 * MINUTE), 10 * MINUTE)
    near(waitAt(60 * MINUTE), 60 * MINUTE)
    near(waitAt(24 * 60 * MINUTE), 60 * MINUTE)
    // After a run that did not reach the node, a young order waits ten minutes at the most.
    near(waitAt(30 * SECOND, false), MINUTE)
    near(waitAt(60 * MINUTE, false), 10 * MINUTE)
    near(waitAt(25 * 60 * MINUTE, false), 60 * MINUTE)
    vi.useRealTimers()

    node.onEvent({ type: 'confirmed', transactions: [{ txId: order.tx_id, cborHex: '' }] })
    expect(orders.nextCheckAt()).toBeNull()
    await finish()
  })

  it.each<[string, (state: typeof held) => void]>([
    ['the head is no longer open', ({ node }) => (node.ready = false)],
    ['another head has taken its place', ({ node }) => (node.headId = 'head-b')],
    ['the order was released', ({ db, order }) => db.prepare('UPDATE orders SET released = 1 WHERE id = ?').run(order.id)],
    ['the order was decided', ({ db, order }) => db.prepare("UPDATE orders SET status = 'rejected' WHERE id = ?").run(order.id)],
  ])('sends nothing when, while it waited, %s', async (_change, apply) => {
    apply(held)
    held.written()
    await sleep(50)
    expect(held.sent).toEqual([])
    await held.finish()
  })
})
