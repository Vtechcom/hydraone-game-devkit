// Written before sent: a signed transaction reaches the head only once the database has it on disk.
// The node and the disk are stand-ins here, to hold one of them back; the order code is the real one.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

import { DEFAULT_PROTOCOL_PARAMETERS } from '@hydra-sdk/core'
import { afterAll, describe, expect, it } from 'vitest'

import { openDb } from '../../templates/payment/server/db-node.ts'
import { createGrants } from '../../templates/payment/server/economy/grants.ts'
import type { HydraNode } from '../../templates/payment/server/payments/node.ts'
import { createOrders } from '../../templates/payment/server/payments/orders.ts'
import { createWallet, signTx } from './support/wallet.ts'

const dataDir = mkdtempSync(join(tmpdir(), 'orders-test-'))
afterAll(() => rmSync(dataDir, { recursive: true, force: true }))

describe('sending an order', () => {
  it('waits until the database has the signed transaction on disk', async () => {
    let written!: () => void
    const onDisk = new Promise<void>((resolve) => (written = resolve))
    const db = Object.assign(openDb(dataDir), { flush: () => onDisk })

    const sent: string[] = []
    const node = {
      ready: true,
      headId: null,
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
    expect(orders.get(player.address, order.id).status).toBe('submitted')
    expect(sent).toEqual([])

    written()
    await expect.poll(() => sent.length).toBe(1)
    node.onEvent({ type: 'confirmed', transactions: [{ txId: order.tx_id, cborHex: sent[0]! }] })
    expect((await submitted).status).toBe('confirmed')
    expect(grants.turnsOf(player.address)).toBe(5)

    await orders.stop()
    db.close()
  })
})
