/*
 * Adapted from apps/playground/host/app/utils/cip30.ts in https://github.com/Vtechcom/hydraone-sdk
 * Copyright HydraOne Team (Vtechcom). Licensed under the Apache License, Version 2.0.
 * Changes: no remembered wallet, and CBOR decoding moved to the CLI process (../decode.ts).
 */
import type { HostCip30Api } from '@hydraone-sdk/host';

/** CIP-30 API returned by `window.cardano[name].enable()`. All values are CBOR hex. */
export interface Cip30Api {
  getNetworkId(): Promise<number>;
  getUtxos(amount?: string, paginate?: { page: number; limit: number }): Promise<string[] | null>;
  getBalance(): Promise<string>;
  getUsedAddresses(): Promise<string[]>;
  getUnusedAddresses(): Promise<string[]>;
  getRewardAddresses(): Promise<string[]>;
  getChangeAddress(): Promise<string>;
  signTx(tx: string, partialSign?: boolean): Promise<string>;
  signData(address: string, payload: string): Promise<{ signature: string; key: string }>;
  submitTx(tx: string): Promise<string>;
}

/** Entry injected by a wallet extension under `window.cardano`. */
export interface Cip30Wallet {
  name: string;
  icon: string;
  apiVersion?: string;
  enable(): Promise<Cip30Api>;
  isEnabled(): Promise<boolean>;
}

export interface InstalledWallet {
  key: string;
  name: string;
  icon: string;
}

declare global {
  interface Window {
    cardano?: Record<string, Cip30Wallet | undefined>;
  }
}

/**
 * Extensions inject themselves asynchronously and independently, so poll until the list stops
 * growing (or the timeout passes) instead of stopping at the first wallet found.
 */
export async function detectWallets(timeoutMs = 1500): Promise<InstalledWallet[]> {
  const start = Date.now();
  let found: InstalledWallet[] = [];
  let stableTicks = 0;
  while (Date.now() - start < timeoutMs) {
    const next = listWallets();
    stableTicks = next.length && next.length === found.length ? stableTicks + 1 : 0;
    found = next;
    if (stableTicks >= 2) break;
    await new Promise((r) => setTimeout(r, 150));
  }
  return found;
}

function listWallets(): InstalledWallet[] {
  const cardano = window.cardano ?? {};
  return Object.entries(cardano)
    .filter(([, w]) => w && typeof w.enable === 'function' && typeof w.name === 'string')
    .map(([key, w]) => ({ key, name: w!.name, icon: w!.icon }))
    .sort((a, b) =>
      a.key === 'eternl' ? -1 : b.key === 'eternl' ? 1 : a.name.localeCompare(b.name),
    );
}

export async function enableWallet(key: string): Promise<Cip30Api> {
  const wallet = window.cardano?.[key];
  if (!wallet) throw new Error(`Wallet "${key}" is not installed`);
  return wallet.enable();
}

/**
 * Wraps a CIP-30 API in the shape `@hydraone-sdk/host` forwards extension requests to.
 * `info` is the wallet's `window.cardano` entry, so the host reports its real name and icon.
 */
export function toHostCip30Api(api: Cip30Api, info?: { name: string; icon: string }): HostCip30Api {
  return {
    ...(info ? { name: info.name } : {}),
    icon: info?.icon ?? '',
    getUsedAddresses: () => api.getUsedAddresses(),
    getUnusedAddresses: () => api.getUnusedAddresses(),
    getRewardAddresses: () => api.getRewardAddresses(),
    getChangeAddress: () => api.getChangeAddress(),
    getBalance: () => api.getBalance(),
    signTx: (cbor, partialSign) => api.signTx(cbor, partialSign),
    signData: (address, payloadHex) => api.signData(address, payloadHex),
    submitTx: (cbor) => api.submitTx(cbor),
  };
}
