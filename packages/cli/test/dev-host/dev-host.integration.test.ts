import { request as httpRequest } from 'node:http';
import MS from '@emurgo/cardano-message-signing-nodejs';
import { CardanoWASM } from '@hydra-sdk/cardano-wasm';
import { chromium, type Browser, type Frame, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DevHost, DevHostManifest, DevHostOptions } from '../../src/dev-host/index.js';
import {
  connectGame,
  loadBuiltDevHost,
  startFixtureGame,
  type FixtureGame,
  type GameWindow,
} from './harness.js';
import * as head from './offline-head.js';
import { buildTx, createTestWallet, type TestWallet } from './test-wallet.js';

const manifest: DevHostManifest = {
  layout: { aspect: '16:9', minWidth: 360, mobile: true },
  sandbox: ['allow-scripts', 'allow-same-origin'],
  allow: ['fullscreen'],
  walletPermissions: ['getAddress', 'getNetwork', 'signData', 'signTx'],
};

const wallet = createTestWallet();
const wallet2 = createTestWallet();
const studio = createTestWallet();
const balances = new Map<string, bigint>();

let devHost: typeof import('../../src/dev-host/index.js');
let browser: Browser;
let game: FixtureGame;
let running: DevHost;
let page: Page;
let frame: Frame;

const start = (options: Partial<DevHostOptions> = {}) =>
  devHost.startDevHost({
    manifest,
    gameUrl: game.url,
    wallets: [
      { name: 'player', wallet },
      { name: 'player2', wallet: wallet2 },
    ],
    getBalance: (address) => Promise.resolve(balances.get(address) ?? 0n),
    fund: (address) => {
      balances.set(address, (balances.get(address) ?? 0n) + 100_000_000n);
      return Promise.resolve();
    },
    port: 0,
    ...options,
  });

const dialog = () => page.locator('#confirm');
const approve = () => dialog().getByRole('button', { name: 'Sign', exact: true }).click();

/** True when the witness set in `signedTx` holds a valid signature of `signer` over its body. */
function isSignedBy(signer: TestWallet, signedTx: string): boolean {
  const tx = CardanoWASM.FixedTransaction.from_hex(signedTx);
  const witness = tx.witness_set().vkeys()!.get(0);
  return signer.publicKey.verify(tx.transaction_hash().to_bytes(), witness.signature());
}

beforeAll(async () => {
  devHost = await loadBuiltDevHost();
  game = await startFixtureGame();
  running = await start();
  game.hostOrigins = running.origins;
  browser = await chromium.launch();
  page = await browser.newPage();
  await page.goto(running.url);
  frame = await connectGame(page, game);
});

afterAll(async () => {
  await browser?.close();
  await running?.close();
  game?.close();
});

