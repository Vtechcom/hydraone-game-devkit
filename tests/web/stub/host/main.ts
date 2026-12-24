// A stand-in for the HydraOne host with a fake wallet. Its signatures are not
// real: it only works with the stub API.
//
// Change behaviour from the console: __wallet.signTx = 'reject'
// Disconnect the wallet: __host.notify('WALLET_DISCONNECTED')
import { addressToBech32 } from '@hydraone-sdk/core';
import { createHost, HostRpcError } from '@hydraone-sdk/host';

declare const __GAME_URL__: string;

const query = new URLSearchParams(location.search);
const wallet = {
  signData: query.get('signData') ?? 'approve',
  signTx: query.get('signTx') ?? 'approve',
  network: Number(query.get('network') ?? 0),
};

// A testnet enterprise address made of placeholder bytes.
const address = addressToBech32(`60${'11'.repeat(28)}`);
const witnessSet = `a100818258${'20'}${'22'.repeat(32)}5840${'33'.repeat(64)}`;

async function prompt(behaviour: string): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 400));
  if (behaviour === 'reject') throw new HostRpcError('ERR_USER_REJECTED', 'The user rejected the request.');
  if (behaviour === 'hang') await new Promise(() => {});
}

const frame = document.querySelector<HTMLIFrameElement>('#game')!;
const host = createHost({
  wallet: {
    isConnected: () => true,
    getChangeAddress: () => address,
    getCip30Api: () => null,
    isEmbedded: () => true,
    getNetworkId: () => Promise.resolve(wallet.network),
    fetchBalance: () => Promise.resolve([]),
    fetchUtxos: () => Promise.resolve([]),
    submitTx: () => Promise.resolve(null),
    async signTx() {
      await prompt(wallet.signTx);
      return witnessSet;
    },
    async signData() {
      await prompt(wallet.signData);
      return { signature: 'aa', key: 'bb' };
    },
  },
  allowedOrigins: [new URL(__GAME_URL__).origin],
});
host.start();
Object.assign(window, { __wallet: wallet, __host: host });
frame.src = __GAME_URL__;
