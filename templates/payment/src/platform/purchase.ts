// Buying a pack: create the order, sign it, submit it and follow it until the
// head decides. Nothing is ever credited here: the server does that.
import { ApiError, type Api } from './api.ts';
import type { NewOrder, Order } from './types.ts';
import { errorCode, type Wallet } from './wallet.ts';

/** What the player saw when they pressed the button. They never sign for anything else. */
export type Offer = Pick<Order, 'productId' | 'kind' | 'amount' | 'priceLovelace'>;

export type Purchase =
  | { step: 'creating'; offer: Offer }
  /** The server returned an open order that is not what was on screen. */
  | { step: 'review'; order: NewOrder }
  | { step: 'signing' | 'submitting' | 'confirming' | 'confirmed' | 'waiting' | 'expired' | 'rejected'; order: Order }
  | { step: 'signatureRejected' | 'signatureTimedOut' | 'signatureFailed'; order: Order }
  | { step: 'failed'; offer: Offer; code: string; message: string };

/** Steps during which the flow is still running on its own. */
export const isBusy = (purchase: Purchase | null): boolean =>
  purchase !== null && ['creating', 'signing', 'submitting', 'confirming'].includes(purchase.step);

export interface PurchaseContext {
  api: Api;
  wallet: Pick<Wallet, 'signTx'>;
  report(purchase: Purchase): void;
}

const POLL_MS = 1000;
const POLL_LIMIT = 45;

const sameOffer = (a: Offer, b: Offer) =>
  a.productId === b.productId && a.kind === b.kind && a.amount === b.amount && a.priceLovelace === b.priceLovelace;

function failed(context: PurchaseContext, offer: Offer, error: unknown): void {
  const code = error instanceof ApiError ? error.code : 'UNKNOWN';
  const message = error instanceof ApiError ? error.message : '';
  context.report({ step: 'failed', offer, code, message });
}

export async function buy(context: PurchaseContext, offer: Offer): Promise<void> {
  context.report({ step: 'creating', offer });
  let order: NewOrder;
  try {
    order = await context.api.createOrder(offer.productId);
  } catch (error) {
    return failed(context, offer, error);
  }
  if (order.status !== 'created') return follow(context, order);
  if (!sameOffer(order, offer)) return context.report({ step: 'review', order });
  return pay(context, order);
}

/** Signs and submits an order whose product and price the player has seen. */
export async function pay(context: PurchaseContext, order: NewOrder): Promise<void> {
  context.report({ step: 'signing', order });
  let signed: string;
  try {
    signed = await context.wallet.signTx(order.txCbor);
  } catch (error) {
    const code = errorCode(error);
    const step =
      code === 'ERR_USER_REJECTED'
        ? 'signatureRejected'
        : code === 'ERR_TIMEOUT'
          ? 'signatureTimedOut'
          : 'signatureFailed';
    return context.report({ step, order });
  }

  context.report({ step: 'submitting', order });
  try {
    return await follow(context, await context.api.submitOrder(order.orderId, signed));
  } catch (error) {
    // The answer may be lost after the server took the transaction: ask before reporting a failure.
    const current = await context.api.order(order.orderId).catch(() => null);
    if (current && current.status !== 'created') return follow(context, current);
    return failed(context, order, error);
  }
}

async function follow(context: PurchaseContext, order: Order): Promise<void> {
  let current = order;
  for (let attempt = 0; current.status === 'submitted' && attempt < POLL_LIMIT; attempt++) {
    context.report({ step: 'confirming', order: current });
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    current = await context.api.order(current.orderId).catch(() => current);
  }
  const step = current.status === 'created' || current.status === 'submitted' ? 'waiting' : current.status;
  context.report({ step, order: current });
}
