// Waiting for a wallet that HydraOne restores late, with a host of the test's own.
import { addressToBech32, HydraBridgeError } from '@hydraone-sdk/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  type AskedHost,
  waitForWallet,
  WALLET_PATIENCE_MS,
  watchWallet,
} from '../../templates/payment/src/platform/wallet.ts';

// Testnet enterprise addresses made of placeholder bytes.
const ADDRESS = addressToBech32(`60${'11'.repeat(28)}`);
const OTHER_ADDRESS = addressToBech32(`60${'22'.repeat(28)}`);

interface FakeHost {
  connected: boolean;
  asked: number;
  emit: (event: string, payload?: unknown) => void;
  listeners: () => number;
  client: AskedHost;
}

function fakeHost(): FakeHost {
  const handlers = new Map<string, Set<(payload: unknown) => void>>();
  const host: FakeHost = {
    connected: false,
    asked: 0,
    emit: (event, payload) => handlers.get(event)?.forEach((handler) => handler(payload)),
    listeners: () => [...handlers.values()].reduce((sum, set) => sum + set.size, 0),
    client: {
      getNetworkId: () => {
        host.asked++;
        return host.connected
          ? Promise.resolve(0)
          : Promise.reject(new HydraBridgeError('no wallet', 'ERR_WALLET_NOT_CONNECTED'));
      },
      getChangeAddress: () => Promise.resolve(ADDRESS),
      on: (event: string, handler: (payload: unknown) => void) => {
        const set = handlers.get(event) ?? new Set();
        handlers.set(event, set.add(handler));
        return () => void set.delete(handler);
      },
    } as AskedHost,
  };
  return host;
}

const wait = () => ({ waiting: vi.fn(), late: vi.fn(), signal: new AbortController().signal });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('waiting for the wallet', () => {
  it('goes on as soon as the host announces one', async () => {
    const host = fakeHost();
    const calls = wait();
    const address = waitForWallet(host.client, calls);
    await vi.advanceTimersByTimeAsync(100);
    host.connected = true;
    host.emit('ACCOUNT_CHANGED', [ADDRESS]);
    await expect(address).resolves.toBe(ADDRESS);
    expect(calls.waiting).toHaveBeenCalledOnce();
    expect(calls.late).not.toHaveBeenCalled();
    expect(host.listeners()).toBe(0);
  });

  it('says once that it is late, and still notices a wallet nobody announced', async () => {
    const host = fakeHost();
    const calls = wait();
    const address = waitForWallet(host.client, calls);
    await vi.advanceTimersByTimeAsync(WALLET_PATIENCE_MS + 20_000);
    expect(calls.late).toHaveBeenCalledOnce();
    host.connected = true;
    await vi.advanceTimersByTimeAsync(5000);
    await expect(address).resolves.toBe(ADDRESS);
  });

  it('stops asking when another sign-in takes over', async () => {
    const host = fakeHost();
    const abort = new AbortController();
    const address = waitForWallet(host.client, { ...wait(), signal: abort.signal });
    const refused = expect(address).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(100);
    abort.abort();
    await refused;
    const { asked } = host;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(host.asked).toBe(asked);
  });

  it('keeps the session while the host answers with the same address, and not another one', async () => {
    const host = fakeHost();
    host.connected = true;
    const changed = vi.fn();
    watchWallet(host.client, ADDRESS, changed);
    host.emit('NETWORK_CHANGED', 0);
    host.emit('ACCOUNT_CHANGED', [ADDRESS]);
    // Announced as another address than the one the wallet answers with: still the same wallet.
    host.emit('ACCOUNT_CHANGED', [OTHER_ADDRESS]);
    await vi.advanceTimersByTimeAsync(0);
    expect(changed).not.toHaveBeenCalled();

    host.client.getChangeAddress = () => Promise.resolve(OTHER_ADDRESS);
    host.emit('ACCOUNT_CHANGED', [OTHER_ADDRESS]);
    await vi.advanceTimersByTimeAsync(0);
    host.emit('NETWORK_CHANGED', 1);
    host.emit('WALLET_DISCONNECTED');
    expect(changed).toHaveBeenCalledTimes(3);
  });
});
