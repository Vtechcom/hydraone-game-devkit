// The purchase flow of the template, played through the HTTP API of the game's own server.
import { setTimeout as sleep } from 'node:timers/promises';

import { addWitnesses, formatAda, fundAddress, getBalances } from '../hydra/index.js';
import type { DevWallet, HeadConnection } from '../hydra/types.js';

export interface Step {
  name: string;
  ok: boolean;
  detail: string;
}

export interface Playtest {
  /** Base URL of the running game server. */
  url: string;
  head: HeadConnection;
  /** Fresh wallets without funds, so that every amount can be checked exactly. */
  player: DevWallet;
  studio: DevWallet;
  /** How the server ended, once it has. */
  serverEnded: () => string | undefined;
  signal: AbortSignal;
  report: (step: Step) => void;
}

const READY_TIMEOUT_MS = 60_000;
const CONFIRM_TIMEOUT_MS = 30_000;
const REQUEST_TIMEOUT_MS = 30_000;
const SCORE = 1000;

interface Product {
  id: string;
  kind: 'turns' | 'coins';
  amount: number;
  priceLovelace: string;
}

interface Order {
  orderId: string;
  status: string;
  txCbor: string;
}

interface Catalog {
  products: Product[];
  maxCoinsPerRun: number;
  /** Of a game whose winners are paid: turns are paid to this wallet, not to the studio. */
  prizes?: { perDriverLovelace: string; wallet: string } | null;
}

interface Me {
  turns: number;
  coins: number;
  balanceLovelace: string | null;
}

