import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import * as COSE from '@emurgo/cardano-message-signing-nodejs';
import { CardanoWASM } from '@hydra-sdk/cardano-wasm';
import { Resolver } from '@hydra-sdk/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { run as cli } from '../src/cli.js';
import { run } from '../src/commands/wallet.js';
import { generateSigningKey, walletFromEnvelope } from '../src/hydra/keys.js';
import { addWitnesses, fundAddress, loadWallets } from '../src/hydra/index.js';

let projectDir: string;
const output = { log: vi.fn<(m: string) => void>(), error: vi.fn<(m: string) => void>() };
const printed = () => [...output.log.mock.calls, ...output.error.mock.calls].join('\n');

beforeEach(async () => {
  projectDir = await mkdtemp(join(tmpdir(), 'hydraone-wallet-'));
  vi.spyOn(process, 'cwd').mockReturnValue(projectDir);
  vi.clearAllMocks();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await rm(projectDir, { recursive: true, force: true });
});

describe('hydraone wallet', () => {
  it('creates three private wallets, prints addresses only and never overwrites them', async () => {
    expect(await run(['new', '--json'], output)).toBe(0);
    const first = JSON.parse(output.log.mock.lastCall![0]) as Record<string, unknown>;
    const wallets = (await loadWallets(projectDir))!;
    expect(first).toEqual({
      created: true,
      player: { address: wallets.player.address },
      player2: { address: wallets.player2.address },
      revenue: { address: wallets.revenue.address },
    });
    const addresses = Object.values(wallets).map((wallet) => wallet.address);
    expect(new Set(addresses).size).toBe(3);
    for (const address of addresses) expect(address).toMatch(/^addr_test1/);
    expect((await stat(join(projectDir, '.hydraone/wallets.json'))).mode & 0o777).toBe(0o600);

    expect(await run(['new', '--json'], output)).toBe(0);
    expect(JSON.parse(output.log.mock.lastCall![0])).toEqual({ ...first, created: false });
    expect(printed()).not.toContain('5820');
  });

  it('does not quote a damaged wallet file', async () => {
    await run(['new'], output);
    await writeFile(join(projectDir, '.hydraone/wallets.json'), '{"player": 5820deadbeef');

    expect(await cli(['wallet', 'address'], output)).toBe(1);
    expect(output.error).toHaveBeenLastCalledWith(expect.stringContaining('is not valid JSON'));
    expect(printed()).not.toContain('deadbeef');
  });
});

describe('dev wallet', () => {
  it('signs without changing the body bytes', async () => {
    const wallet = walletFromEnvelope(generateSigningKey());
    // Empty inputs and outputs, and a fee of 0 in a longer encoding than a re-serializer writes.
    const body = 'a300800180021800';
    const unsigned = `84${body}a0f5f6`;

    const signed = addWitnesses(unsigned, await wallet.signTx(unsigned));

    expect(signed).toContain(body);
    expect(Resolver.resolveTxHash(signed)).toBe(Resolver.resolveTxHash(unsigned));
    expect(CardanoWASM.FixedTransaction.from_hex(signed).witness_set().vkeys()?.len()).toBe(1);
  });

  it('signs data as CIP-30 signData does', async () => {
    const wallet = walletFromEnvelope(generateSigningKey());
    const address = CardanoWASM.Address.from_bech32(wallet.address);

    const { signature, key } = await wallet.signData('c0ffee');

    const sign1 = COSE.COSESign1.from_bytes(Buffer.from(signature, 'hex'));
    const headers = sign1.headers().protected().deserialized_headers();
    const addressHeader = headers.header(COSE.Label.new_text('address'))?.as_bytes();
    expect(Buffer.from(addressHeader!)).toEqual(Buffer.from(address.to_bytes()));
    expect(Buffer.from(sign1.payload()!).toString('hex')).toBe('c0ffee');

    const x = COSE.Label.new_int(COSE.Int.new_negative(COSE.BigNum.from_str('2')));
    const coseKey = COSE.COSEKey.from_bytes(Buffer.from(key, 'hex'));
    const publicKey = CardanoWASM.PublicKey.from_bytes(coseKey.header(x)!.as_bytes()!);
    expect(publicKey.hash().to_hex()).toBe(
      CardanoWASM.EnterpriseAddress.from_address(address)!.payment_cred().to_keyhash()!.to_hex(),
    );
    const signed = CardanoWASM.Ed25519Signature.from_bytes(sign1.signature());
    expect(publicKey.verify(sign1.signed_data().to_bytes(), signed)).toBe(true);
  });
});

describe('funding', () => {
  it('rejects mainnet addresses before contacting the node', async () => {
    const head = { headId: 1, nodeUrl: 'ws://127.0.0.1:1', nodeToken: 'x', nodeSigningKeyPath: '' };
    const mainnet = CardanoWASM.EnterpriseAddress.new(
      1,
      CardanoWASM.Credential.from_keyhash(
        CardanoWASM.PrivateKey.generate_ed25519().to_public().hash(),
      ),
    )
      .to_address()
      .to_bech32();

    await expect(fundAddress(head, mainnet, 2_000_000n)).rejects.toThrow('Mainnet addresses');
  });
});
