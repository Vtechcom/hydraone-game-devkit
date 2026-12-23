// A stub of the game server API (spec section 7.4) for trying the frontend in a
// browser. It verifies no signatures, talks to no head and keeps one player in
// memory. It must never be mistaken for the real server.
import type { IncomingMessage, ServerResponse } from 'node:http';

import type { Connect } from 'vite';

interface Product {
  id: string;
  kind: 'turns' | 'coins';
  amount: number;
  priceLovelace: string;
}

interface Order {
  orderId: string;
  status: 'created' | 'submitted' | 'confirmed' | 'expired' | 'rejected';
  txId: string;
  productId: string;
  kind: Product['kind'];
  amount: number;
  priceLovelace: string;
  expiresAt: string;
}

const products: Product[] = [
  { id: 'turns-5', kind: 'turns', amount: 5, priceLovelace: '2000000' },
  { id: 'coins-100', kind: 'coins', amount: 100, priceLovelace: '1000000' },
];
const shop = [
  { id: 'speed-1', kind: 'upgrade', priceCoins: 60 },
  { id: 'grip-1', kind: 'upgrade', priceCoins: 60 },
  { id: 'shield-1', kind: 'upgrade', priceCoins: 80 },
  { id: 'skin-magenta', kind: 'skin', priceCoins: 100 },
];
const maxCoinsPerRun = 20;
const unsignedTx = '84a10200a0f5f6';

const fresh = () => ({
  balance: '10000000',
  turns: 0,
  coins: 0,
  items: [] as string[],
  equippedSkin: null as string | null,
  headOffline: true,
  nodeConnected: true,
  headStatus: 'Open',
  orderTtlMs: 5 * 60_000,
  confirmDelayMs: 1500,
  outcome: 'confirmed' as 'confirmed' | 'rejected',
  /** Makes the next requests answer 401, until the player signs in again. */
  sessionExpired: false,
  order: null as (Order & { decidedAt?: number }) | null,
});

