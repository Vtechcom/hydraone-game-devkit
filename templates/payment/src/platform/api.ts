import type { Catalog, FinishedRun, Health, Inventory, NewOrder, Order, Player } from './types.ts';

/** A failed request. `code` is the server's, or `NETWORK` when there was no usable answer. */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 0) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export interface Challenge {
  nonce: string;
  payload: string;
}

export interface Api {
  catalog(): Promise<Catalog>;
  health(): Promise<Health>;
  signIn(address: string, sign: (payloadHex: string) => Promise<{ signature: string; key: string }>): Promise<void>;
  signOut(): void;
  /** The session token, for the versus WebSocket. */
  token(): string | null;
  me(): Promise<Player>;
  createOrder(productId: string): Promise<NewOrder>;
  submitOrder(orderId: string, txCbor: string): Promise<Order>;
  order(orderId: string): Promise<Order>;
  startRun(): Promise<{ runId: string; turns: number; resumed: boolean }>;
  finishRun(runId: string, outcome: { score: number; coins: number }): Promise<FinishedRun>;
  buyItem(itemId: string): Promise<Inventory>;
  equip(itemId: string): Promise<Inventory>;
}

const TIMEOUT_MS = 20_000;

/** `onExpired` runs when the server no longer accepts the session token. */
export function createApi(onExpired: () => void): Api {
  // Kept in memory only: no cookies and no storage.
  let token: string | null = null;

  async function request<T>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const init: RequestInit = { method, headers, credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT_MS) };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    const sent = token;
    let response: Response;
    let json: unknown;
    try {
      response = await fetch(path, init);
      json = await response.json();
    } catch {
      throw new ApiError('NETWORK', 'No answer from the game server.');
    }
    if (response.ok) return json as T;
    const error = (json as { error?: { code?: string; message?: string } } | null)?.error;
    // Only the current token: a late answer for an older session must not end the new one.
    if (response.status === 401 && sent !== null && sent === token) {
      token = null;
      onExpired();
    }
    throw new ApiError(error?.code ?? 'NETWORK', error?.message ?? 'Request failed.', response.status);
  }

  const id = encodeURIComponent;

  return {
    catalog: () => request('/api/catalog'),
    health: () => request('/healthz'),
    async signIn(address, sign) {
      token = null;
      const challenge = await request<Challenge>('/api/auth/challenge', { address });
      const signed = await sign(challenge.payload);
      const session = await request<{ token: string }>('/api/auth/verify', {
        address,
        nonce: challenge.nonce,
        signature: signed.signature,
        key: signed.key,
      });
      token = session.token;
    },
    signOut: () => {
      token = null;
    },
    token: () => token,
    me: () => request('/api/me'),
    createOrder: (productId) => request('/api/orders', { productId }),
    submitOrder: (orderId, txCbor) => request(`/api/orders/${id(orderId)}/submit`, { txCbor }),
    order: (orderId) => request(`/api/orders/${id(orderId)}`),
    startRun: () => request('/api/runs', undefined, 'POST'),
    finishRun: (runId, outcome) => request(`/api/runs/${id(runId)}/finish`, outcome),
    buyItem: (itemId) => request(`/api/shop/${id(itemId)}/purchase`, undefined, 'POST'),
    equip: (itemId) => request(`/api/shop/${id(itemId)}/equip`, undefined, 'POST'),
  };
}
