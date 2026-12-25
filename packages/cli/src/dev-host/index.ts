import type { AddressInfo } from 'node:net';
import { DEFAULT_DEV_HOST_PORT } from '../env.js';
import type { DevWallet } from '../hydra/types.js';
import type { StandInBatcher } from '../stand-in-batcher/index.js';
import type { DevHostManifest } from './manifest.js';
import { createDevHostServer } from './server.js';

export { loadManifest, type DevHostManifest } from './manifest.js';

export { DEFAULT_DEV_HOST_PORT };

/** A player test wallet. Its key stays in this process. */
export interface NamedDevWallet {
  /** Shown in the wallet list, such as `player` or `player2`. */
  name: string;
  wallet: DevWallet;
}

export interface DevHostOptions {
  /** From `hydraone.json`, see `loadManifest`. */
  manifest: DevHostManifest;
  /** URL of the running game. It must be on another origin than the dev host. */
  gameUrl: string;
  /** At least one. Each browser tab picks its own; the first is the default. */
  wallets: NamedDevWallet[];
  /** L2 balance of an address, in lovelace. */
  getBalance: (address: string) => Promise<bigint>;
  /** Sends test ADA to an address. Pass it only when the head is offline. */
  fund?: ((address: string) => Promise<unknown>) | undefined;
  /** The stand-in deposit service, to be controlled from the page. */
  batcher?: StandInBatcher | undefined;
  /** Sign without asking, so agents can test on their own. */
  autoApprove?: boolean | undefined;
  /** Default 4400. 0 picks a free port. */
  port?: number | undefined;
}

export interface DevHost {
  /** The page to open. */
  url: string;
  /** Every origin the page can be opened on: what the game must allow as its host. */
  origins: string[];
  close(): Promise<void>;
}

/** Starts the local page that stands in for HydraOne. Listens on 127.0.0.1 only. */
export async function startDevHost(options: DevHostOptions): Promise<DevHost> {
  const { manifest, getBalance, fund, batcher, autoApprove = false } = options;
  const wallets = new Map(options.wallets.map(({ name, wallet }) => [name, wallet]));
  if (wallets.size === 0 || wallets.size !== options.wallets.length) {
    throw new Error('Pass at least one test wallet, each with its own name.');
  }
  const game = new URL(options.gameUrl);
  if (game.protocol !== 'http:' && game.protocol !== 'https:') {
    throw new Error(`The game URL must use http or https, got "${game.protocol}//".`);
  }
  for (const [name, wallet] of wallets) {
    if (!wallet.address.startsWith('addr_test1')) {
      throw new Error(`"${name}" is not a testnet wallet. The devkit only supports preprod.`);
    }
  }

  const server = await createDevHostServer({
    config: {
      ...manifest,
      gameUrl: game.href,
      testWallets: [...wallets].map(([name, { address }]) => ({ name, address })),
      autoApprove,
      canFund: fund !== undefined,
      batcher: batcher !== undefined,
    },
    wallets,
    getBalance,
    fund,
    batcher,
  });
  const close = () =>
    new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });

  const requested = options.port ?? DEFAULT_DEV_HOST_PORT;
  await new Promise<void>((resolve, reject) => {
    server.once('error', (error: NodeJS.ErrnoException) => {
      reject(
        error.code === 'EADDRINUSE'
          ? new Error(`Port ${requested} is already in use. Stop the process using it and retry.`)
          : error,
      );
    });
    server.listen(requested, '127.0.0.1', resolve);
  });

  const { port } = server.address() as AddressInfo;
  const origins = [`http://localhost:${port}`, `http://127.0.0.1:${port}`];
  // A same-origin frame could reach into the page and its signing API.
  if (origins.includes(game.origin)) {
    await close();
    throw new Error(`The game must run on another origin than the dev host (${game.origin}).`);
  }
  return { url: origins[0]!, origins, close };
}
