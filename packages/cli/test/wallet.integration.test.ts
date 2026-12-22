import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Resolver } from '@hydra-sdk/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { run } from '../src/commands/wallet.js';
import { generateSigningKey, walletFromEnvelope } from '../src/hydra/keys.js';
import {
  fundAddress,
  getBalance,
  loadWallets,
  queryUtxos,
  sendPayment,
  type DevWallet,
  type HeadConnection,
} from '../src/hydra/index.js';

const { HYDRA_NODE_URL, HYDRA_NODE_TOKEN, NODE_CARDANO_SK } = process.env;
const head: HeadConnection | undefined =
  HYDRA_NODE_URL && HYDRA_NODE_TOKEN && NODE_CARDANO_SK
    ? {
        headId: 0,
        nodeUrl: HYDRA_NODE_URL,
        nodeToken: HYDRA_NODE_TOKEN,
        nodeSigningKeyPath: NODE_CARDANO_SK,
      }
    : undefined;

if (!head) {
  // console output of a fully skipped file is dropped, so write to the stream directly.
  process.stderr.write(
    'Skipping the L2 payment tests: set HYDRA_NODE_URL, HYDRA_NODE_TOKEN and NODE_CARDANO_SK ' +
      'to an open offline head.\n',
  );
}

const newWallet = (): DevWallet => walletFromEnvelope(generateSigningKey());
const ADA = 1_000_000n;

describe.skipIf(!head)('L2 payments on an offline head', () => {
  const node = head!;

  it('funds a new address and pays from it, keeping the txId through signing', async () => {
    const player = newWallet();
    const studio = newWallet().address;

    await fundAddress(node, player.address, 100n * ADA);
    expect(await getBalance(node, player.address)).toBe(100n * ADA);

    let unsigned = '';
    const recording: DevWallet = {
      address: player.address,
      signTx: (tx) => player.signTx((unsigned = tx)),
      signData: (payload) => player.signData(payload),
    };
    const { txId } = await sendPayment(node, recording, studio, '2000000');

    expect(txId).toBe(Resolver.resolveTxHash(unsigned));
    expect(await getBalance(node, player.address)).toBe(98n * ADA);
    const received = await queryUtxos(node, studio);
    expect(received.map((u) => [u.input.txHash, u.output.amount])).toEqual([
      [txId, [{ unit: 'lovelace', quantity: '2000000' }]],
    ]);
  });

  it('spends the smallest UTxOs first and can pay out the full balance', async () => {
    const player = newWallet();
    const studio = newWallet().address;
    await fundAddress(node, player.address, 10n * ADA);
    await fundAddress(node, player.address, 3n * ADA);

    await sendPayment(node, player, studio, 2n * ADA);
    const left = (await queryUtxos(node, player.address)).map((u) => u.output.amount[0]!.quantity);
    expect(left.sort()).toEqual(['1000000', '10000000']);

    await sendPayment(node, player, studio, 11n * ADA);
    expect(await getBalance(node, player.address)).toBe(0n);
    expect(await getBalance(node, studio)).toBe(13n * ADA);
  });

  it('completes two concurrent fundings of the same amount to the same address', async () => {
    const { address } = newWallet();

    const [first, second] = await Promise.all([
      fundAddress(node, address, 5n * ADA),
      fundAddress(node, address, 5n * ADA),
    ]);

    expect(first.txId).not.toBe(second.txId);
    expect(await getBalance(node, address)).toBe(10n * ADA);
  });

  it('builds again when another process spends the same funds first', async () => {
    const { address } = newWallet();
    // A second copy of the module has its own queue, like a second CLI process.
    vi.resetModules();
    const other = await import('../src/hydra/transfer.js');
    expect(other.fundAddress).not.toBe(fundAddress);

    await Promise.all([
      fundAddress(node, address, 5n * ADA),
      other.fundAddress(node, address, 5n * ADA),
    ]);

    expect(await getBalance(node, address)).toBe(10n * ADA);
  });

  it('waits for a connection when the node has no free one', async () => {
    const { address } = newWallet();
    const url = new URL(node.nodeUrl);
    url.searchParams.set('X-Api-Key', node.nodeToken);
    // Hexcore accepts 8 connections per node.
    const others = Array.from({ length: 8 }, () => new WebSocket(url));
    await Promise.all(others.map((ws) => new Promise((done) => (ws.onopen = ws.onclose = done))));
    const release = setTimeout(() => others.forEach((ws) => ws.close()), 1000);

    try {
      await fundAddress(node, address, ADA);
      expect(await getBalance(node, address)).toBe(ADA);
    } finally {
      clearTimeout(release);
      others.forEach((ws) => ws.close());
    }
  });

  it('explains an output below the minimum and an unaffordable payment', async () => {
    const player = newWallet();
    const studio = newWallet().address;
    await fundAddress(node, player.address, 2n * ADA);

    await expect(fundAddress(node, studio, 500_000n)).rejects.toThrow(
      '500000 lovelace is below the ledger minimum of 849070 lovelace',
    );
    await expect(sendPayment(node, player, studio, 500_000n)).rejects.toThrow('ledger minimum');
    await expect(sendPayment(node, player, studio, 1_500_000n)).rejects.toThrow(
      'would leave 500000 lovelace of change',
    );
    await expect(sendPayment(node, player, studio, 3n * ADA)).rejects.toThrow('Not enough funds');

    expect(await getBalance(node, player.address)).toBe(2n * ADA);
    expect(await getBalance(node, studio)).toBe(0n);
  });

  describe('hydraone wallet balance', () => {
    let projectDir: string;
    beforeAll(async () => {
      projectDir = await mkdtemp(join(tmpdir(), 'hydraone-balance-'));
      await mkdir(join(projectDir, '.hydraone'));
      await writeFile(join(projectDir, '.hydraone/head.json'), JSON.stringify(node), {
        mode: 0o600,
      });
      vi.spyOn(process, 'cwd').mockReturnValue(projectDir);
    });
    afterAll(async () => {
      vi.restoreAllMocks();
      await rm(projectDir, { recursive: true, force: true });
    });

    it('reads the three balances from the head', async () => {
      const output = { log: vi.fn<(m: string) => void>(), error: vi.fn<(m: string) => void>() };
      await run(['new'], output);
      const { player, player2, revenue } = (await loadWallets(projectDir))!;
      await fundAddress(node, player.address, 7n * ADA);
      await fundAddress(node, player2.address, 3n * ADA);

      expect(await run(['balance', '--json'], output)).toBe(0);
      expect(JSON.parse(output.log.mock.lastCall![0])).toEqual({
        player: { address: player.address, lovelace: '7000000' },
        player2: { address: player2.address, lovelace: '3000000' },
        revenue: { address: revenue.address, lovelace: '0' },
      });
      expect(output.error).not.toHaveBeenCalled();
    });
  });
});
