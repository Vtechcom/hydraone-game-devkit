// What stands where the head and the orders would be when PAYMENTS=off: nothing is connected to,
// and nothing is sold.
import { ApiError } from '../errors.ts'
import type { HydraNode } from './node.ts'
import type { Orders } from './orders.ts'

type Lifecycle = { start(): void; stop(): Promise<void> }

const idle: Lifecycle = { start() {}, async stop() {} }

const refuse = (): never => {
  throw new ApiError(503, 'PAYMENTS_OFF', 'Sales are not open yet.')
}

export const NO_PAYMENTS: {
  node: Pick<HydraNode, 'connected' | 'ready' | 'headStatus' | 'headOffline' | 'coinsOf'> & Lifecycle
  orders: Pick<Orders, 'create' | 'submit' | 'get' | 'openOrder'> & Lifecycle
} = {
  node: { connected: false, ready: false, headStatus: null, headOffline: false, coinsOf: () => Promise.resolve([]), ...idle },
  // An order left from a time with payments is kept as it is, and looked into when they are on again.
  orders: { create: refuse, submit: refuse, get: refuse, openOrder: () => undefined, ...idle },
}
