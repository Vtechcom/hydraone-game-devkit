// The order state machine:
//
//   created ──send──> submitted ──SnapshotConfirmed──> confirmed
//      │                 └──TxInvalid, after reconciliation──> rejected
//      └──after 5 minutes──> expired
//   expired, rejected ──SnapshotConfirmed──> confirmed
//
// The player receives what the order bought when, and only when, its txId is confirmed.
import { randomUUID } from 'node:crypto'

import { parsePlayerAddress } from '../address.ts'
import { isSafeCbor } from '../cbor.ts'
import type { Db } from '../db.ts'
import type { Product, ProductKind } from '../economy/catalog.ts'
import type { Grants } from '../economy/grants.ts'
import { ApiError } from '../errors.ts'
import { selectCoins } from './coins.ts'
import type { ConfirmedTx, HydraNode, NodeEvent } from './node.ts'
import { addPlayerWitness, buildPayment, inputsOf, txIdOf } from './tx.ts'

export const ORDER_TTL_MS = 5 * 60_000
/** How long a submit request waits for the head before answering "submitted". */
const SETTLE_WAIT_MS = 5_000
/** Submitted orders older than this are checked again on every periodic run. */
const RECONCILE_AFTER_MS = 5_000
const RECONCILE_INTERVAL_MS = 10_000
/** What a signed transaction may add to the unsigned one: a few key witnesses. */
const WITNESS_BYTES = 1024
/** Above the largest transaction a head accepts. */
const MAX_TX_BYTES = 64 * 1024

export type OrderStatus = 'created' | 'submitted' | 'confirmed' | 'expired' | 'rejected'

export interface Order {
  id: string
  player: string
  product_id: string
  kind: ProductKind
  amount: number
  price_lovelace: string
  tx_id: string
  unsigned_cbor: string
  signed_cbor: string | null
  status: OrderStatus
  created_at: number
  expires_at: number
  submitted_at: number | null
  confirmed_at: number | null
}

/** True when the node says the transaction's inputs or outputs are already used: it may have been applied. */
const mayBeApplied = (reason: string) =>
  /All inputs are spent|BadInputsUTxO|output the head already holds/i.test(reason)

