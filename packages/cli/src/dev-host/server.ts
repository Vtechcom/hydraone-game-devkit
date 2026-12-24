import { readFile, readdir } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import { CardanoWASM } from '@hydra-sdk/cardano-wasm';
import { CliError } from '../cli.js';
import type { DevWallet } from '../hydra/types.js';
import type { Controls, StandInBatcher } from '../stand-in-batcher/index.js';
import { describeTx } from './decode.js';
import type { PageConfig } from './page/protocol.js';

export interface ApiDependencies {
  config: PageConfig;
  /** Test wallets by name. */
  wallets: Map<string, DevWallet>;
  getBalance: (address: string) => Promise<bigint>;
  fund: ((address: string) => Promise<unknown>) | undefined;
  batcher?: StandInBatcher | undefined;
}

const MAX_BODY_BYTES = 1_000_000;

const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
};

class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Every file the server can serve, by URL path. Nothing else on disk is reachable. */
async function loadAssets(): Promise<Map<string, { type: string; body: Buffer }>> {
  const pageDir = new URL('./page/', import.meta.url);
  const files: [string, URL | string][] = [
    ['/', new URL('index.html', pageDir)],
    ['/style.css', new URL('style.css', pageDir)],
    ['/vendor/core.js', fileURLToPath(import.meta.resolve('@hydraone-sdk/core'))],
    ['/vendor/host.js', fileURLToPath(import.meta.resolve('@hydraone-sdk/host'))],
  ];
  for (const name of await readdir(pageDir)) {
    if (name.endsWith('.js')) files.push([`/page/${name}`, new URL(name, pageDir)]);
  }

  const assets = new Map<string, { type: string; body: Buffer }>();
  for (const [path, file] of files) {
    const type = TYPES[path === '/' ? 'html' : path.slice(path.lastIndexOf('.') + 1)]!;
    assets.set(path, { type, body: await readFile(file) });
  }
  return assets;
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  if (!request.headers['content-type']?.startsWith('application/json')) {
    throw new ApiError(415, 'Send the request body as application/json');
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new ApiError(413, 'Request body is too large');
    chunks.push(chunk);
  }
  try {
    return (JSON.parse(Buffer.concat(chunks).toString('utf8')) ?? {}) as Record<string, unknown>;
  } catch {
    throw new ApiError(400, 'Request body is not valid JSON');
  }
}

function hex(body: Record<string, unknown>, field: string, allowEmpty = false): string {
  const value = body[field];
  if (typeof value !== 'string' || !/^([0-9a-f]{2})*$/i.test(value) || (!allowEmpty && !value)) {
    throw new ApiError(400, `"${field}" must be a hex string`);
  }
  return value;
}

function testnetAddress(body: Record<string, unknown>): string {
  const value = body.address;
  if (typeof value !== 'string' || !value.startsWith('addr_test1')) {
    throw new ApiError(400, '"address" must be a testnet address (addr_test1…)');
  }
  return value;
}

/** A game names the signing address in bech32, as the template does, or in hex, as CIP-30 does. */
function isAddressOf(wallet: DevWallet, address: unknown): boolean {
  if (typeof address !== 'string') return false;
  return (
    address === wallet.address ||
    address.toLowerCase() === CardanoWASM.Address.from_bech32(wallet.address).to_hex()
  );
}

/** Only the settings the stand-in knows, with values it takes. */
function controlsOf(body: Record<string, unknown>): Partial<Controls> {
  const changes: Partial<Controls> = {};
  const { paused, slow, deposits, gameOff } = body;
  if (typeof gameOff === 'boolean') changes.gameOff = gameOff;
  if (typeof paused === 'boolean') changes.paused = paused;
  if (typeof slow === 'boolean') changes.slow = slow;
  if (deposits === 'done' || deposits === 'refundable' || deposits === 'returned' || deposits === 'expired') {
    changes.deposits = deposits;
  }
  return changes;
}

