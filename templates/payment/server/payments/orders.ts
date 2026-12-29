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
import type { ConfirmedTx, HydraNode, NodeEvent, Snapshot } from './node.ts'
import { addPlayerWitness, buildPayment, inputsOf, txIdOf } from './tx.ts'

export const ORDER_TTL_MS = 5 * 60_000
/**
 * A submitted order whose inputs are gone, and whose outcome is still unknown after this long,
 * stops blocking the player. It is still credited if it turns out to be confirmed.
 */
const RELEASE_AFTER_MS = 10 * 60_000
/** How long a submit request waits for the head before answering "submitted". */
const SETTLE_WAIT_MS = 5_000
/** Submitted orders older than this are checked again on every periodic run. */
const RECONCILE_AFTER_MS = 5_000
const RECONCILE_INTERVAL_MS = 10_000
/**
 * Waits between two sends of the same order. Every refused send adds a record to the node's
 * history, so an order that cannot be decided must not be sent at a constant rate.
 */
const RETRY_DELAYS_MS = [10_000, 60_000, 600_000, 3_600_000]
const retryDelay = (attempt: number) => RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)]!
/** How long after a submit an order is first looked at again. */
export const FIRST_CHECK_MS = retryDelay(0)
/** The wait of that schedule which an order submitted this long ago is in. */
function delayAtAge(age: number): number {
  let step = 0
  for (let passed = retryDelay(0); step < RETRY_DELAYS_MS.length - 1 && age >= passed; passed += retryDelay(step)) step++
  return retryDelay(step)
}
const DAY_MS = 24 * 60 * 60_000
/** A run that could not ask the node learnt nothing: for a young order, the next one comes soon. */
const UNREACHED_WAIT_MS = 10 * 60_000
/** What a signed transaction may add to the unsigned one: a few key witnesses. */
const WITNESS_BYTES = 1024
/** Above the largest transaction a head accepts. */
const MAX_TX_BYTES = 64 * 1024

export type OrderStatus = 'created' | 'submitted' | 'confirmed' | 'expired' | 'rejected'

/** How often an order was sent, and when it may be sent again. */
export interface Sent {
  count: number
  nextAt: number
}

/** Where a server that does not stay in memory differs: it is woken to look after its orders. */
export interface OnDemand {
  /** The sends of the submitted orders, kept where they survive a sleep. */
  sends: {
    get(orderId: string): Sent | undefined
    set(orderId: string, sent: Sent): unknown
    delete(orderId: string): unknown
  }
  /** Called before an order is marked submitted: from then on somebody has to come back for it. */
  beforeSubmit(): void
}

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
  head_id: string | null
  released: 0 | 1
  created_at: number
  expires_at: number
  submitted_at: number | null
  confirmed_at: number | null
}

/** True when the node says the transaction's inputs or outputs are already used: it may have been applied. */
const mayBeApplied = (reason: string) =>
  /All inputs are spent|BadInputsUTxO|output the head already holds/i.test(reason)

/**
 * How many orders may have been paid and cannot be decided: the released ones. Read from the database
 * alone, so that it is told with sales off as well.
 */
export function unresolvedOrders(db: Db): () => number {
  const released = db.prepare<[], { count: number }>(
    "SELECT count(*) AS count FROM orders WHERE status = 'submitted' AND released = 1",
  )
  return () => released.get()!.count
}

/** Where a game does not send every price to the studio: who is paid, and who hears of it. */
export interface Till {
  recipientOf(kind: ProductKind): string
  /** An order was confirmed and credited. Must not throw. */
  confirmed(kind: ProductKind): void
}

