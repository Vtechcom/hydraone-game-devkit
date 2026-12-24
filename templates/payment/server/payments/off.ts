// What stands where the head and the orders would be when PAYMENTS=off: nothing is connected to,
// and nothing is sold.
import { ApiError } from '../errors.ts'
import type { HydraNode } from './node.ts'
import type { Orders } from './orders.ts'

type Lifecycle<Stopped> = { start(): void; stop(): Stopped }

const refuse = (): never => {
  throw new ApiError(503, 'PAYMENTS_OFF', 'Sales are not open yet.')
}

type NodeUse = 'connected' | 'ready' | 'headStatus' | 'headOffline' | 'headId' | 'coinsOf' | 'connecting' | 'running' | 'synced'
type OrderUse = 'create' | 'submit' | 'get' | 'openOrder' | 'reconcileNow' | 'nextCheckAt'

export const NO_PAYMENTS: {
  node: Pick<HydraNode, NodeUse> & Lifecycle<void>
  orders: Pick<Orders, OrderUse> & Lifecycle<Promise<void>>
} = {
  node: {
    connected: false,
    connecting: false,
    running: false,
    ready: false,
    headStatus: null,
    headOffline: false,
    headId: null,
    coinsOf: () => Promise.resolve([]),
    synced: () => Promise.resolve(),
    start() {},
    stop() {},
  },
  // An order left from a time with payments is kept as it is, and looked into when they are on again:
  // with nothing to look at here, an alarm left over from that time runs once and no other follows.
  orders: {
    create: refuse,
    submit: refuse,
    get: refuse,
    openOrder: () => undefined,
    reconcileNow: () => Promise.resolve(false),
    nextCheckAt: () => null,
    start() {},
    async stop() {},
  },
}