describe('dev host with the test wallet', () => {
  it('connects a cross-origin game and answers with the wallet address', async () => {
    const seen = await frame.evaluate(async () => {
      const { client } = globalThis as unknown as GameWindow;
      return {
        connected: client.isConnected,
        hostName: client.hostName,
        walletName: client.activeWalletName,
        address: await client.getChangeAddress(),
        networkId: await client.getNetworkId(),
      };
    });
    expect(seen).toEqual({
      connected: true,
      hostName: 'HydraOne Dev Host',
      walletName: 'Dev test wallet',
      address: wallet.address,
      networkId: 0,
    });

    const iframe = page.locator('#stage iframe');
    expect(await iframe.getAttribute('sandbox')).toBe('allow-scripts allow-same-origin');
    expect(await iframe.getAttribute('allow')).toBe('fullscreen');
    // The browser keeps the two documents apart.
    const reachable = await page.evaluate<boolean>(
      `document.querySelector('#stage iframe').contentDocument !== null`,
    );
    expect(reachable).toBe(false);
  });

  it('signs a message after the user approves it', async () => {
    const payloadHex = Buffer.from('log in to the fixture game').toString('hex');
    const signing = frame.evaluate(
      ([address, payload]) =>
        (globalThis as unknown as GameWindow).client.signData(address!, payload!),
      [wallet.address, payloadHex],
    );
    await expect.poll(() => dialog().textContent()).toContain('log in to the fixture game');
    await approve();

    const signed = await signing;
    const cose = MS.COSESign1.from_bytes(Buffer.from(signed.signature, 'hex'));
    expect(Buffer.from(cose.payload()!).toString('hex')).toBe(payloadHex);
    const signature = CardanoWASM.Ed25519Signature.from_bytes(cose.signature());
    expect(wallet.publicKey.verify(cose.signed_data().to_bytes(), signature)).toBe(true);
  });

  it('shows the amount and receiving address, then signs the transaction', async () => {
    const tx = buildTx([
      { address: studio.address, lovelace: '2000000' },
      { address: wallet.address, lovelace: '98000000' },
    ]);
    const signing = frame.evaluate(
      (cbor) =>
        (globalThis as unknown as GameWindow).client.signTx(cbor, {
          partialSign: true,
          mergeWitnesses: true,
        }),
      tx,
    );
    await dialog().waitFor();
    const outputs = dialog().locator('.output');
    expect(await outputs.nth(0).textContent()).toContain(`2.00 ADAto${studio.address}`);
    expect(await outputs.nth(1).textContent()).toContain(
      `98.00 ADAback to this wallet${wallet.address}`,
    );
    await approve();

    expect(isSignedBy(wallet, await signing)).toBe(true);
  });

  it('does not sign what the user rejects', async () => {
    const before = wallet.signCount;
    const signing = frame.evaluate(
      (cbor) =>
        (globalThis as unknown as GameWindow).client.signTx(cbor).then(
          () => 'signed',
          (error: { code?: string }) => error.code,
        ),
      buildTx([{ address: studio.address, lovelace: '2000000' }]),
    );
    await dialog().getByRole('button', { name: 'Reject' }).click();

    expect(await signing).toBe('ERR_USER_REJECTED');
    expect(wallet.signCount).toBe(before);
  });

  it('logs requests and warns about a permission hydraone.json does not declare', async () => {
    expect(await page.locator('#warnings li').count()).toBe(0);
    await frame.evaluate(() =>
      (globalThis as unknown as GameWindow).client.getUtxos().catch(() => null),
    );

    await expect.poll(() => page.locator('#warnings').textContent()).toContain('"getUtxos"');
    const log = await page.locator('#log').textContent();
    expect(log).toContain('GET_CHANGE_ADDRESS');
    expect(log).toContain('RPC_RESPONSE · SIGN_TX');
  });

  it('answers L1 queries as an empty wallet and leaves submitting to the game server', async () => {
    balances.set(wallet.address, 50_000_000n); // L2 funds must not show up.
    const seen = await frame.evaluate(async (cbor) => {
      const { client } = globalThis as unknown as GameWindow;
      return {
        balance: await client.getBalance(),
        utxos: await client.getUtxos(),
        collateral: await client.getCollateral(),
        submit: await client.submitTx(cbor).then(
          () => 'sent',
          (error: Error) => error.message,
        ),
      };
    }, buildTx([{ address: studio.address, lovelace: '2000000' }]));

    expect(seen.balance).toEqual([{ unit: 'lovelace', quantity: '0' }]);
    // What `@hydraone-sdk/host` answers for an empty list, here and on HydraOne.
    expect(seen.utxos).toBeNull();
    expect(seen.collateral).toBeNull();
    expect(seen.submit).toContain('sent by the game server');
    expect(await page.locator('#log').textContent()).toContain('Test wallets hold no L1 funds');
    balances.delete(wallet.address);
  });

  it('shows the L2 balance and funds the wallet on an offline head', async () => {
    await expect.poll(() => page.locator('#balance').textContent()).toBe('0.00 ADA');
    await page.getByRole('button', { name: 'Fund test ADA' }).click();
    await expect.poll(() => page.locator('#balance').textContent()).toBe('100.00 ADA');
  });
});

/** A request with any `Host` and `Origin`, which a browser would not let a page choose. */
function call(path: string, headers: Record<string, string>, method = 'POST'): Promise<number> {
  const { port } = new URL(running.url);
  return new Promise((resolve, reject) => {
    const request = httpRequest(
      {
        host: '127.0.0.1',
        port,
        path,
        method,
        headers: { 'content-type': 'application/json', ...headers },
      },
      (response) => {
        response.resume();
        resolve(response.statusCode!);
      },
    );
    request.on('error', reject);
    const body = JSON.stringify({ wallet: 'player', address: wallet.address, payloadHex: '00' });
    request.end(method === 'POST' ? body : '');
  });
}

