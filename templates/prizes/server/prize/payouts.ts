// Everything the prize wallet sends, the prizes of races and the studio's part, in one queue:
//
//   pending ──signed and saved, then sent──> submitted ──SnapshotConfirmed──> paid
//
// A signed transaction is never replaced, so nothing is paid twice: the same bytes are sent again for
// as long as their inputs are there. One transaction at a time, and prizes go first.
//
// The studio's part comes from the database alone, never from the balance of the wallet, which holds
// money before the turns it paid for are credited:
//
//     the price of every turn pack sold and confirmed
//   - every prize recorded
//   - every payment to the studio recorded
//   - the prize per driver x (turns nobody has used + drivers of running races)
//   - 1 ADA, which stays in the wallet so that it never falls below what the head can hold
import { randomUUID } from 'node:crypto'

import { MIN_DRIVERS } from '../../src/match/prize.ts'
import { formatAda } from '../../src/platform/amounts.ts'
import type { Db } from '../db.ts'
import { ApiError } from '../errors.ts'
import type { Stakes } from '../match/store.ts'
import { MIN_REMAINING_LOVELACE, selectCoins, type Coin } from '../payments/coins.ts'
import type { HydraNode, NodeEvent } from '../payments/node.ts'
import type { Sent, Till } from '../payments/orders.ts'
import { buildPayment, inputsOf } from '../payments/tx.ts'
import type { GameOnDemand, Upkeep } from '../cloudflare/head.ts'
import { prizeFor } from './amount.ts'
import type { PrizeWallet } from './wallet.ts'

/** Kept in the prize wallet, once. */
const KEPT_LOVELACE = MIN_REMAINING_LOVELACE
/** The studio is paid from this much on: a smaller output is refused. */
const MIN_SHARE_LOVELACE = MIN_REMAINING_LOVELACE
const RUN_INTERVAL_MS = 2_000
/** Waits between two sends of the same transaction, and between alarm runs that get nothing done. */
const RETRY_DELAYS_MS = [10_000, 60_000, 600_000, 3_600_000]
/**
 * How long a sleeping server leaves the studio's part before it wakes for it. It is paid whenever the
 * head is open anyway; this only keeps it from being forgotten in a game nobody opens any more.
 */
export const STUDIO_WAIT_MS = 24 * 60 * 60_000
/** How long an alarm run waits for the head to confirm what was sent. */
const CONFIRM_WAIT_MS = 5_000
/** The names under which the sends and the next alarm run are kept, beside those of the orders. */
const sendKey = (txId: string) => `payout:${txId}`
const QUEUE = 'payout-queue'

const retryDelay = (attempt: number) => RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)]!

const TABLES = [
  // The id of a prize is that of its race, so a race cannot owe a second one.
  `CREATE TABLE IF NOT EXISTS payouts (
    id          TEXT PRIMARY KEY,
    kind        TEXT NOT NULL CHECK (kind IN ('prize', 'studio')),
    recipient   TEXT NOT NULL,
    lovelace    TEXT NOT NULL,
    status      TEXT NOT NULL CHECK (status IN ('pending', 'submitted', 'paid')),
    tx_id       TEXT UNIQUE,
    signed_cbor TEXT,
    head_id     TEXT,
    created_at  INTEGER NOT NULL,
    paid_at     INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS payouts_unpaid ON payouts (kind, created_at) WHERE status <> 'paid'`,
]

interface Row {
  id: string
  kind: 'prize' | 'studio'
  recipient: string
  lovelace: string
  status: 'pending' | 'submitted' | 'paid'
  tx_id: string | null
  signed_cbor: string | null
  head_id: string | null
}

export interface PayoutOptions {
  db: Db
  node: HydraNode
  wallet: PrizeWallet
  studioAddress: string
  /** economy.prizePerDriverLovelace. */
  perDriver: bigint
  /** Set where the server sleeps: the sends are kept, and it is woken for what it owes. */
  onDemand?: Pick<GameOnDemand, 'sends' | 'wakeBy'> | undefined
}