/** `hostOrigins` is what the real server reads from HOST_ORIGINS. */
export function stubApi(hostOrigins: string[]): Connect.NextHandleFunction {
  let state = fresh();
  let counter = 0;
  /** Run id to whether it is finished. */
  const runs = new Map<string, boolean>();

  const settle = () => {
    const { order } = state;
    if (!order) return;
    if (order.status === 'created' && Date.now() >= Date.parse(order.expiresAt)) order.status = 'expired';
    if (order.status === 'submitted' && state.nodeConnected && Date.now() >= order.decidedAt!) {
      order.status = state.outcome;
      if (order.status !== 'confirmed') return;
      state.balance = String(BigInt(state.balance) - BigInt(order.priceLovelace));
      if (order.kind === 'turns') state.turns += order.amount;
      else state.coins += order.amount;
    }
  };
  const openRun = () => {
    const runId = [...runs].find(([, finished]) => !finished)?.[0];
    return runId ? { runId } : null;
  };
  const openOrder = () => (state.order && ['created', 'submitted'].includes(state.order.status) ? state.order : null);
  const view = (order: Order & { decidedAt?: number }): Order => {
    const copy = { ...order };
    delete copy.decidedAt;
    return copy;
  };
  const inventory = () => ({ coins: state.coins, items: state.items, equippedSkin: state.equippedSkin });

  function route(method: string, path: string, body: Record<string, unknown>): [number, unknown] {
    const error = (status: number, code: string, message: string): [number, unknown] => [
      status,
      { error: { code, message } },
    ];
    const parts = path.split('/').filter(Boolean);

    if (path === '/__stub') {
      if (method === 'POST') state = { ...(body['reset'] ? fresh() : state), ...body };
      settle();
      return [200, state];
    }
    settle();
    if (path === '/healthz') {
      return [
        200,
        {
          version: 'stub',
          payments: 'on',
          node: { connected: state.nodeConnected },
          head: { status: state.nodeConnected ? state.headStatus : null, offline: state.headOffline },
        },
      ];
    }
    if (path === '/api/catalog') {
      return [200, { products, shop, maxCoinsPerRun, hostOrigins, versus: true, payments: 'on' }];
    }
    if (path === '/api/auth/challenge') return [200, { nonce: 'stub-nonce', payload: '73747562' }];
    if (path === '/api/auth/verify') {
      state.sessionExpired = false;
      return [200, { token: 'stub-session' }];
    }
    if (!('authorization' in body) || state.sessionExpired) return error(401, 'UNAUTHORIZED', 'Sign in again.');

    if (path === '/api/me') {
      const open = openOrder();
      return [
        200,
        {
          address: 'stub',
          balanceLovelace: state.nodeConnected ? state.balance : null,
          turns: state.turns,
          freeTurns: null,
          ...inventory(),
          openOrder: open ? view(open) : null,
          openRun: openRun(),
          nodeConnected: state.nodeConnected,
          headStatus: state.nodeConnected ? state.headStatus : null,
          headOffline: state.headOffline,
        },
      ];
    }
    if (parts[1] === 'orders') {
      const [, , id, action] = parts;
      if (!id) {
        if (!state.nodeConnected) return error(503, 'NODE_UNAVAILABLE', 'The head is unreachable.');
        const open = openOrder();
        if (open) return [200, { ...view(open), txCbor: unsignedTx }];
        const product = products.find((p) => p.id === body['productId']);
        if (!product) return error(404, 'PRODUCT_NOT_FOUND', 'Unknown product.');
        if (BigInt(state.balance) < BigInt(product.priceLovelace)) {
          return error(409, 'INSUFFICIENT_BALANCE', 'Your balance in the head is too low for this purchase.');
        }
        counter++;
        state.order = {
          orderId: `order-${counter}`,
          status: 'created',
          txId: `tx-${counter}`,
          productId: product.id,
          kind: product.kind,
          amount: product.amount,
          priceLovelace: product.priceLovelace,
          expiresAt: new Date(Date.now() + state.orderTtlMs).toISOString(),
        };
        return [200, { ...view(state.order), txCbor: unsignedTx }];
      }
      const order = state.order?.orderId === id ? state.order : null;
      if (!order) return error(404, 'ORDER_NOT_FOUND', 'Order not found.');
      if (action === 'submit' && order.status === 'created') {
        order.status = 'submitted';
        order.decidedAt = Date.now() + state.confirmDelayMs;
      }
      return [200, view(order)];
    }
    if (parts[1] === 'runs') {
      const [, , id] = parts;
      if (!id) {
        const open = openRun();
        if (open) return [200, { ...open, resumed: true, turns: state.turns }];
        if (state.turns < 1) return error(409, 'NO_TURNS', 'You have no turns left.');
        state.turns--;
        const runId = `run-${++counter}`;
        runs.set(runId, false);
        return [200, { runId, resumed: false, turns: state.turns }];
      }
      if (!runs.has(id)) return error(404, 'RUN_NOT_FOUND', 'Run not found.');
      if (runs.get(id)) return error(409, 'RUN_ALREADY_FINISHED', 'This run is already finished.');
      runs.set(id, true);
      const coinsAwarded = Math.min(Number(body['coins']), maxCoinsPerRun);
      state.coins += coinsAwarded;
      return [200, { runId: id, score: body['score'], coinsAwarded, coins: state.coins }];
    }
    if (parts[1] === 'shop') {
      const [, , id, action] = parts;
      const item = shop.find((candidate) => candidate.id === id);
      if (action === 'purchase') {
        if (!item) return error(404, 'ITEM_NOT_FOUND', 'Unknown item.');
        if (state.items.includes(item.id)) return error(409, 'ALREADY_OWNED', 'You already own this item.');
        if (state.coins < item.priceCoins) return error(409, 'NOT_ENOUGH_COINS', 'Not enough coins.');
        state.coins -= item.priceCoins;
        state.items.push(item.id);
      } else {
        if (id !== 'default' && !state.items.includes(id!)) return error(409, 'NOT_OWNED', 'You do not own this.');
        state.equippedSkin = id === 'default' ? null : id!;
      }
      return [200, inventory()];
    }
    return error(404, 'NOT_FOUND', 'Unknown API route.');
  }

  return (req: IncomingMessage, res: ServerResponse, next) => {
    res.setHeader('Content-Security-Policy', `frame-ancestors ${hostOrigins.join(' ')}`);
    const path = (req.url ?? '/').split('?')[0]!;
    if (!path.startsWith('/api/') && path !== '/healthz' && path !== '/__stub') return next();
    let raw = '';
    req.on('data', (chunk: Buffer) => (raw += chunk.toString()));
    req.on('end', () => {
      const body = (raw ? JSON.parse(raw) : {}) as Record<string, unknown>;
      // Only whether a Bearer token was sent matters here.
      if (req.headers.authorization === 'Bearer stub-session') body['authorization'] = true;
      const [status, json] = route(req.method ?? 'GET', path, body);
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(json));
    });
  };
}
