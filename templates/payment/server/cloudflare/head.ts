// The connection to the head on Cloudflare, where the game should sleep while nobody plays. A
// Durable Object cannot sleep with a connection open or a timer waiting, so the connection is made
// when a request needs the head and closed a while after the last request. Nothing is left behind
// then. While a submitted order is undecided, an alarm brings the object back to reconcile it.
import type { createGame } from '../game.ts'
import { FIRST_CHECK_MS, type OnDemand } from '../payments/orders.ts'

/** Work of a game beside its orders that a sleeping server has to come back for. */
export interface Upkeep {
  /** When to be back for it, or null when there is none. */
  nextCheckAt(): number | null
  /** Does what it can, with the head connected. */
  runNow(): Promise<void>
  stop(): Promise<void>
}

export interface GameOnDemand extends OnDemand {
  /** Makes sure the server is back no later than `at`. */
  wakeBy(at: number): void
}

/** How long a request that only reads waits for a new connection before it answers without one. */
const READ_WAIT_MS = 3_000
/** A purchase waits longer: the player pressed a button, and would rather wait than try again. */
const PURCHASE_WAIT_MS = 10_000
/** Nobody waits for an alarm, and replaying the history of an old head takes a while. */
const ALARM_WAIT_MS = 60_000
/** When to come back if an alarm run is cut short before it can say so itself. */
const ALARM_BACKUP_MS = 60_000

/** What a request needs of the head: to wait for it, to have it on its way (0), or nothing. */
function headWait(pathname: string, method: string): number | undefined {
  if (pathname === '/api/orders' || pathname.startsWith('/api/orders/')) {
    return method === 'POST' ? PURCHASE_WAIT_MS : READ_WAIT_MS
  }
  if (pathname === '/api/me') return READ_WAIT_MS
  // Asked right before a deposit or withdrawal is signed: the player waits for it.
  if (pathname === '/api/coins') return PURCHASE_WAIT_MS
  // The game was just opened: the connection is made while the player signs in.
  if (pathname === '/api/catalog' || pathname.startsWith('/api/auth/')) return 0
  return undefined
}

/** The sends of the orders, in the database of the object: they have to outlive its sleeps. */
function storedSends({ sql }: DurableObjectStorage): OnDemand['sends'] {
  sql.exec(`CREATE TABLE IF NOT EXISTS order_sends (
    order_id TEXT PRIMARY KEY, count INTEGER NOT NULL, next_at INTEGER NOT NULL
  ) WITHOUT ROWID`)
  return {
    get(orderId) {
      const row = sql.exec('SELECT count, next_at FROM order_sends WHERE order_id = ?', orderId).toArray()[0]
      return row && { count: row['count'] as number, nextAt: row['next_at'] as number }
    },
    set: (orderId, { count, nextAt }) =>
      sql.exec('INSERT OR REPLACE INTO order_sends VALUES (?, ?, ?)', orderId, count, nextAt),
    delete: (orderId) => sql.exec('DELETE FROM order_sends WHERE order_id = ?', orderId),
  }
}

/**
 * The game of a Durable Object, connected to its head only while that is needed. `idleMs` is how
 * long the connection is kept after the last request.
 */