export function createPayouts({ db, node, wallet, studioAddress, perDriver, onDemand }: PayoutOptions) {
  for (const statement of TABLES) db.prepare(statement).run()

  const sql = {
    insert: db.prepare<[string, Row['kind'], string, string, number]>(
      "INSERT INTO payouts (id, kind, recipient, lovelace, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)",
    ),
    byId: db.prepare<[string], Row>('SELECT * FROM payouts WHERE id = ?'),
    byTxId: db.prepare<[string], Row>('SELECT * FROM payouts WHERE tx_id = ?'),
    // "prize" sorts before "studio".
    owed: db.prepare<[], Pick<Row, 'kind'>>("SELECT kind FROM payouts WHERE status <> 'paid' ORDER BY kind LIMIT 1"),
    unpaid: db.prepare<[], Row>("SELECT * FROM payouts WHERE status <> 'paid' ORDER BY kind, created_at, rowid"),
    submit: db.prepare<[string, string, string | null, string]>(
      `UPDATE payouts SET status = 'submitted', signed_cbor = ?, tx_id = ?, head_id = ?
       WHERE id = ? AND status = 'pending'`,
    ),
    pay: db.prepare<[number, string], Pick<Row, 'id' | 'kind' | 'recipient' | 'lovelace'>>(
      `UPDATE payouts SET status = 'paid', paid_at = ?
       WHERE tx_id = ? AND status = 'submitted' RETURNING id, kind, recipient, lovelace`,
    ),
    sentToStudio: db.prepare<[], { total: string }>(
      `SELECT CAST(COALESCE(SUM(CAST(lovelace AS INTEGER)), 0) AS TEXT) AS total
       FROM payouts WHERE kind = 'studio' AND status = 'paid'`,
    ),
    // One statement, so that both figures are of the same moment.
    books: db.prepare<[], { unspent: string; turns: number }>(
      `SELECT CAST(
         (SELECT COALESCE(SUM(CAST(price_lovelace AS INTEGER)), 0) FROM orders
          WHERE kind = 'turns' AND status = 'confirmed')
         - (SELECT COALESCE(SUM(CAST(lovelace AS INTEGER)), 0) FROM payouts)
       AS TEXT) AS unspent,
       (SELECT COALESCE(SUM(turns), 0) FROM players)
       + (SELECT COUNT(*) FROM match_players
          WHERE match_id IN (SELECT id FROM matches WHERE status = 'running')) AS turns`,
    ),
  }

  const sends: GameOnDemand['sends'] = onDemand?.sends ?? new Map<string, Sent>()
  let onPaid: (player: string, matchId: string) => void = () => {}
  /** The alarm run that waits for a confirmation. */
  let onConfirmed: ((txId: string) => void) | undefined
  let running: Promise<string | null> | null = null
  let timer: NodeJS.Timeout | undefined
  let listening: ((event: NodeEvent) => void) | undefined
  /** A prize was recorded since the last race closed. */
  let newPrize = false
  /** Transactions a person was already told about. */
  const stuck = new Set<string>()

  /** Records the studio's part when it is due, in one transaction with what it is worked out from. */
  const recordShare = db.transaction(() => {
    // Whatever waits is paid first, and the next look comes once it is.
    if (sql.owed.get()) return false
    const { unspent, turns } = sql.books.get()!
    const share = BigInt(unspent) - perDriver * BigInt(turns) - KEPT_LOVELACE
    if (share < MIN_SHARE_LOVELACE) return false
    sql.insert.run(`studio:${randomUUID()}`, 'studio', studioAddress, String(share), Date.now())
    return true
  })

  /** Call after whatever can change the studio's part. Never throws: it must not fail its caller. */
  function look(): void {
    try {
      if (recordShare()) onDemand?.wakeBy(Date.now() + STUDIO_WAIT_MS)
    } catch (error) {
      console.warn(`Cannot work out the studio's part: ${(error as Error).message}`)
    }
  }

  function paid(txId: string): void {
    const row = sql.pay.get(Date.now(), txId)
    if (!row) return
    sends.delete(sendKey(txId))
    const amount = `${formatAda(row.lovelace)} test ADA`
    if (row.kind === 'prize') {
      console.log(`Prize of race ${row.id.slice('prize:'.length)} paid: ${amount} (tx ${txId}).`)
      onPaid(row.recipient, row.id.slice('prize:'.length))
    } else {
      const total = formatAda(sql.sentToStudio.get()!.total)
      console.log(`Sent ${amount} to the studio (tx ${txId}), ${total} test ADA so far.`)
    }
    onConfirmed?.(txId)
    look()
  }

  /** Sends a submitted transaction to the head, once the database has it on disk. */
  async function send(txId: string, signedCbor: string): Promise<void> {
    // Counted before any waiting, as with the orders.
    const count = sends.get(sendKey(txId))?.count ?? 0
    sends.set(sendKey(txId), { count: count + 1, nextAt: Date.now() + retryDelay(count) })
    // A server that forgot a transaction the head has heard of would sign a second one.
    const flushed = db.flush()
    if (flushed) await flushed
    // What is not sent here stays submitted, and a later pass sends it.
    if (!node.ready || sql.byTxId.get(txId)?.status !== 'submitted') return
    try {
      node.send(signedCbor)
    } catch {
      console.warn(`Could not send transaction ${txId} to the head.`)
    }
  }

  /** One pass over what is owed. The transaction it now waits for, or null. */
  async function pay(): Promise<string | null> {
    if (!node.ready) return null
    const submitted = sql.unpaid.all().filter((row) => row.status === 'submitted')
    if (submitted.length > 0) {
      const snapshot = await node.snapshot()
      let waiting: string | null = null
      for (const row of submitted) {
        const txId = row.tx_id!
        if (snapshot.txIds.has(txId)) paid(txId)
        else if (row.head_id === node.headId && inputsOf(row.signed_cbor!).every((ref) => snapshot.refs.has(ref))) {
          waiting = txId
          if (Date.now() >= (sends.get(sendKey(txId))?.nextAt ?? 0)) await send(txId, row.signed_cbor!)
        } else if (!stuck.has(txId)) {
          // Sent to an earlier head, or its inputs went elsewhere. It is never signed again.
          stuck.add(txId)
          console.warn(`Payout ${row.id} cannot be decided: check transaction ${txId}. It stays submitted.`)
        }
      }
      // One at a time: the next one would spend the same UTxOs.
      if (waiting) return waiting
    }
    if (!sql.owed.get()) return null

    const coins = await node.coinsOf(wallet.address)
    const protocol = await node.protocol()
    // Read after the waiting, so that a prize recorded meanwhile goes ahead of the studio.
    let prizeWaits = false
    for (const row of sql.unpaid.all().filter((row) => row.status === 'pending')) {
      // A prize the wallet cannot cover yet holds the studio's part back.
      if (row.kind === 'studio' && prizeWaits) break
      let selected: Coin[]
      try {
        selected = selectCoins(coins, BigInt(row.lovelace))
      } catch (error) {
        // Not enough in the wallet yet, or too little would be left: a later, smaller one may fit.
        if (!(error instanceof ApiError)) throw error
        prizeWaits ||= row.kind === 'prize'
        continue
      }
      const { cbor, txId } = await buildPayment({
        // Its own for every payout, so that no two transactions get the same id.
        orderId: row.id,
        player: wallet.address,
        studio: row.recipient,
        price: BigInt(row.lovelace),
        coins: selected,
        protocol,
      })
      const signed = wallet.sign(cbor)
      // Saved before sending: after a crash the server knows what may have reached the head.
      if (sql.submit.run(signed, txId, node.headId, row.id).changes !== 1) return null
      await send(txId, signed)
      return txId
    }
    return null
  }

  function run(): Promise<string | null> {
    running ??= pay()
      .catch((error: unknown) => {
        console.warn(`Paying from the prize wallet failed: ${(error as Error).message}`)
        return null
      })
      .finally(() => (running = null))
    return running
  }

  /** True once the transaction is confirmed, false when the head has not said so in time. */
  function confirmation(txId: string): Promise<boolean> {
    if (sql.byTxId.get(txId)?.status !== 'submitted') return Promise.resolve(true)
    return new Promise((resolve) => {
      const done = (confirmed: boolean) => {
        clearTimeout(timeout)
        onConfirmed = undefined
        resolve(confirmed)
      }
      const timeout = setTimeout(done, CONFIRM_WAIT_MS, false)
      onConfirmed = (id) => {
        if (id === txId) done(true)
      }
    })
  }

  function heard(event: NodeEvent): void {
    try {
      if (event.type === 'confirmed') for (const { txId } of event.transactions) paid(txId)
      else if (event.type === 'invalid' && sql.byTxId.get(event.txId)?.status === 'submitted') {
        console.warn(`Node refused payout transaction ${event.txId}: ${event.reason.slice(0, 200)}`)
      }
    } catch (error) {
      console.warn(`Cannot mark a payout as paid: ${(error as Error).message}`)
    }
  }

  /** What versus play asks of the prizes. */
  const stakes: Stakes = {
    minDrivers: MIN_DRIVERS,
    record(matchId, drivers, standings) {
      const prize = prizeFor(drivers, standings, perDriver)
      if (!prize) return
      sql.insert.run(`prize:${matchId}`, 'prize', prize.player, String(prize.lovelace), Date.now())
      newPrize = true
    },
    prizeOf(matchId, player) {
      const row = sql.byId.get(`prize:${matchId}`)
      return row?.recipient === player ? { lovelace: row.lovelace, paid: row.status === 'paid' } : undefined
    },
    closed() {
      if (newPrize) {
        newPrize = false
        // The waits start again, so that a new prize does not wait as long as those before it.
        sends.delete(QUEUE)
        // With no await since the race was closed: the alarm is written together with its prize.
        onDemand?.wakeBy(Date.now())
      }
      look()
    },
    onPaid(listener) {
      onPaid = listener
    },
  }

  /** Turns are paid to the prize wallet, everything else to the studio. */
  const till: Till = {
    recipientOf: (kind) => (kind === 'turns' ? wallet.address : studioAddress),
    confirmed(kind) {
      if (kind === 'turns') look()
    },
  }

  /** For a server that sleeps: see cloudflare/head.ts. */
  const upkeep: Upkeep = {
    nextCheckAt() {
      const owed = sql.owed.get()
      if (!owed) return null
      if (owed.kind === 'studio') return Date.now() + STUDIO_WAIT_MS
      const planned = sends.get(QUEUE)
      return planned && planned.nextAt > Date.now() ? planned.nextAt : Date.now() + retryDelay(planned?.count ?? 0)
    },
    /** Pays one after another, each once the head has confirmed the one before. */
    async runNow() {
      let progressed = false
      for (;;) {
        const txId = await run()
        if (txId === null || !(await confirmation(txId))) break
        progressed = true
      }
      if (!sql.owed.get()) return void sends.delete(QUEUE)
      // Read only now: a race that ended meanwhile has started the waits again.
      const count = progressed ? 0 : (sends.get(QUEUE)?.count ?? 0)
      sends.set(QUEUE, { count: count + 1, nextAt: Date.now() + retryDelay(count) })
    },
    async stop() {
      clearInterval(timer)
      await running
    },
  }

  return {
    ...upkeep,
    stakes,
    till,
    look,
    /** Call after the orders have started: both listen to the node. */
    start(): void {
      // Once on top of whoever listens now: the orders take the node over each time they start.
      if (node.onEvent !== listening) {
        const previous = node.onEvent
        listening = (event) => {
          previous(event)
          heard(event)
        }
        node.onEvent = listening
      }
      clearInterval(timer)
      timer = setInterval(() => void run(), RUN_INTERVAL_MS)
    },
  }
}

export type Payouts = ReturnType<typeof createPayouts>