function routes({ config, wallets, getBalance, fund, batcher }: ApiDependencies) {
  const standIn = (): StandInBatcher => {
    if (!batcher) throw new ApiError(404, 'There is no stand-in deposit service');
    return batcher;
  };
  /** The page names the wallet its tab selected; there is no default here. */
  const selected = (body: Record<string, unknown>): DevWallet => {
    const wallet = wallets.get(String(body.wallet));
    if (!wallet) throw new ApiError(400, 'Unknown test wallet');
    return wallet;
  };
  return new Map<string, (body: Record<string, unknown>) => unknown>([
    ['/api/config', () => config],
    ['/api/batcher', (body) => standIn().set(controlsOf(body))],
    [
      '/api/batcher/cancel',
      () => {
        standIn().cancelWithdrawals();
        return {};
      },
    ],
    [
      '/api/balance',
      async (body) => ({ lovelace: (await getBalance(testnetAddress(body))).toString() }),
    ],
    [
      '/api/fund',
      async (body) => {
        if (!fund) throw new ApiError(404, 'Test ADA can only be sent on an offline head');
        await fund(testnetAddress(body));
        return {};
      },
    ],
    ['/api/tx/describe', (body) => describeTx(hex(body, 'cbor'), selected(body).address)],
    [
      '/api/wallet/sign-tx',
      async (body) => {
        const wallet = selected(body);
        const cbor = hex(body, 'cbor');
        describeTx(cbor, wallet.address); // Refuses what the confirmation could not show.
        return { witnessSet: await wallet.signTx(cbor) };
      },
    ],
    [
      '/api/wallet/sign-data',
      async (body) => {
        const wallet = selected(body);
        if (!isAddressOf(wallet, body.address)) {
          throw new ApiError(400, 'The test wallet cannot sign for this address');
        }
        return wallet.signData(hex(body, 'payloadHex', true));
      },
    ],
  ]);
}

/** Errors from the injected functions may quote the node URL, which carries the access token. */
function redact(message: string): string {
  return message.replace(/(hxn_[\w-]+|X-Api-Key=[^&\s"']+)/gi, '[redacted]');
}

function send(response: ServerResponse, status: number, type: string, body: string | Buffer) {
  response.writeHead(status, {
    'content-type': type,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    // The page asks for signing approval, so no other page may frame it.
    'x-frame-options': 'DENY',
    'content-security-policy': "frame-ancestors 'none'",
  });
  response.end(body);
}

const sendJson = (response: ServerResponse, status: number, value: unknown) =>
  send(response, status, TYPES.json!, JSON.stringify(value));

export async function createDevHostServer(dependencies: ApiDependencies): Promise<Server> {
  const assets = await loadAssets();
  const api = routes(dependencies);
  const server = createServer((request, response) => {
    handle(request, response).catch((error: unknown) => {
      const status = error instanceof ApiError ? error.status : 500;
      let message = error instanceof Error ? error.message : String(error);
      if (error instanceof CliError) message = `${message} ${error.next}`;
      sendJson(response, status, { error: { message: redact(message) } });
    });
  });

  async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    // A DNS rebinding page reaches 127.0.0.1 under its own host name, so only ours are served.
    const { port } = server.address() as { port: number };
    const host = request.headers.host?.toLowerCase();
    if (host !== `localhost:${port}` && host !== `127.0.0.1:${port}`) {
      throw new ApiError(403, 'Unknown Host header');
    }

    const path = new URL(request.url ?? '/', `http://${host}`).pathname;
    const route = api.get(path);
    if (route) {
      if (request.method !== 'POST') throw new ApiError(405, 'Use POST');
      // Browsers always send Origin with a POST. Anything but this page itself is refused.
      if (request.headers.origin !== `http://${host}`) {
        throw new ApiError(403, 'Requests are only accepted from the dev host page');
      }
      sendJson(response, 200, await route(await readJson(request)));
      return;
    }

    const asset = request.method === 'GET' ? assets.get(path) : undefined;
    if (!asset) throw new ApiError(404, 'Not found');
    send(response, 200, asset.type, asset.body);
  }

  return server;
}