export function createOrders(db: Db, node: HydraNode, grants: Grants, studioAddress: string, products: Product[]) {
  const sql = {
    byId: db.prepare<[string, string], Order>('SELECT * FROM orders WHERE id = ? AND player = ?'),
    byTxId: db.prepare<[string], Order>('SELECT * FROM orders WHERE tx_id = ?'),
    open: db.prepare<[string], Order>("SELECT * FROM orders WHERE player = ? AND status IN ('created', 'submitted')"),
    unconfirmed: db.prepare<[], Order>("SELECT * FROM orders WHERE status <> 'confirmed'"),
    stuck: db.prepare<[number], Order>("SELECT * FROM orders WHERE status = 'submitted' AND submitted_at <= ?"),
    insert: db.prepare<[string, string, string, ProductKind, number, string, string, string, number, number]>(
      `INSERT INTO orders (id, player, product_id, kind, amount, price_lovelace, tx_id, unsigned_cbor,
                           status, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'created', ?, ?)`,
    ),
    expireStale: db.prepare<[string, number]>(
      "UPDATE orders SET status = 'expired' WHERE player = ? AND status = 'created' AND expires_at <= ?",
    ),
    expire: db.prepare<[string]>("UPDATE orders SET status = 'expired' WHERE id = ? AND status = 'created'"),
    submit: db.prepare<[string, number, string]>(
      "UPDATE orders SET status = 'submitted', signed_cbor = ?, submitted_at = ? WHERE id = ? AND status = 'created'",
    ),
    reject: db.prepare<[string]>("UPDATE orders SET status = 'rejected' WHERE id = ? AND status = 'submitted'"),
    confirm: db.prepare<[number, string], Pick<Order, 'id' | 'player' | 'kind' | 'amount'>>(
      `UPDATE orders SET status = 'confirmed', confirmed_at = ?
       WHERE tx_id = ? AND status <> 'confirmed' RETURNING id, player, kind, amount`,
    ),
  }

  /** Which transaction consumed each input, from the confirmed transactions of the node. */
  const spentBy = new Map<string, string>()

  const waiters = new Map<string, Set<() => void>>()
  const settled = (txId: string) => waiters.get(txId)?.forEach((resolve) => resolve())

  // The status change and the grant are one transaction, and only the first confirmation changes the status.
  const confirmOnce = db.transaction((txId: string) => {
    const order = sql.confirm.get(Date.now(), txId)
    if (order) grants.apply(order.player, order.kind, order.amount)
    return order
  })

  function confirm(txId: string): void {
    const order = confirmOnce(txId)
    if (!order) return
    console.log(`Order ${order.id} confirmed (tx ${txId}).`)
    settled(txId)
  }

  /** Expires the order that was never sent, if any, and stores the one that replaces it. */
  const replace = db.transaction((oldId: string | undefined, insert: () => unknown) => {
    if (oldId) sql.expire.run(oldId)
    insert()
  })

  function waitUntilSettled(txId: string): Promise<void> {
    return new Promise((resolve) => {
      const set = waiters.get(txId) ?? new Set()
      waiters.set(txId, set)
      const done = () => {
        clearTimeout(timer)
        set.delete(done)
        if (set.size === 0) waiters.delete(txId)
        resolve()
      }
      const timer = setTimeout(done, SETTLE_WAIT_MS)
      set.add(done)
      if (sql.byTxId.get(txId)?.status !== 'submitted') done()
    })
  }

  // One order operation at a time per player.
  const queues = new Map<string, Promise<unknown>>()
  function exclusive<T>(player: string, task: () => T | Promise<T>): Promise<T> {
    const result = (queues.get(player) ?? Promise.resolve()).then(task)
    const tail = result.catch(() => {})
    queues.set(player, tail)
    void tail.then(() => {
      if (queues.get(player) === tail) queues.delete(player)
    })
    return result
  }

  const nodeUnavailable = () =>
    new ApiError(503, 'NODE_UNAVAILABLE', 'The game cannot reach the Hydra head right now. Try again shortly.')

  async function fromNode<T>(request: () => Promise<T>): Promise<T> {
    if (!node.ready) throw nodeUnavailable()
    try {
      return await request()
    } catch (error) {
      if (error instanceof ApiError) throw error
      console.warn(`Hydra node request failed: ${(error as Error).message}`)
      throw nodeUnavailable()
    }
  }

  function send(order: Order): void {
    try {
      node.send(order.signed_cbor!)
    } catch {
      // The order stays submitted and the next reconciliation sends it again.
      console.warn(`Could not send order ${order.id} to the head.`)
    }
  }

  function get(player: string, id: string): Order {
    sql.expireStale.run(player, Date.now())
    const order = sql.byId.get(id, player)
    // Another player's order looks exactly like one that does not exist.
    if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.')
    return order
  }

  function openOrder(player: string): Order | undefined {
    sql.expireStale.run(player, Date.now())
    return sql.open.get(player)
  }

  function create(player: string, productId: string): Promise<Order> {
    const product = products.find((candidate) => candidate.id === productId)
    if (!product) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'This product is not for sale.')

    return exclusive(player, async () => {
      if (!node.ready) throw nodeUnavailable()

      const open = openOrder(player)
      if (open?.status === 'submitted') return open

      const coins = await fromNode(() => node.coinsOf(player))
      if (open?.product_id === product.id) {
        const available = new Set(coins.map((coin) => `${coin.txHash}#${coin.index}`))
        if (inputsOf(open.unsigned_cbor).every((ref) => available.has(ref))) return get(player, open.id)
      }

      const id = randomUUID()
      const selected = selectCoins(coins, product.priceLovelace)
      const protocol = await fromNode(() => node.protocol())
      const { cbor, txId } = await buildPayment({
        orderId: id,
        player,
        studio: studioAddress,
        price: product.priceLovelace,
        coins: selected,
        protocol,
      })
      const now = Date.now()
      // The old order is replaced only once the new one is ready, and both change together.
      replace(open?.id, () =>
        sql.insert.run(
          id,
          player,
          product.id,
          product.kind,
          product.amount,
          String(product.priceLovelace),
          txId,
          cbor,
          now,
          now + ORDER_TTL_MS,
        ),
      )
      return get(player, id)
    })
  }

  async function submit(player: string, id: string, signedCbor: string): Promise<Order> {
    const order = get(player, id)

    const unreadable = new ApiError(400, 'INVALID_TRANSACTION', 'The signed transaction cannot be read.')
    if (!isSafeCbor(signedCbor, order.unsigned_cbor.length / 2 + WITNESS_BYTES)) throw unreadable
    let txId: string
    try {
      txId = txIdOf(signedCbor)
    } catch {
      throw unreadable
    }
    if (txId !== order.tx_id) {
      throw new ApiError(409, 'TX_MISMATCH', 'This is not the transaction the server created for this order.')
    }

    await exclusive(player, () => {
      const current = get(player, id)
      // Replaced or timed out: it is not sent, so the player is not charged for it.
      if (current.status === 'expired') {
        throw new ApiError(409, 'ORDER_EXPIRED', 'This order has expired. Start the purchase again.')
      }
      if (current.status !== 'created') return

      const keyHash = parsePlayerAddress(player)!.paymentKeyHash
      const signed = addPlayerWitness(current.unsigned_cbor, signedCbor, keyHash)
      if (!signed) throw new ApiError(400, 'MISSING_SIGNATURE', 'The transaction is not signed by your wallet.')
      if (!node.ready) throw nodeUnavailable()

      // Written before sending: after a crash the server knows what may have reached the head.
      if (sql.submit.run(signed, Date.now(), id).changes === 1) send({ ...current, signed_cbor: signed })
    })

    await waitUntilSettled(order.tx_id)
    return get(player, id)
  }

  /** Decides what a TxInvalid means for a submitted order. Unclear cases stay submitted. */
  async function settleInvalid(txId: string, reason: string): Promise<void> {
    const order = sql.byTxId.get(txId)
    if (order?.status !== 'submitted') return

    // Resending a confirmed transaction is also answered with TxInvalid. Its confirmation is then
    // either an earlier event or visible as an output in the snapshot.
    const snapshot = await node.snapshot()
    if (snapshot.txIds.has(txId)) return confirm(txId)

    const inputs = inputsOf(order.unsigned_cbor)
    const spentElsewhere = inputs.some((ref) => spentBy.has(ref) && spentBy.get(ref) !== txId)
    const refusedByLedger = !mayBeApplied(reason) && inputs.every((ref) => snapshot.refs.has(ref))
    // The status guard in reject keeps an order that was confirmed in the meantime.
    if ((spentElsewhere || refusedByLedger) && sql.reject.run(order.id).changes === 1) {
      console.warn(`Order ${order.id} rejected (tx ${txId}).`)
      settled(txId)
    }
  }

  function record(transactions: ConfirmedTx[]): void {
    for (const { txId, cborHex } of transactions) {
      // Transactions that are not ours simply match no order.
      confirm(txId)
      // Other software shares the head: one unreadable transaction must not hide the ones after it,
      // and one that could break the parser never reaches it.
      try {
        if (!isSafeCbor(cborHex, MAX_TX_BYTES)) throw new Error('unsafe CBOR')
        for (const ref of inputsOf(cborHex)) spentBy.set(ref, txId)
      } catch {
        console.warn(`Cannot read the inputs of transaction ${txId}.`)
      }
    }
  }

  let reconciling: Promise<void> = Promise.resolve()

  /**
   * Looks up the outcome of orders whose events may have been missed. Confirmations the node still
   * has in its history arrive as events on their own; this covers the snapshot and resends.
   * `all` also checks orders the server never sent, because someone else may have sent them.
   */
  async function check(all: boolean): Promise<void> {
    if (!node.ready) return
    const orders = all ? sql.unconfirmed.all() : sql.stuck.all(Date.now() - RECONCILE_AFTER_MS)
    if (orders.length === 0) return

    const snapshot = await node.snapshot()
    for (const order of orders) {
      if (snapshot.txIds.has(order.tx_id)) confirm(order.tx_id)
      // The node answers with SnapshotConfirmed or TxInvalid, both handled as events.
      else if (order.status === 'submitted') send(order)
    }
  }

  const logFailure = (error: unknown) => console.warn(`Reconciliation failed: ${(error as Error).message}`)
  const reconcile = (all: boolean) => (reconciling = reconciling.then(() => check(all)).catch(logFailure))

  function handle(event: NodeEvent): void {
    try {
      if (event.type === 'open') void reconcile(true)
      else if (event.type === 'confirmed') record(event.transactions)
      else settleInvalid(event.txId, event.reason).catch(logFailure)
    } catch (error) {
      logFailure(error)
    }
  }

  let timer: NodeJS.Timeout | undefined

  return {
    create,
    submit,
    get,
    openOrder,
    start(): void {
      node.onEvent = handle
      timer = setInterval(() => void reconcile(false), RECONCILE_INTERVAL_MS)
    },
    async stop(): Promise<void> {
      clearInterval(timer)
      await reconciling
    },
  }
}

export type Orders = ReturnType<typeof createOrders>