describe('signing API', () => {
  const path = '/api/wallet/sign-data';

  it('refuses other origins and rebound host names', async () => {
    const { port } = new URL(running.url);
    const host = `localhost:${port}`;
    const before = wallet.signCount;

    expect(await call(path, { host, origin: game.origin })).toBe(403);
    expect(await call(path, { host, origin: 'null' })).toBe(403);
    expect(await call(path, { host })).toBe(403);
    // DNS rebinding: the attacker's name resolves to 127.0.0.1, so Origin and Host agree.
    const evil = `evil.example:${port}`;
    expect(await call(path, { host: evil, origin: `http://${evil}` })).toBe(403);
    expect(await call('/', { host: evil }, 'GET')).toBe(403);
    expect(wallet.signCount).toBe(before);

    expect(await call(path, { host, origin: `http://${host}` })).toBe(200);
    expect(wallet.signCount).toBe(before + 1);
  });

  it('cannot be called by the game from its frame', async () => {
    const before = wallet.signCount;
    const outcome = await frame.evaluate(
      async ([url, address]) =>
        fetch(url!, {
          method: 'POST',
          // A "simple request": the browser sends it without a preflight.
          headers: { 'content-type': 'text/plain' },
          body: JSON.stringify({ wallet: 'player', address, payloadHex: '00' }),
          mode: 'no-cors',
        }).then((response) => response.type),
      [`${running.url}${path}`, wallet.address],
    );
    expect(outcome).toBe('opaque');
    expect(wallet.signCount).toBe(before);
  });
});

describe('two test players', () => {
  it('lets each tab pick its wallet and signs with that one', async () => {
    const second = await browser.newPage();
    try {
      await second.goto(running.url);
      await second.locator('#wallet-select').selectOption('test:player2');
      // The choice belongs to the tab: it survives a reload there and leaves the other tab alone.
      await second.reload();
      const gameFrame = await connectGame(second, game);
      const readAddress = (target: Frame) =>
        target.evaluate(() => (globalThis as unknown as GameWindow).client.getChangeAddress());
      expect(await readAddress(gameFrame)).toBe(wallet2.address);
      expect(await readAddress(frame)).toBe(wallet.address);

      const before = { player: wallet.signCount, player2: wallet2.signCount };
      const signing = gameFrame.evaluate(
        (cbor) =>
          (globalThis as unknown as GameWindow).client.signTx(cbor, { mergeWitnesses: true }),
        buildTx([{ address: studio.address, lovelace: '2000000' }]),
      );
      const confirm = second.locator('#confirm');
      await expect.poll(() => confirm.textContent()).toContain('Sign transaction with player2');
      await confirm.getByRole('button', { name: 'Sign', exact: true }).click();

      expect(isSignedBy(wallet2, await signing)).toBe(true);
      expect(wallet2.signCount).toBe(before.player2 + 1);
      expect(wallet.signCount).toBe(before.player);
    } finally {
      await second.close();
    }
  });

  it('refuses an unknown wallet and the address of another wallet', async () => {
    const statuses = await page.evaluate(
      async (address) => {
        const sign = async (name: string) => {
          const response = await fetch('/api/wallet/sign-data', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ wallet: name, address, payloadHex: '00' }),
          });
          return response.status;
        };
        return [await sign('player3'), await sign('player2')];
      },
      wallet.address,
    );
    expect(statuses).toEqual([400, 400]);
  });
});

describe('start options', () => {
  it('signs without asking when auto-approve is on, and hides funding without a head fund', async () => {
    const second = await start({ autoApprove: true, fund: undefined });
    game.hostOrigins = second.origins;
    const other = await browser.newPage();
    try {
      await other.goto(second.url);
      const gameFrame = await connectGame(other, game);
      const signed = await gameFrame.evaluate(
        (cbor) =>
          (globalThis as unknown as GameWindow).client.signTx(cbor, { mergeWitnesses: true }),
        buildTx([{ address: studio.address, lovelace: '2000000' }]),
      );

      expect(isSignedBy(wallet, signed)).toBe(true);
      expect(await other.locator('#confirm').isVisible()).toBe(false);
      expect(await other.getByRole('button', { name: 'Fund test ADA' }).isVisible()).toBe(false);
      const status = await other.evaluate(async (address) => {
        const response = await fetch('/api/fund', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ address }),
        });
        return response.status;
      }, wallet.address);
      expect(status).toBe(404);
    } finally {
      await other.close();
      await second.close();
      game.hostOrigins = running.origins;
    }
  });

  it('refuses a game on the dev host origin', async () => {
    const { port } = new URL(running.url);
    await running.close();
    try {
      const sameOrigin = { port: Number(port), gameUrl: `http://localhost:${port}/game` };
      await expect(start(sameOrigin)).rejects.toThrow('another origin');
    } finally {
      running = await start({ port: Number(port) });
    }
  });
});

