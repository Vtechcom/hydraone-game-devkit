// Deposits seen through a batcher of the test's own: what a reloaded page shows, and that nothing is
// signed when the batcher does not do what the page says.
import { describe, expect, it, vi } from 'vitest';

import {
  type Batcher,
  BatcherError,
  type BatcherInfo,
  createBatcher,
  type Transfer,
} from '../../templates/payment/src/platform/money/batcher.ts';
import { createMoney } from '../../templates/payment/src/platform/money/controller.ts';
import { SCRIPT_ADDRESS } from '../../templates/payment/src/platform/money/contract.ts';

const HEAD_ID = '6f66666c696e652d00000001';
const info: BatcherInfo = {
  network: 'preprod',
  headId: HEAD_ID,
  scriptAddress: SCRIPT_ADDRESS.offline,
  batcher: 'aa'.repeat(28),
  operator: 'bb'.repeat(28),
  depositFee: 1_500_000n,
  minDeposit: 3_000_000n,
  maxDeposit: 100_000_000n,
  minWithdrawal: 1_500_000n,
  depositWaitSeconds: 300,
  withdrawalWaitSeconds: 60,
  paused: false,
};

const waiting: Transfer = {
  txId: 'ab'.repeat(32),
  kind: 'deposit',
  status: 'waiting',
  amount: 5_000_000n,
  fee: 1_500_000n,
  ref: `${'ab'.repeat(32)}#0`,
};

function page(list: () => Transfer[], serves: BatcherInfo = info) {
  const signTx = vi.fn(() => Promise.resolve('signed'));
  const unused = () => Promise.reject(new Error('not asked in this test'));
  const batcher: Batcher = {
    info: () => Promise.resolve(serves),
    transfers: () => Promise.resolve(list()),
    deposit: () =>
      Promise.resolve({ txCbor: '80', txId: 'x', amount: 5_000_000n, fee: 1_500_000n, total: 6_500_000n }),
    withdraw: unused,
    refund: unused,
    submit: unused,
    transfer: unused,
  };
  const balanceChanged = vi.fn();
  let time = 0;
  const money = createMoney({
    batcher,
    wallet: { address: 'addr_test1…', signTx },
    headId: () => HEAD_ID,
    coins: () => Promise.resolve({ headId: HEAD_ID, coins: [] }),
    changed: () => {},
    balanceChanged,
    now: () => time,
  });
  return { money, signTx, balanceChanged, later: (ms: number) => (time += ms) };
}

describe('after a reload', () => {
  it('shows a deposit that is still waiting, and says when it is done', async () => {
    let status: Transfer['status'] = 'waiting';
    const { money, balanceChanged, later } = page(() => [{ ...waiting, status }]);
    await money.refresh();
    expect(money.state.transfers).toMatchObject([{ txId: waiting.txId, status: 'waiting' }]);
    expect(money.state.notice).toBeNull();

    status = 'done';
    later(4_000);
    money.tick();
    await money.refresh();
    expect(money.state.notice?.message).toBe('5 ADA is now in your balance.');
    expect(balanceChanged).toHaveBeenCalledOnce();
  });

  it('does not say again how an earlier deposit ended', async () => {
    const { money } = page(() => [
      { ...waiting, status: 'done' },
      // Never signed: nothing to show.
      { ...waiting, txId: 'cd', status: 'created' },
      { ...waiting, txId: 'ef', status: 'expired' },
    ]);
    await money.refresh();
    expect(money.state.transfers).toHaveLength(1);
    expect(money.state.notice).toBeNull();
  });
});

describe('a game the deposit service does not take', () => {
  it('is named in every new transfer, and the player is told in plain words', async () => {
    const sent: unknown[] = [];
    vi.stubGlobal('fetch', (_: string, init: RequestInit) => {
      sent.push(JSON.parse(init.body as string));
      const error = { code: 'GAME_NOT_ENABLED', message: 'no' };
      return Promise.resolve(Response.json({ error }, { status: 403 }));
    });
    const batcher = createBatcher('https://batcher.example.com', 'neon-racer');
    await expect(batcher.deposit('addr', 5n)).rejects.toThrow(BatcherError);
    await expect(batcher.withdraw('addr', 'all')).rejects.toThrow(BatcherError);
    vi.unstubAllGlobals();
    expect(sent).toEqual([
      { address: 'addr', amount: '5', game: 'neon-racer' },
      { address: 'addr', amount: 'all', game: 'neon-racer' },
    ]);
  });
});

describe('a deposit', () => {
  it.each<[string, Partial<BatcherInfo>, RegExp]>([
    ['the fee changed after it was shown', { depositFee: 2_000_000n }, /fee is now 2 ADA/],
    ['the service serves another head', { headId: 'other' }, /another head/],
    ['the service uses another contract', { scriptAddress: 'addr_test1wother' }, /another contract/],
    ['the service is not on preprod', { network: 'mainnet' }, /preprod/],
    ['the service is paused', { paused: true }, /paused/],
    ['the transaction is not what was shown', {}, /nothing was signed/],
  ])('is not signed when %s', async (_, change, reason) => {
    const { money, signTx } = page(() => [], { ...info, ...change });
    await money.deposit(5_000_000n, 1_500_000n);
    expect(money.state.notice?.message).toMatch(reason);
    expect(signTx).not.toHaveBeenCalled();
  });
});
