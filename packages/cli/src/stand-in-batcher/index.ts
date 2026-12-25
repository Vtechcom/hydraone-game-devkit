// The HTTP API of the stand-in batcher, the same as the deposit service's. It listens on 127.0.0.1
// only, for the game that `hydraone dev` runs. It is part of the CLI and never of a game. New
// deposits and withdrawals name their game (`game`), which it takes and does not look at: it serves
// the one game it was started for.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import { BatcherError, createStandInBatcher, type StandInBatcher, type StandInOptions } from './batcher.js';

export type { Controls, Delays, StandInBatcher } from './batcher.js';

const MAX_BODY_BYTES = 100_000;

export interface StandInServerOptions extends StandInOptions {
  /** The pages that may call it: the origins of the game. */
  origins: string[];
  /** 0, the default, picks a free port. */
  port?: number;
}

export interface StandInServer {
  url: string;
  batcher: StandInBatcher;
  close(): Promise<void>;
}

export async function startStandInBatcher(options: StandInServerOptions): Promise<StandInServer> {
  const batcher = await createStandInBatcher(options);
  const server = createServer((request, response) => {
    handle(request, response).catch((error: unknown) => {
      const known = error instanceof BatcherError;
      if (!known) options.log?.(`Stand-in batcher: ${(error as Error).message}`);
      send(response, known ? error.status : 500, {
        error: known
          ? { code: error.code, message: error.message }
          : { code: 'INTERNAL_ERROR', message: 'Something went wrong in the stand-in batcher.' },
      });
    });
  });

  async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    // A DNS rebinding page reaches 127.0.0.1 under its own host name, so only ours are served.
    const { port } = server.address() as AddressInfo;
    const host = request.headers.host?.toLowerCase();
    if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) {
      throw new BatcherError(403, 'FORBIDDEN', 'Unknown Host header.');
    }
    const { origin } = request.headers;
    if (origin !== undefined) {
      if (!options.origins.includes(origin)) throw new BatcherError(403, 'FORBIDDEN', 'Unknown origin.');
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader('Vary', 'Origin');
    }
    if (request.method === 'OPTIONS') {
      response.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, POST',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      response.end();
      return;
    }

    const url = new URL(request.url ?? '/', `http://${host}`);
    const path = url.pathname.split('/').slice(1).map(decodeURIComponent);
    const route = `${request.method} /${path.join('/')}`;
    const ok = (value: unknown) => send(response, 200, value);

    if (route === 'GET /healthz') return ok({ standIn: true });
    if (route === 'GET /v1/info') return ok(batcher.info());
    if (route === 'POST /v1/deposits') {
      const body = await readJson(request);
      return ok(batcher.deposit(text(body, 'address'), lovelace(body['amount'])));
    }
    if (route === 'POST /v1/withdrawals') {
      const body = await readJson(request);
      const amount = body['amount'] === 'all' ? 'all' : lovelace(body['amount']);
      return ok(await batcher.withdraw(text(body, 'address'), amount));
    }
    if (route === 'POST /v1/refunds') return ok(batcher.refund(text(await readJson(request), 'ref')));
    if (request.method === 'POST' && path.length === 4 && path[1] === 'transactions' && path[3] === 'submit') {
      return ok(await batcher.submit(path[2]!, text(await readJson(request), 'txCbor')));
    }
    if (route === 'GET /v1/transfers') {
      return ok({ transfers: batcher.transfers(url.searchParams.get('address') ?? '') });
    }
    if (request.method === 'GET' && path.length === 3 && path[1] === 'transfers') {
      return ok(batcher.transfer(path[2]!));
    }
    throw new BatcherError(404, 'NOT_FOUND', 'Unknown route.');
  }

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port ?? 0, '127.0.0.1', resolve);
  });

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    batcher,
    close: () => {
      batcher.stop();
      return new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      });
    },
  };
}

function send(response: ServerResponse, status: number, value: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(value));
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new BatcherError(413, 'PAYLOAD_TOO_LARGE', 'The request is too large.');
    chunks.push(chunk);
  }
  try {
    const json = JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
    if (json !== null && typeof json === 'object') return json as Record<string, unknown>;
  } catch {
    // Reported below.
  }
  throw new BatcherError(400, 'INVALID_REQUEST', 'Expected a JSON body.');
}

function text(body: Record<string, unknown>, field: string): string {
  const value = body[field];
  if (typeof value !== 'string' || !value) {
    throw new BatcherError(400, 'INVALID_REQUEST', `"${field}" must be a string.`);
  }
  return value;
}

function lovelace(value: unknown): bigint {
  if (typeof value !== 'string' || !/^\d{1,19}$/.test(value)) {
    throw new BatcherError(400, 'INVALID_REQUEST', 'Amounts are lovelace in a string.');
  }
  return BigInt(value);
}