/**
 * Real extensions cannot be automated. This stands a stub CIP-30 provider in `window.cardano`
 * to cover the dev host's side of the connection.
 */
describe('extension wallet (stub provider)', () => {
  const extension = createTestWallet();

  async function openWithStub(networkId: number) {
    const view = await browser.newPage();
    await view.addInitScript(
      ([id, address, balance]) => {
        const api = {
          getNetworkId: () => Promise.resolve(id),
          getChangeAddress: () => Promise.resolve(address),
          getBalance: () => Promise.resolve(balance),
        };
        Object.assign(globalThis, {
          cardano: { stub: { name: 'Stub Wallet', icon: '', enable: () => Promise.resolve(api) } },
        });
      },
      [
        networkId,
        CardanoWASM.Address.from_bech32(extension.address).to_hex(),
        CardanoWASM.Value.new(CardanoWASM.BigNum.from_str('5000000')).to_hex(),
      ] as const,
    );
    await view.goto(running.url);
    return {
      view,
      select: async () => {
        await view.locator('#wallet-select').selectOption('ext:stub');
      },
    };
  }

  it('answers the game from the selected extension', async () => {
    balances.set(extension.address, 7_000_000n);
    const { view, select } = await openWithStub(0);
    try {
      const gameFrame = await connectGame(view, game);
      await select();
      await expect.poll(() => view.locator('#address').textContent()).toBe(extension.address);
      await expect.poll(() => view.locator('#balance').textContent()).toBe('7.00 ADA');
      const seen = await gameFrame.evaluate(async () => {
        const { client } = globalThis as unknown as GameWindow;
        return { address: await client.getChangeAddress(), balance: await client.getBalance() };
      });
      expect(seen).toEqual({
        address: extension.address,
        balance: [{ unit: 'lovelace', quantity: '5000000' }],
      });
    } finally {
      await view.close();
    }
  });

  it('refuses a mainnet wallet', async () => {
    const { view, select } = await openWithStub(1);
    try {
      await select();
      await expect.poll(() => view.locator('#error').textContent()).toContain('mainnet');
      expect(await view.locator('#address').textContent()).toBe(wallet.address);
    } finally {
      await view.close();
    }
  });
});

describe.skipIf(!head.headConfigured)('on a real offline head', () => {
  it('funds the wallet, then signs a payment the head confirms', async () => {
    const player = createTestWallet();
    const real = await start({
      wallets: [{ name: 'player', wallet: player }],
      getBalance: head.getBalance,
      fund: (address) => head.fund(address, 5_000_000n),
    });
    game.hostOrigins = real.origins;
    const view = await browser.newPage();
    try {
      await view.goto(real.url);
      const gameFrame = await connectGame(view, game);
      await view.getByRole('button', { name: 'Fund test ADA' }).click();
      await expect.poll(() => view.locator('#balance').textContent()).toBe('5.00 ADA');

      const [input] = await head.utxosOf(player.address);
      const signing = gameFrame.evaluate(
        (cbor) =>
          (globalThis as unknown as GameWindow).client.signTx(cbor, {
            partialSign: true,
            mergeWitnesses: true,
          }),
        buildTx(
          [
            { address: studio.address, lovelace: '2000000' },
            { address: player.address, lovelace: '3000000' },
          ],
          input,
        ),
      );
      await view.locator('#confirm').getByRole('button', { name: 'Sign', exact: true }).click();
      await head.submit(await signing);

      // The payment was sent outside the page, so it shows up on the next balance poll.
      const balance = () => view.locator('#balance').textContent();
      await expect.poll(balance, { timeout: 10_000 }).toBe('3.00 ADA');
    } finally {
      await view.close();
      await real.close();
      game.hostOrigins = running.origins;
    }
  });
});