/** Runs every step and stops at the first one that fails. Returns whether all of them passed. */
export async function playPurchaseFlow(playtest: Playtest): Promise<boolean> {
  const { url, head, player, studio, signal, report } = playtest;
  let token: string | undefined;
  let name = '';

  async function call<T>(method: 'GET' | 'POST', path: string, body?: object): Promise<T> {
    const response = await fetch(url + path, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
    });
    const json = (await response.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
    if (!response.ok || json === null) {
      const reason = json?.error ? `: ${json.error.code} ${json.error.message}` : '';
      throw new Error(`${method} ${path} answered ${response.status}${reason}`);
    }
    return json as T;
  }

  const step = async <T>(label: string, action: () => Promise<[T, string]>): Promise<T> => {
    name = label;
    signal.throwIfAborted();
    const [result, detail] = await action();
    report({ name, ok: true, detail });
    return result;
  };

  async function waitForHead(): Promise<void> {
    const deadline = Date.now() + READY_TIMEOUT_MS;
    for (;;) {
      signal.throwIfAborted();
      const ended = playtest.serverEnded();
      if (ended !== undefined) throw new Error(`The game server ${ended}.`);
      const health = await call<{ head?: { status?: string } }>('GET', '/healthz').catch(() => undefined);
      if (health?.head?.status === 'Open') return;
      if (Date.now() > deadline) throw new Error('The game server did not report an open head in time.');
      await sleep(200);
    }
  }

  async function buy(product: Product): Promise<void> {
    const order = await call<Order>('POST', '/api/orders', { productId: product.id });
    const signed = addWitnesses(order.txCbor, await player.signTx(order.txCbor));
    let current = await call<Order>('POST', `/api/orders/${order.orderId}/submit`, { txCbor: signed });
    const deadline = Date.now() + CONFIRM_TIMEOUT_MS;
    while (current.status === 'submitted' && Date.now() < deadline) {
      await sleep(300, undefined, { signal });
      current = await call<Order>('GET', `/api/orders/${order.orderId}`);
    }
    if (current.status !== 'confirmed') throw new Error(`The order is "${current.status}", not "confirmed".`);
  }

  async function expectAccount(turns: number, coins: number): Promise<Me> {
    const me = await call<Me>('GET', '/api/me');
    if (me.turns !== turns || me.coins !== coins) {
      throw new Error(`The account has ${me.turns} turns and ${me.coins} coins; expected ${turns} and ${coins}.`);
    }
    return me;
  }

  const describe = (product: Product) =>
    `${product.amount} ${product.kind} for ${formatAda(BigInt(product.priceLovelace))}`;

  try {
    await step('server', async () => [await waitForHead(), 'The game server reached the head.']);

    const { turnsPack, coinsPack, maxCoins, prizeWallet } = await step('login', async () => {
      const catalog = await call<Catalog>('GET', '/api/catalog');
      const challenge = await call<{ nonce: string; payload: string }>('POST', '/api/auth/challenge', {
        address: player.address,
      });
      const signed = await player.signData(challenge.payload);
      ({ token } = await call<{ token: string }>('POST', '/api/auth/verify', {
        address: player.address,
        nonce: challenge.nonce,
        ...signed,
      }));
      const turnsPack = catalog.products.find((product) => product.kind === 'turns');
      if (!turnsPack) throw new Error('hydraone.json sells no pack of turns, so no run can be played.');
      const coinsPack = catalog.products.find((product) => product.kind === 'coins');
      const prizeWallet = catalog.prizes?.wallet;
      return [
        { turnsPack, coinsPack, maxCoins: catalog.maxCoinsPerRun, prizeWallet },
        'Signed in with a new test wallet.',
      ];
    });

    const total = BigInt(turnsPack.priceLovelace) + BigInt(coinsPack?.priceLovelace ?? 0);
    await step('fund', async () => {
      await fundAddress(head, player.address, total);
      return [undefined, `Sent ${formatAda(total)} of test funds, the exact price of the packs.`];
    });

    await step('buy turns', async () => {
      await buy(turnsPack);
      await expectAccount(turnsPack.amount, 0);
      return [undefined, describe(turnsPack)];
    });

    await step('buy coins', async () => {
      if (!coinsPack) return [undefined, 'Skipped: hydraone.json sells no pack of coins.'];
      await buy(coinsPack);
      await expectAccount(turnsPack.amount, coinsPack.amount);
      return [undefined, describe(coinsPack)];
    });

    const bought = coinsPack?.amount ?? 0;
    await step('play a run', async () => {
      const { runId } = await call<{ runId: string }>('POST', '/api/runs');
      const finished = await call<{ coinsAwarded: number }>('POST', `/api/runs/${runId}/finish`, {
        score: SCORE,
        coins: maxCoins,
      });
      if (finished.coinsAwarded !== maxCoins) {
        throw new Error(`The run paid ${finished.coinsAwarded} coins; expected ${maxCoins}.`);
      }
      return [undefined, `1 turn spent, ${maxCoins} coins earned.`];
    });

    await step('totals', async () => {
      const me = await expectAccount(turnsPack.amount - 1, bought + maxCoins);
      // One snapshot: the server may be passing the studio its part of the turns at this moment.
      const [left, studioHas, prizeHas = 0n] = await getBalances(head, [
        player.address,
        studio.address,
        ...(prizeWallet ? [prizeWallet] : []),
      ]);
      const received = studioHas! + prizeHas;
      // Coins are always sold for the studio.
      const coinsPrice = BigInt(coinsPack?.priceLovelace ?? 0);
      const wrong = me.balanceLovelace !== '0' || left !== 0n || received !== total;
      if (wrong || (prizeWallet && studioHas! < coinsPrice)) {
        const got = prizeWallet
          ? `the studio has ${studioHas} and the prize wallet ${prizeHas}; expected 0, ${total} in both together and at least ${coinsPrice} for the studio`
          : `the studio received ${received}; expected 0 and ${total}`;
        throw new Error(`L2 balances are wrong: the player has ${left} lovelace (the game says ${me.balanceLovelace}) and ${got}.`);
      }
      const paid = prizeWallet
        ? `the studio has ${formatAda(studioHas!)} of it and the prize wallet holds ${formatAda(prizeHas)} to pay winners`
        : 'the studio received it';
      return [
        undefined,
        `${me.turns} turns and ${me.coins} coins; the player spent ${formatAda(total)} and ${paid}.`,
      ];
    });
    return true;
  } catch (error) {
    if (!signal.aborted) report({ name, ok: false, detail: (error as Error).message });
    return false;
  }
}
