import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, describe, expect, it, vi } from 'vitest';

import { checkBatcher, checkHeadFees } from '../src/doctor/batcher.js';
import { checkNode } from '../src/doctor/checks.js';

describe('the Node.js check of doctor', () => {
  // The limits are not round numbers: see checkNode.
  it.each([
    ['22.13.1', 'fail'],
    ['22.14.0', 'ok'],
    ['23.6.0', 'fail'],
    ['24.0.0', 'ok'],
  ])('rates %s as %s', (version, status) => {
    expect(checkNode(version).status).toBe(status);
  });
});

describe('the deposit service check of doctor', () => {
  let game: string | undefined;
  afterAll(async () => {
    vi.unstubAllGlobals();
    if (game) await rm(game, { recursive: true, force: true });
  });

  it('reads BATCHER_URL from wrangler.jsonc, and compares the head of the service with the node', async () => {
    game = await mkdtemp(join(tmpdir(), 'hydraone-doctor-batcher-'));
    const file = join(game, 'wrangler.jsonc');
    // The template's own file, with its comments, as the game maker has it.
    await copyFile(fileURLToPath(new URL('../../../templates/payment/wrangler.jsonc', import.meta.url)), file);
    expect(await checkBatcher({ env: {}, directory: game })).toBeUndefined();

    const written = (await readFile(file, 'utf8')).replace('"BATCHER_URL": ""', '"BATCHER_URL": "https://batch.example/"');
    await writeFile(file, written);
    let info = { network: 'preprod', headId: 'ab' };
    vi.stubGlobal('fetch', (url: string) => {
      expect(url).toBe('https://batch.example/v1/info');
      return Promise.resolve(Response.json(info));
    });
    const env = { HYDRA_NODE_URL: 'wss://node.example', HYDRA_NODE_TOKEN: 'token' };
    const check = () => checkBatcher({ env, directory: game!, headIdOf: () => Promise.resolve('ab') });

    expect((await check())?.status).toBe('ok');
    info = { network: 'preprod', headId: 'cd' };
    const other = await check();
    expect([other?.status, other?.message]).toEqual(['fail', expect.stringContaining('another head') as string]);
    info = { network: 'mainnet', headId: 'ab' };
    expect((await check())?.message).toContain('preprod');
  });
});

describe('the fee check of doctor', () => {
  afterAll(() => vi.unstubAllGlobals());

  it('warns about any price above 0, the price of running a script included', async () => {
    const free = { txFeeFixed: 0, txFeePerByte: 0, minFeeRefScriptCostPerByte: 0 };
    let executionUnitPrices = { priceMemory: 0, priceSteps: 0 };
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
      expect([url, init.headers]).toEqual(['https://node.example/api/protocol-parameters', { 'x-api-key': 'token' }]);
      return Promise.resolve(Response.json({ ...free, executionUnitPrices }));
    });
    const env = { HYDRA_NODE_URL: 'wss://node.example/api', HYDRA_NODE_TOKEN: 'token' };
    const check = () => checkHeadFees({ env, directory: tmpdir() });

    expect((await check())?.status).toBe('ok');
    executionUnitPrices = { priceMemory: 0.0577, priceSteps: 0 };
    const charging = await check();
    expect([charging?.status, charging?.message.includes('priceMemory')]).toEqual(['warn', true]);
    expect(await checkHeadFees({ env: {}, directory: tmpdir() })).toBeUndefined();
  });
});