export function gameOnDemand(
  ctx: DurableObjectState,
  idleMs: () => number,
  build: (onDemand: GameOnDemand) => ReturnType<typeof createGame> & { upkeep?: Upkeep | undefined },
) {
  const { storage } = ctx
  /** The alarm as it is in storage: only this code sets it, and reading it back needs an await. */
  let alarmAt: number | null = null
  /** False until it has been read. */
  let alarmRead = false
  let open = false
  /** Requests and alarm runs that need the head right now. */
  let busy = 0
  let lastRequestAt = 0
  let closing: ReturnType<typeof setTimeout> | undefined

  function wakeAt(at: number): void {
    alarmAt = at
    void storage.setAlarm(at)
  }

  // An alarm that is due sooner stays, or one order after another could put it off for ever.
  const wakeSooner = (at: number) => {
    if (alarmAt === null || at < alarmAt || alarmAt <= Date.now()) wakeAt(at)
  }

  const game = build({
    sends: storedSends(storage),
    // Synchronous, so that the alarm and the submitted order are written together or not at all.
    beforeSubmit: () => wakeSooner(Date.now() + FIRST_CHECK_MS),
    // Before the alarm is read, a later one could replace it: what follows the read looks again.
    wakeBy(at) {
      if (alarmRead) wakeSooner(at)
    },
  })

  /** When the orders or the upkeep want the next look, or null when neither has anything left. */
  function nextCheckAt(reached?: boolean): number | null {
    const order = game.orders.nextCheckAt(reached)
    const other = game.upkeep?.nextCheckAt() ?? null
    return order === null || other === null ? (order ?? other) : Math.min(order, other)
  }

  function close(): void {
    open = false
    // Not game.stop(), which waits for a reconciliation before it closes: a request that came in
    // meanwhile would find the connection open and then lose it. Both of these act at once.
    void game.orders.stop()
    void game.upkeep?.stop()
    game.node.stop()
    keepAlarm()
  }

  /**
   * The runtime drops an alarm that keeps failing, and nothing would then bring a sleeping object
   * back: one is set here, before the object may sleep, if an order needs it and none is ahead.
   */
  function keepAlarm(): void {
    if (alarmAt !== null && alarmAt > Date.now()) return
    try {
      const next = nextCheckAt()
      // One that is due and has not run is not put off.
      if (next !== null) wakeAt(alarmAt === null ? next : Date.now())
    } catch (error) {
      console.warn(`Cannot tell whether an alarm is needed: ${(error as Error).message}`)
    }
  }

  /** Sets the alarm for the next look, or none. When the database cannot say, the one set stays. */
  function plan(reached: boolean): void {
    try {
      // Read and set without an await between: an order submitted meanwhile is counted.
      const next = nextCheckAt(reached)
      if (next !== null) wakeAt(next)
      else {
        alarmAt = null
        void storage.deleteAlarm()
      }
    } catch (error) {
      console.warn(`Cannot plan the next alarm: ${(error as Error).message}`)
    }
  }

  /** Closes the connection when no request has come for a while. No timer is left after that. */
  function rest(): void {
    clearTimeout(closing)
    if (!open || busy > 0) return
    const left = lastRequestAt + idleMs() - Date.now()
    if (left > 0) closing = setTimeout(close, left)
    else close()
  }

  /** Runs what needs the head, with the connection open for as long as that takes. */
  async function withHead<Result>(work: () => Promise<Result>): Promise<Result> {
    busy++
    clearTimeout(closing)
    if (!open) {
      open = true
      game.start()
    }
    try {
      return await work()
    } finally {
      busy--
      rest()
    }
  }

  void ctx.blockConcurrencyWhile(async () => {
    alarmAt = await storage.getAlarm()
    alarmRead = true
    // For an order submitted before there were alarms, or whose alarm the runtime gave up on.
    if (alarmAt === null && nextCheckAt() !== null) wakeAt(Date.now() + FIRST_CHECK_MS)
  })

  return {
    /** The services of the game, for what runs beside the head: versus play. */
    services: game,

    /** `stillConnecting` answers a purchase that the head was not reached in time for. */
    async serve(request: Request, stillConnecting: () => Response): Promise<Response> {
      const { pathname } = new URL(request.url)
      // Looking at the health of the server neither wakes it nor keeps it awake: a monitor would
      // otherwise spend the day's allowance on a game nobody plays. With nothing on sale there is no
      // head, so no request connects to one or leaves a timer behind.
      if (pathname === '/healthz' || !game.usesHead) return game.app.fetch(request)
      const wait = headWait(pathname, request.method)
      lastRequestAt = Date.now()
      if (wait === undefined) {
        rest()
        return game.app.fetch(request)
      }
      return withHead(async () => {
        if (wait > 0) await game.node.synced(wait)
        if (wait === PURCHASE_WAIT_MS && game.node.connecting) return stillConnecting()
        const response = await game.app.fetch(request)
        lastRequestAt = Date.now()
        return response
      })
    },

    async alarm(): Promise<void> {
      // The alarm that fired is gone. With nothing undecided, no other one follows.
      alarmAt = null
      try {
        if (nextCheckAt() === null) return
      } catch (error) {
        // Not knowing is not knowing that there is nothing: the run goes on, with an alarm after it.
        console.warn(`Cannot read the orders for the alarm: ${(error as Error).message}`)
      }
      // Set before anything that can fail or be cut short, and replaced below.
      wakeAt(Date.now() + ALARM_BACKUP_MS)
      let reached = false
      try {
        await withHead(async () => {
          await game.node.synced(ALARM_WAIT_MS)
          reached = await game.orders.reconcileNow()
          await game.upkeep?.runNow()
          // Reconciliation may have asked for the history again: closing now would cut that off.
          await game.node.synced(ALARM_WAIT_MS)
        })
      } catch (error) {
        console.warn(`Alarm run failed: ${(error as Error).message}`)
      } finally {
        plan(reached)
      }
    },
  }
}
