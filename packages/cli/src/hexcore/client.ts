/** A refusal from the Hexcore API: `{ ok: false, error: { code, message } }`. */
export class HexcoreError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'HexcoreError';
  }
}

export interface Head {
  id: number;
  name: string;
  description: string | null;
  status: 'CREATED' | 'CONFIGURED' | 'STARTING' | 'RUNNING' | 'STOPPED' | 'FAILED';
  lastError: string | null;
}

export type Utxo = Record<string, { address: string; value: { lovelace: number } }>;

export function apiUrl(port: number): string {
  return `http://127.0.0.1:${port}`;
}

export function nodeUrl(port: number, headId: number): string {
  return `ws://127.0.0.1:${port}/api/heads/${headId}/nodes/0/socket`;
}

export async function isHealthy(port: number): Promise<boolean> {
  try {
    const response = await fetch(`${apiUrl(port)}/health`, { signal: AbortSignal.timeout(2000) });
    return response.ok;
  } catch {
    return false;
  }
}

export class HexcoreClient {
  private constructor(
    readonly port: number,
    private readonly session: string,
  ) {}

  static async login(port: number, password: string): Promise<HexcoreClient> {
    const { token } = await send<{ token: string }>(port, 'POST', '/api/auth/login', {}, { username: 'admin', password });
    return new HexcoreClient(port, token);
  }

  private call<T>(method: string, path: string, body?: unknown): Promise<T> {
    return send<T>(this.port, method, path, { authorization: `Bearer ${this.session}` }, body);
  }

  heads(): Promise<Head[]> {
    return this.call('GET', '/api/heads');
  }

  head(id: number): Promise<Head> {
    return this.call('GET', `/api/heads/${id}`);
  }

  createHead(input: {
    name: string;
    description?: string;
    nodeCount: 1;
    chainBackend: 'offline';
    hydraNodeImage: string;
  }): Promise<Head> {
    return this.call('POST', '/api/heads', input);
  }

  renameHead(id: number, patch: { name: string; description?: string }): Promise<Head> {
    return this.call('PATCH', `/api/heads/${id}`, patch);
  }

  deleteHead(id: number): Promise<unknown> {
    return this.call('DELETE', `/api/heads/${id}`, {});
  }

  startHead(id: number): Promise<Head> {
    return this.call('POST', `/api/heads/${id}/start`, {});
  }

  stopHead(id: number): Promise<Head> {
    return this.call('POST', `/api/heads/${id}/stop`, {});
  }

  resetHead(id: number): Promise<Head> {
    return this.call('POST', `/api/heads/${id}/reset`, {});
  }

  /** The token is in this response only. */
  async createToken(headId: number): Promise<string> {
    const { token } = await this.call<{ token: string }>('POST', `/api/heads/${headId}/tokens`, {
      label: 'hydraone-cli',
    });
    return token;
  }

  /** Whether `token` opens this head's node, running or not. Tokens are random, so this proves ownership. */
  async acceptsToken(headId: number, token: string): Promise<boolean> {
    const response = await this.nodeRequest(headId, token);
    await response.body?.cancel();
    return response.status !== 401;
  }

  /** The confirmed snapshot, or `undefined` while the node does not answer. */
  async utxo(headId: number, token: string): Promise<Utxo | undefined> {
    const response = await this.nodeRequest(headId, token);
    if (!response.ok) {
      await response.body?.cancel();
      return undefined;
    }
    return (await response.json()) as Utxo;
  }

  private nodeRequest(headId: number, token: string): Promise<Response> {
    const url = `${apiUrl(this.port)}/api/heads/${headId}/nodes/0/socket/snapshot/utxo`;
    return fetch(url, { headers: { 'x-api-key': token } });
  }
}

async function send<T>(
  port: number,
  method: string,
  path: string,
  headers: Record<string, string>,
  body?: unknown,
): Promise<T> {
  const response = await fetch(`${apiUrl(port)}${path}`, {
    method,
    headers: body === undefined ? headers : { ...headers, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = (await response.json().catch(() => undefined)) as
    | { ok: true; data: T }
    | { ok: false; error: { code: string; message: string } }
    | undefined;
  if (payload?.ok) return payload.data;
  throw new HexcoreError(
    response.status,
    payload?.error.code ?? 'UNKNOWN',
    payload?.error.message ?? `Hexcore answered ${response.status} to ${method} ${path}`,
  );
}
