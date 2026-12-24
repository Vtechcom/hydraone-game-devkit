import { firstValidAddress, HydraBridgeError, WalletBridgeClient } from '@hydraone-sdk/core';

export interface Wallet {
  address: string;
  signData: (payloadHex: string) => Promise<{ signature: string; key: string }>;
  /** Returns the transaction with this wallet's witnesses added. */
  signTx: (txCbor: string) => Promise<string>;
  destroy: () => void;
}

export type WalletProblem = 'notInHost' | 'noHost' | 'noWallet' | 'wrongNetwork' | 'signRejected' | 'signFailed';

export class WrongNetworkError extends Error {}
/** The handshake got no answer: no HydraOne page around the game, or its origin is not allowed. */
export class NoHostError extends Error {}

const HANDSHAKE_TIMEOUT_MS = 8000;
const TESTNET_ID = 0;
/** The page around the game may need about 8 seconds to restore the player's wallet. */
export const WALLET_PATIENCE_MS = 10_000;
/** How often the host is asked for the wallet, at first and after that. */
const ASK_MS = 1000;
const ASK_LATE_MS = 5000;

/** What happens while the host has no wallet. */
export interface WalletWait {
  /** The host answered, and has no wallet yet. */
  waiting: () => void;
  /** It still has none after longer than restoring one takes. The wait goes on. */
  late: () => void;
  /** Ends the wait. */
  signal: AbortSignal;
}

/** True when no page frames the game, so there is no HydraOne to reach. The SDK asks the same. */
export const outsideHydraOne = (): boolean => window.self === window.top;

/** True when the page comes from this machine, so whoever reads it is building the game. */
export const servedFromThisMachine = (): boolean =>
  /^(localhost|127(\.\d+){3}|\[::1\])$/.test(window.location.hostname);

export const errorCode = (error: unknown): string | null => (error instanceof HydraBridgeError ? error.code : null);

export function walletProblem(error: unknown): WalletProblem {
  if (error instanceof WrongNetworkError) return 'wrongNetwork';
  if (error instanceof NoHostError) return 'noHost';
  switch (errorCode(error)) {
    case 'ERR_NOT_IN_IFRAME':
      return 'notInHost';
    case 'ERR_WALLET_NOT_CONNECTED':
      return 'noWallet';
    case 'ERR_USER_REJECTED':
      return 'signRejected';
    default:
      return 'signFailed';
  }
}

/** What waitForWallet uses of the SDK's client. */
export type AskedHost = Pick<WalletBridgeClient, 'getNetworkId' | 'getChangeAddress' | 'on'>;

/**
 * The address of the wallet, as soon as the host has one. A host says so with ACCOUNT_CHANGED; it is
 * asked again as well, so that one which says nothing is noticed too.
 */
export async function waitForWallet(client: AskedHost, { waiting, late, signal }: WalletWait): Promise<string> {
  let wake = () => {};
  const unsubscribe = client.on('ACCOUNT_CHANGED', () => wake());
  const abort = () => wake();
  signal.addEventListener('abort', abort);
  let lateAt: number | undefined;
  let saidLate = false;
  try {
    for (;;) {
      signal.throwIfAborted();
      // Made before asking, so that a wallet announced meanwhile is not missed.
      const woken = new Promise<void>((resolve) => (wake = resolve));
      try {
        if ((await client.getNetworkId()) !== TESTNET_ID) throw new WrongNetworkError();
        const address = await client.getChangeAddress();
        signal.throwIfAborted();
        return address;
      } catch (error) {
        if (errorCode(error) !== 'ERR_WALLET_NOT_CONNECTED') throw error;
      }
      signal.throwIfAborted();
      if (lateAt === undefined) {
        lateAt = Date.now() + WALLET_PATIENCE_MS;
        waiting();
      }
      const isLate = Date.now() >= lateAt;
      if (isLate && !saidLate) {
        saidLate = true;
        late();
      }
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([woken, new Promise((resolve) => (timer = setTimeout(resolve, isLate ? ASK_LATE_MS : ASK_MS)))]);
      clearTimeout(timer);
    }
  } finally {
    unsubscribe();
    signal.removeEventListener('abort', abort);
  }
}

/**
 * Calls `onChange` when the player's wallet is no longer the one at `address`. A host that restores a
 * wallet late announces the network and the account the game may already have: that changes nothing.
 * The address it announces need not be the one it answers with, so another one is asked about.
 */
export function watchWallet(
  client: Pick<WalletBridgeClient, 'on' | 'getChangeAddress'>,
  address: string,
  onChange: () => void,
): void {
  client.on('ACCOUNT_CHANGED', (accounts: unknown) => {
    if (firstValidAddress(accounts) === address) return;
    void client
      .getChangeAddress()
      .catch(() => null)
      .then((now) => {
        if (now !== address) onChange();
      });
  });
  client.on('NETWORK_CHANGED', (network: unknown) => {
    if (network !== TESTNET_ID) onChange();
  });
  client.on('WALLET_DISCONNECTED', onChange);
}

/**
 * Connects to the wallet of the HydraOne host, waiting for it while the host has none. `onChange` runs
 * when the player's wallet changes.
 */
export async function connectWallet(hostOrigins: string[], onChange: () => void, wait: WalletWait): Promise<Wallet> {
  const client = new WalletBridgeClient({ hostOrigin: hostOrigins, handshakeTimeoutMs: HANDSHAKE_TIMEOUT_MS });
  try {
    await client.init().catch((error: unknown) => {
      throw errorCode(error) === 'ERR_TIMEOUT' ? new NoHostError() : error;
    });
    // The client has no address yet, so these errors are about the wallet, not the handshake.
    const address = await waitForWallet(client, wait);
    // A question that destroy() cuts off must not be taken for a wallet that left.
    let destroyed = false;
    watchWallet(client, address, () => {
      if (!destroyed) onChange();
    });
    return {
      address,
      signData: (payloadHex) => client.signData(address, payloadHex),
      signTx: (txCbor) => client.signTx(txCbor, { partialSign: true, mergeWitnesses: true }),
      destroy: () => {
        destroyed = true;
        client.destroy();
      },
    };
  } catch (error) {
    client.destroy();
    throw error;
  }
}
