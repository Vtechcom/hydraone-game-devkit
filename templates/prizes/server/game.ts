// The services of a game, built the same way on Node.js (index.ts) and on Cloudflare (worker.ts).
// This game pays its winners: turns are paid to the prize wallet, which sends the prizes and passes
// the studio its part (prize/payouts.ts).
import type { Context } from 'hono'

import { createApp } from './app.ts'
import { createSessions } from './auth/session.ts'
import type { GameOnDemand } from './cloudflare/head.ts'
import type { Config } from './config.ts'
import type { Db } from './db.ts'
import type { Catalog } from './economy/catalog.ts'
import { createGrants } from './economy/grants.ts'
import { createRuns, type Runs } from './economy/runs.ts'
import { createShop } from './economy/shop.ts'
import { HydraNode } from './payments/node.ts'
import { NO_PAYMENTS } from './payments/off.ts'
import { createOrders, unresolvedOrders } from './payments/orders.ts'
import { createPrizeTables, unresolvedPayouts } from './prize/books.ts'
import { createPayouts } from './prize/payouts.ts'
import type { PrizeWallet } from './prize/wallet.ts'

/** What paying prizes takes, beside what selling takes. */
export interface PrizeSetup {
  wallet: PrizeWallet
  /** economy.prizePerDriverLovelace, checked against the catalog (prize/rules.ts). */
  perDriver: bigint
  /** PRIZE_WALLET_ADDRESS, see prize/books.ts. */
  acceptWallet?: string | undefined
}

export interface GameOptions {
  config: Config
  db: Db
  /** What hydraone.json declares. */
  catalog: Catalog
  /** The version of the game, from package.json. */
  version: string
  /** False where the runtime has no versus play. */
  versus: boolean
  /** The address of the connection a request came on, where the runtime knows it. */
  remoteAddress: (c: Context) => string | undefined
  /** Set where the runtime connects to the head only while it is needed. */
  onDemand?: GameOnDemand
  /** Null with PAYMENTS=off, and only then: a game that sells pays prizes. */
  prizes: PrizeSetup | null
}

export function createGame(options: GameOptions) {
  const { config, db, catalog, version, versus, remoteAddress, onDemand, prizes } = options
  // Runs are free only while nothing is sold.
  const grants = createGrants(db, config.payments === 'off' ? catalog.demoTurnsPerDay : 0)
  // With nothing on sale there is no head at all: nothing to connect to, or to be woken for.
  const usesHead = config.payments !== 'off'
  createPrizeTables(db)
  const openOrders = unresolvedOrders(db)
  const openPayouts = unresolvedPayouts(db, usesHead)
  if (!usesHead && openPayouts() > 0) {
    console.warn(
      `${openPayouts()} payout(s) of the prize wallet are unpaid, and with PAYMENTS=off nothing is sent. ` +
        'Turn sales on again to pay them.',
    )
  }
  const payments = () => {
    if (config.payments === 'off') return { ...NO_PAYMENTS, payouts: undefined }
    if (!prizes) throw new Error('A game that sells needs the wallet of its prizes.')
    const node = new HydraNode(config.nodeUrl, config.nodeToken)
    const { studioAddress } = config
    const payouts = createPayouts({ db, node, ...prizes, studioAddress, onDemand })
    return { node, payouts, orders: createOrders(db, node, grants, payouts.till, catalog.products, onDemand) }
  }
  const { node, orders, payouts } = payments()
  const sessions = createSessions(db, config.sessionSecret, catalog.slug)
  const shop = createShop(db, grants, catalog.shop)
  const unwatched = createRuns(db, grants, catalog.maxCoinsPerRun)
  // A finished run has used its turn for good, which raises the studio's part.
  const runs: Runs = {
    ...unwatched,
    finish(...args) {
      const finished = unwatched.finish(...args)
      payouts?.look()
      return finished
    },
  }
  const app = createApp({
    config,
    version,
    catalog,
    node,
    grants,
    runs,
    shop,
    sessions,
    orders,
    versus,
    remoteAddress,
    unresolved: () => openOrders() + openPayouts(),
    // Told where prizes are paid: by the page, and by "hydraone test".
    catalogExtra: {
      prizes: payouts && prizes ? { perDriverLovelace: String(prizes.perDriver), wallet: prizes.wallet.address } : null,
    },
    // Where the connection is made on demand, the API says when it is not there yet, or not at all.
    ...(onDemand && usesHead ? { headConnecting: () => node.connecting, headSleeping: () => !node.running } : {}),
  })

  return {
    app,
    node,
    orders,
    usesHead,
    grants,
    shop,
    sessions,
    /** What versus play pays beside coins, and what a sleeping server comes back for. */
    stakes: payouts?.stakes,
    upkeep: payouts,
    /** Connects to the head and keeps checking the orders that are not decided. Not with PAYMENTS=off. */
    start(): void {
      orders.start()
      // After the orders: both listen to the node.
      payouts?.start()
      node.start()
    },
    async stop(): Promise<void> {
      await orders.stop()
      await payouts?.stop()
      node.stop()
    },
  }
}