export function createOrders(
  db: Db,
  node: HydraNode,
  grants: Grants,
  /** The studio's address, or a till of the game's own. */
  payTo: string | Till,
  products: Product[],
  onDemand?: OnDemand,
) {
  const till: Till = typeof payTo === 'string' ? { recipientOf: () => payTo, confirmed: () => {} } : payTo
  const sql = {
    byId: db.prepare<[string, string], Order>('SELECT * FROM orders WHERE id = ? AND player = ?'),
    byTxId: db.prepare<[string], Order>('SELECT * FROM orders WHERE tx_id = ?'),
    bySignedCbor: db.prepare<[string], Order>("SELECT * FROM orders WHERE signed_cbor = ? AND status = 'submitted'"),
    open: db.prepare<[string], Order>(
      "SELECT * FROM orders WHERE player = ? AND status IN ('created', 'submitted') AND released = 0",
    ),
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
    submit: db.prepare<[string, number, string | null, string]>(
      `UPDATE orders SET status = 'submitted', signed_cbor = ?, submitted_at = ?, head_id = ?
       WHERE id = ? AND status = 'created'`,
    ),
    release: db.prepare<[string]>("UPDATE orders SET released = 1 WHERE id = ? AND status = 'submitted' AND released = 0"),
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
    sends.delete(order.id)
    console.log(`Order ${order.id} confirmed (tx ${txId}).`)
    till.confirmed(order.kind)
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

  /** How often each submitted order was sent, and when it may be sent again. */
  const sends: OnDemand['sends'] = onDemand?.sends ?? new Map<string, Sent>()
  const due = (order: Order) => Date.now() >= (sends.get(order.id)?.nextAt ?? 0)

  /** Sends a submitted order to the head, once the database has it on disk. */
  async function send(order: Order): Promise<void> {
    // Counted before any waiting, so that a check running meanwhile does not send it as well.
    const count = sends.get(order.id)?.count ?? 0
    sends.set(order.id, { count: count + 1, nextAt: Date.now() + retryDelay(count) })
    try {
      // Written before sending: after a crash the server knows what may have reached the head.
      // Where a commit is on disk at once there is no promise and nothing runs in between.
      const flushed = db.flush()
      if (flushed) {
        await flushed
        // Events were handled meanwhile. An order that is not sent here is left to reconciliation.
        const current = sql.byTxId.get(order.tx_id)
        if (!node.ready || current?.status !== 'submitted' || current.released || onAnotherHead(current)) return
      }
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

  /** The order was sent to a head that has since been replaced. */
  const onAnotherHead = (order: Order) =>
    order.head_id !== null && node.headId !== null && order.head_id !== node.headId

  const oldEnoughToRelease = (order: Order) => Date.now() - (order.submitted_at ?? 0) >= RELEASE_AFTER_MS

  function release(order: Order): void {
    if (sql.release.run(order.id).changes === 1) {
      console.warn(
        `Order ${order.id} may have been paid and cannot be decided: check transaction ${order.tx_id}. ` +
          'It stays submitted, no longer blocks its player and is counted in /healthz.',
      )
    }
  }

  function openOrder(player: string): Order | undefined {
    sql.expireStale.run(player, Date.now())
    const open = sql.open.get(player)
    if (open?.status !== 'submitted' || !onAnotherHead(open)) return open
    release(open)
    return undefined
  }

  /** Looks at a long submitted order again when the player wants to buy. True if it still blocks. */
  async function stillBlocks(order: Order): Promise<boolean> {
    if (!oldEnoughToRelease(order)) return true
    const outcome = outcomeOf(order, await fromNode(() => node.snapshot()))
    if (outcome === 'unspent') return true
    if (outcome === 'confirmed') confirm(order.tx_id)
    else if (outcome === 'conflict') reject(order)
    else release(order)
    return false
  }

  function create(player: string, productId: string): Promise<Order> {
    const product = products.find((candidate) => candidate.id === productId)
    if (!product) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'This product is not for sale.')

    return exclusive(player, async () => {
      if (!node.ready) throw nodeUnavailable()

      let open = openOrder(player)
      if (open?.status === 'submitted') {
        if (await stillBlocks(open)) return open
        open = undefined
      }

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
        studio: till.recipientOf(product.kind),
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

    await exclusive(player, async () => {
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

      // With no await between this and the write, so that whatever will wake a sleeping server
      // reaches the disk together with the order.
      onDemand?.beforeSubmit()
      // send() waits for this write to be on disk.
      if (sql.submit.run(signed, Date.now(), node.headId, id).changes === 1) {
        await send({ ...current, signed_cbor: signed })
      }
    })

    await waitUntilSettled(order.tx_id)
    return get(player, id)
  }

  /**
   * What the snapshot and the confirmed transactions say about an order's transaction.
   * `unknown`: its inputs are gone and nothing tells which transaction used them.
   */
  function outcomeOf(order: Order, snapshot: Snapshot): 'confirmed' | 'conflict' | 'unspent' | 'unknown' {
    if (snapshot.txIds.has(order.tx_id)) return 'confirmed'
    const inputs = inputsOf(order.unsigned_cbor)
    // The snapshot wins over what was seen earlier: an offline head that was reset while the server
    // ran holds the same UTxOs again.
    if (inputs.every((ref) => snapshot.refs.has(ref))) return 'unspent'
    const spenders = inputs.flatMap((ref) => spentBy.get(ref) ?? [])
    if (spenders.includes(order.tx_id)) return 'confirmed'
    return spenders.length > 0 ? 'conflict' : 'unknown'
  }

  function reject(order: Order): void {
    // The status guard keeps an order that was confirmed in the meantime.
    if (sql.reject.run(order.id).changes !== 1) return
    sends.delete(order.id)
    console.warn(`Order ${order.id} rejected (tx ${order.tx_id}).`)
    settled(order.tx_id)
  }

  /** Decides what a TxInvalid means for a submitted order. Unclear cases stay submitted. */
  async function settleInvalid(txId: string, reason: string): Promise<void> {
    const order = sql.byTxId.get(txId)
    if (order?.status !== 'submitted') return

    // Resending a confirmed transaction is also answered with TxInvalid.
    const outcome = outcomeOf(order, await node.snapshot())
    if (outcome === 'confirmed') return confirm(txId)
    if (outcome === 'conflict' || (outcome === 'unspent' && !mayBeApplied(reason))) reject(order)
  }

  /** Nothing to decide: the order stays submitted. The log says why it does not move. */
  function logRefusal(how: string, cborHex: string, reason: string): void {
    const order = sql.bySignedCbor.get(cborHex)
    if (order) console.warn(`Node refused order ${order.id} (tx ${order.tx_id}): ${how}: ${reason.slice(0, 200)}`)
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

  /** Transactions of orders whose outcome the history read so far cannot tell. */
  const undecided = new Set<string>()
  let historyRead = { count: 0, nextAt: 0 }

  /** Reads the history again, later and later, for as long as an order stays undecided. */
  function followUp(unknown: string[]): void {
    const isNew = unknown.some((txId) => !undecided.has(txId))
    undecided.clear()
    unknown.forEach((txId) => undecided.add(txId))
    if (unknown.length === 0) return

    if (isNew) historyRead = { count: 0, nextAt: Date.now() + retryDelay(0) }
    else if (Date.now() >= historyRead.nextAt) {
      historyRead = { count: historyRead.count + 1, nextAt: Date.now() + retryDelay(historyRead.count + 1) }
      node.rereadHistory()
    }
  }

  /**
   * Looks up the outcome of orders whose events may have been missed. Confirmations the node still
   * has in its history arrive as events on their own; this covers the snapshot and resends.
   * `all` also checks orders the server never sent, because someone else may have sent them.
   * An order is sent again only while its inputs are still there: otherwise the node can only
   * refuse it. Crediting only needs the connection; sending needs an open head.
   */
  async function check(all: boolean): Promise<void> {
    // Null until the history is replayed: before that, nothing is known to be missing.
    if (node.headStatus === null) return
    const orders = all ? sql.unconfirmed.all() : sql.stuck.all(Date.now() - RECONCILE_AFTER_MS)
    if (!all) {
      // Orders that were never sent are only followed while their outcome is unknown.
      const known = new Set(orders.map((order) => order.tx_id))
      for (const txId of undecided) {
        const order = known.has(txId) ? undefined : sql.byTxId.get(txId)
        if (order && order.status !== 'confirmed') orders.push(order)
      }
    }
    if (orders.length === 0) return followUp([])

    const snapshot = await node.snapshot()
    const unknown: string[] = []
    for (const order of orders) {
      const outcome = outcomeOf(order, snapshot)
      const elsewhere = order.status === 'submitted' && onAnotherHead(order)
      if (elsewhere) release(order)
      if (outcome === 'confirmed') confirm(order.tx_id)
      else if (outcome === 'unknown') {
        if (order.status === 'submitted' && oldEnoughToRelease(order)) release(order)
        // An order that was never sent is followed for a day after it expired: otherwise every old
        // one would have the history read again and again. Its confirmation is still seen in a
        // replay or a snapshot. The history of the head in use says nothing about an order sent to
        // an earlier one.
        const followed = order.status === 'submitted' || Date.now() - order.expires_at < DAY_MS
        if (followed && !elsewhere) unknown.push(order.tx_id)
      } else if (order.status !== 'submitted') continue
      else if (outcome === 'conflict') reject(order)
      // A released order is not sent again: the player may have paid with these UTxOs since.
      // The node answers a send with SnapshotConfirmed or TxInvalid, both handled as events.
      else if (node.ready && !order.released && !elsewhere && due(order)) await send(order)
    }
    followUp(unknown)
  }

  const logFailure = (error: unknown) => console.warn(`Reconciliation failed: ${(error as Error).message}`)
  const reconcile = (all: boolean) => (reconciling = reconciling.then(() => check(all)).catch(logFailure))

  function handle(event: NodeEvent): void {
    try {
      if (event.type === 'synced') void reconcile(true)
      else if (event.type === 'confirmed') record(event.transactions)
      else if (event.type === 'refused') logRefusal(event.how, event.cborHex, event.reason)
      else settleInvalid(event.txId, event.reason).catch(logFailure)
    } catch (error) {
      logFailure(error)
    }
  }

  let timer: NodeJS.Timeout | undefined

  /**
   * One check now, waiting a moment for the head to answer what was just sent. False when the node
   * could not be asked.
   */
  async function reconcileNow(): Promise<boolean> {
    let asked = false
    await (reconciling = reconciling
      .then(async () => {
        if (node.headStatus === null) return
        await check(false)
        asked = true
      })
      .catch(logFailure))
    const justSent = sql.stuck.all(Number.MAX_SAFE_INTEGER).filter((order) => {
      const sent = sends.get(order.id)
      return sent !== undefined && Date.now() - (sent.nextAt - retryDelay(sent.count - 1)) < SETTLE_WAIT_MS
    })
    await Promise.all(justSent.map((order) => waitUntilSettled(order.tx_id)))
    return asked
  }

  /**
   * When the submitted orders should be looked at next, or null when none is left undecided: as
   * soon as one may be sent again, and for one that is not being sent, after the wait of the resend
   * schedule that its age has reached. `reached` is false after a run that could not ask the node.
   */
  function nextCheckAt(reached = true): number | null {
    const now = Date.now()
    let next: number | null = null
    for (const order of sql.stuck.all(Number.MAX_SAFE_INTEGER)) {
      const sendAt = sends.get(order.id)?.nextAt ?? 0
      const age = now - order.submitted_at!
      let at = sendAt > now ? sendAt : now + delayAtAge(age)
      // Looking again costs the node nothing: only sends add to its history.
      if (!reached && age < DAY_MS) at = Math.min(at, now + UNREACHED_WAIT_MS)
      next = Math.min(next ?? at, at)
    }
    return next
  }

  return {
    create,
    submit,
    get,
    openOrder,
    reconcileNow,
    nextCheckAt,
    start(): void {
      node.onEvent = handle
      clearInterval(timer)
      timer = setInterval(() => void reconcile(false), RECONCILE_INTERVAL_MS)
    },
    async stop(): Promise<void> {
      clearInterval(timer)
      await reconciling
    },
  }
}

export type Orders = ReturnType<typeof createOrders>
