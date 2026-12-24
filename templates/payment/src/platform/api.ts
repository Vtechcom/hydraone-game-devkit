import { text } from '../text.ts';
import type { Catalog, FinishedRun, HeadCoins, Inventory, NewOrder, Order, Player } from './types.ts';

/**
 * A failed request. `code` is the server's, `DAILY_LIMIT` when the host's free allowance of the day
 * is used up, or `NETWORK` when there was no usable answer.
 */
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
  signIn(address: string, sign: (payloadHex: string) => Promise<{ signature: string; key: string }>): Promise<void>;
  signOut(): void;
  /** The session token, for the versus WebSocket. */
  token(): string | null;
  me(): Promise<Player>;
  coins(): Promise<HeadCoins>;
  createOrder(productId: string): Promise<NewOrder>;
  submitOrder(orderId: string, txCbor: string): Promise<Order>;
  order(orderId: string): Promise<Order>;
  startRun(): Promise<{ runId: string; turns: number; resumed: boolean }>;
  finishRun(runId: string, outcome: { score: number; coins: number }): Promise<FinishedRun>;
  buyItem(itemId: string): Promise<Inventory>;
  equip(itemId: string): Promise<Inventory>;
}

const TIMEOUT_MS = 20_000;

/**
 * Cloudflare refuses a Worker over its free requests of the day before the server runs, with its
 * error 1027: as JSON when JSON is asked for, or as a page or a line of text.
 */
function overDailyRequests(json: unknown, body: string): boolean {
  if ((json as { error_code?: unknown } | null)?.error_code === 1027) return true;
  return /\berror(?: code:)? 1027\b|cf-error-code[^>]*>\s*1027\b/i.test(body);
}

/** `onExpired` runs when the server no longer accepts the session token. */
export function createApi(onExpired: () => void): Api {
  // Kept in memory only: no cookies and no storage.
  let token: string | null = null;

  async function request<T>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const init: RequestInit = { method, headers, credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT_MS) };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    const sent = token;
    const noAnswer = () => new ApiError('NETWORK', 'No answer from the game server.');
    let response: Response;
    let answer: string;
    try {
      response = await fetch(path, init);
      answer = await response.text();
    } catch {
      throw noAnswer();
    }
    /** Undefined when the answer is not JSON. */
    let json: { error?: { code?: string; message?: string } } | null | undefined;
    try {
      json = JSON.parse(answer) as typeof json;
    } catch {
      json = undefined;
    }
    if (response.ok) {
      if (json === undefined) throw noAnswer();
      return json as T;
    }
    if (overDailyRequests(json, answer)) throw new ApiError('DAILY_LIMIT', text.errors.dailyLimit, response.status);
    if (json === undefined) throw noAnswer();
    const error = json?.error;
    // Only the current token: a late answer for an older session must not end the new one.
    if (response.status === 401 && sent !== null && sent === token) {
      token = null;
      onExpired();
    }
    const message = error?.code === 'DAILY_LIMIT' ? text.errors.dailyLimit : (error?.message ?? 'Request failed.');
    throw new ApiError(error?.code ?? 'NETWORK', message, response.status);
  }

  const id = encodeURIComponent;

  return {
    catalog: () => request('/api/catalog'),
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
    coins: () => request('/api/coins'),
    createOrder: (productId) => request('/api/orders', { productId }),
    submitOrder: (orderId, txCbor) => request(`/api/orders/${id(orderId)}/submit`, { txCbor }),
    order: (orderId) => request(`/api/orders/${id(orderId)}`),
    startRun: () => request('/api/runs', undefined, 'POST'),
    finishRun: (runId, outcome) => request(`/api/runs/${id(runId)}/finish`, outcome),
    buyItem: (itemId) => request(`/api/shop/${id(itemId)}/purchase`, undefined, 'POST'),
    equip: (itemId) => request(`/api/shop/${id(itemId)}/equip`, undefined, 'POST'),
  };
}
