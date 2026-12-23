import { HydraBridgeError, WalletBridgeClient } from '@hydraone-sdk/core';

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

/** Connects to the wallet of the HydraOne host. `onChange` runs when the player's wallet changes. */
export async function connectWallet(hostOrigins: string[], onChange: () => void): Promise<Wallet> {
  const client = new WalletBridgeClient({ hostOrigin: hostOrigins, handshakeTimeoutMs: HANDSHAKE_TIMEOUT_MS });
  try {
    await client.init().catch((error: unknown) => {
      throw errorCode(error) === 'ERR_TIMEOUT' ? new NoHostError() : error;
    });
    // The client has no address yet, so these errors are about the wallet, not the handshake.
    if ((await client.getNetworkId()) !== TESTNET_ID) throw new WrongNetworkError();
    const address = await client.getChangeAddress();
    for (const event of ['ACCOUNT_CHANGED', 'NETWORK_CHANGED', 'WALLET_DISCONNECTED']) client.on(event, onChange);
    return {
      address,
      signData: (payloadHex) => client.signData(address, payloadHex),
      signTx: (txCbor) => client.signTx(txCbor, { partialSign: true, mergeWitnesses: true }),
      destroy: () => client.destroy(),
    };
  } catch (error) {
    client.destroy();
    throw error;
  }
}
