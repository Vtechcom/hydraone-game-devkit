import { addressToBech32, type BridgeMessage, type Utxo } from '@hydraone-sdk/core';
import {
  createHost,
  HOST_ERROR_CODES,
  HostRpcError,
  type HostCip30Api,
  type HostWalletAdapter,
} from '@hydraone-sdk/host';
import { detectWallets, enableWallet, toHostCip30Api, type Cip30Api } from './cip30.js';
import { createMessageLog } from './log.js';
import type { Asset, PageConfig, TxSummary } from './protocol.js';
import { tapHostWindow } from './tap.js';
import { byId, confirmSigning, el, formatAda } from './ui.js';

const POLL_MS = 3000;
/** A busy extension can fail a poll; this many failures in a row go back to the test wallet. */
const MAX_POLL_FAILURES = 3;

async function api<T>(path: string, body: unknown = {}): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = (await response.json()) as T & { error?: { message: string } };
  if (!response.ok) throw new Error(json.error?.message ?? `Request failed (${response.status})`);
  return json;
}

const config = await api<PageConfig>('/api/config');
const gameOrigin = new URL(config.gameUrl).origin;
const log = createMessageLog(config.walletPermissions);

/** Remembered per tab, so two tabs can play as two players. */
const WALLET_KEY = 'hydraone:test-wallet';
const remembered = sessionStorage.getItem(WALLET_KEY);
let testWallet =
  config.testWallets.find(({ name }) => name === remembered) ?? config.testWallets[0]!;

interface Extension {
  api: Cip30Api;
  info: { name: string; icon: string };
  address: string;
}
/** null while a test wallet is selected. */
let extension: Extension | null = null;
let pollFailures = 0;

const address = () => extension?.address ?? testWallet.address;

// --- Signing with the test wallet -------------------------------------------------------------

const declined = () =>
  new HostRpcError(HOST_ERROR_CODES.ERR_USER_REJECTED, 'The user declined the request');

const assetText = ({ unit, quantity }: Asset) =>
  unit === 'lovelace' ? formatAda(quantity) : `${quantity} × ${unit}`;

function describeOutputs(summary: TxSummary): Node[] {
  const rows: Node[] = summary.outputs.map((output) =>
    el(
      'div',
      output.own ? 'output own' : 'output',
      el('strong', 'amount', output.assets.map(assetText).join(' + ')),
      el('span', 'muted', output.own ? 'back to this wallet' : 'to'),
      el('code', '', output.address),
    ),
  );
  rows.push(el('p', 'muted', `Fee: ${formatAda(summary.fee)}`));
  if (summary.extras.length) {
    const names = summary.extras.join(', ');
    rows.push(el('p', 'error', `This transaction also contains: ${names}.`));
  }
  return rows;
}

async function signTx(cbor: string): Promise<string> {
  // The wallet that was selected when the game asked, whatever happens while the dialog is open.
  const { name } = testWallet;
  const summary = await api<TxSummary>('/api/tx/describe', { wallet: name, cbor });
  if (!config.autoApprove) {
    const title = `Sign transaction with ${name}`;
    if (!(await confirmSigning(title, describeOutputs(summary)))) throw declined();
  }
  const signed = { wallet: name, cbor };
  return (await api<{ witnessSet: string }>('/api/wallet/sign-tx', signed)).witnessSet;
}

async function signData(target: string, payloadHex: string): Promise<unknown> {
  const { name } = testWallet;
  if (!config.autoApprove) {
    const bytes = Uint8Array.from(payloadHex.match(/../g) ?? [], (byte) => parseInt(byte, 16));
    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      text = payloadHex;
    }
    const content = [el('p', 'muted', 'Message'), el('pre', 'message', text)];
    if (!(await confirmSigning(`Sign message with ${name}`, content))) throw declined();
  }
  return api('/api/wallet/sign-data', { wallet: name, address: target, payloadHex });
}

// --- Host -------------------------------------------------------------------------------------

/** The devkit is preprod only, so an extension on mainnet never signs or submits. */
async function preprod(cip30: Cip30Api): Promise<Cip30Api> {
  if ((await cip30.getNetworkId()) !== 0) {
    throw new HostRpcError(
      HOST_ERROR_CODES.ERR_RPC_FAILED,
      'The wallet is on mainnet. The dev host only supports preprod.',
    );
  }
  return cip30;
}

function extensionApi({ api: cip30, info }: Extension): HostCip30Api {
  return {
    ...toHostCip30Api(cip30, info),
    signTx: async (cbor, partialSign) => (await preprod(cip30)).signTx(cbor, partialSign),
    signData: async (target, payload) => (await preprod(cip30)).signData(target, payload),
    submitTx: async (cbor) => (await preprod(cip30)).submitTx(cbor),
  };
}

/**
 * On HydraOne these read L1, where a test wallet holds nothing. The game gets what it would get
 * there for an empty wallet, never the L2 funds.
 */
function emptyOnL1<T>(value: T): T {
  log.note('Test wallets hold no L1 funds. The L2 balance is in the Wallet panel.');
  return value;
}

const wallet: HostWalletAdapter = {
  isConnected: () => true,
  getChangeAddress: () => address(),
  getCip30Api: () => (extension ? extensionApi(extension) : null),
  isEmbedded: () => extension === null,
  getNetworkId: async () => (extension ? extension.api.getNetworkId() : 0),
  async fetchBalance() {
    if (!extension) return emptyOnL1([{ unit: 'lovelace', quantity: '0' }]);
    const balance = await extension.api.getBalance();
    return (await api<{ assets: Asset[] }>('/api/cip30/decode', { balance })).assets;
  },
  async fetchUtxos() {
    // The host turns an empty list into null for getUtxos and getCollateral, as on HydraOne.
    if (!extension) return emptyOnL1([]);
    const utxos = (await extension.api.getUtxos()) ?? [];
    return (await api<{ utxos: Utxo[] }>('/api/cip30/decode', { utxos })).utxos;
  },
  submitTx: () =>
    Promise.reject(
      new HostRpcError(
        HOST_ERROR_CODES.ERR_RPC_FAILED,
        emptyOnL1(
          'submitTx sends to L1, where the dev test wallet holds nothing. ' +
            'L2 transactions are sent by the game server.',
        ),
      ),
    ),
  signTx: (cbor) => signTx(cbor),
  signData: (target, payloadHex) => signData(target, payloadHex),
};

const host = createHost({
  wallet,
  allowedOrigins: [gameOrigin],
  allowSameOrigin: false,
  hostName: 'HydraOne Dev Host',
  embeddedWalletName: 'Dev test wallet',
  networkName: 'preprod',
  window: tapHostWindow(window, (message) => log.response(message)),
  logger: {
    warn: (...args: unknown[]) => log.warn(args.map(String).join(' ')),
    error: (...args: unknown[]) => log.warn(args.map(String).join(' ')),
  },
});

// --- Game frame -------------------------------------------------------------------------------

const stage = byId('stage');
let frame: HTMLIFrameElement | null = null;

window.addEventListener('message', (event) => {
  const message = event.data as BridgeMessage | null;
  if (!frame || event.source !== frame.contentWindow || event.origin !== gameOrigin) return;
  if (message?.source === 'hydra-client') log.request(message);
});

const narrowScreen = window.matchMedia('(max-width: 767px)');

function mountFrame() {
  frame = null;
  if (!config.layout.mobile && narrowScreen.matches) {
    stage.replaceChildren(el('p', 'notice', 'hydraone.json marks this game as desktop only.'));
    return;
  }
  const next = el('iframe', '');
  next.title = 'Game';
  next.setAttribute('sandbox', config.sandbox.join(' '));
  next.setAttribute('allow', config.allow.join('; '));
  // What HydraOne sends for games from external studios.
  next.referrerPolicy = 'no-referrer';
  const { aspect, minWidth } = config.layout;
  if (aspect !== 'fill') {
    const [width, height] = aspect.split(':').map(Number);
    next.style.aspectRatio = `${width} / ${height}`;
    next.style.width = `min(100cqw, calc(100cqh * ${width} / ${height}))`;
    next.style.height = 'auto';
  }
  if (minWidth) next.style.minWidth = `${minWidth}px`;
  next.src = config.gameUrl;
  frame = next;
  stage.replaceChildren(next);
}

// --- Wallet panel -----------------------------------------------------------------------------

const select = byId<HTMLSelectElement>('wallet-select');
const fundButton = byId<HTMLButtonElement>('fund');

/** Shows a wallet or funding failure; `null` clears it. CIP-30 errors carry their text in `info`. */
const showError = (error: unknown) => {
  const { info, message } = (error ?? {}) as { info?: string; message?: string };
  byId('error').textContent = error ? (info ?? message ?? JSON.stringify(error)) : '';
};

async function refreshBalance() {
  const target = address();
  try {
    const { lovelace } = await api<{ lovelace: string }>('/api/balance', { address: target });
    if (target !== address()) return;
    byId('balance').textContent = formatAda(lovelace);
    byId('balance-error').textContent = '';
  } catch (error) {
    if (target !== address()) return;
    byId('balance').textContent = '—';
    byId('balance-error').textContent = (error as Error).message;
  }
}

const testOption = ({ name }: { name: string }) => `test:${name}`;

/** Switches the tab to an extension wallet, or to a test wallet when `next` is null. */
async function use(next: Extension | null, nextTest = testWallet) {
  const previous = address();
  extension = next;
  testWallet = nextTest;
  pollFailures = 0;
  if (!next) {
    select.value = testOption(testWallet);
    sessionStorage.setItem(WALLET_KEY, testWallet.name);
  }
  byId('address').textContent = address();
  byId('balance').textContent = '…';
  await host.handleAddressChange(address(), previous);
  await refreshBalance();
}

async function connect(key: string) {
  const cip30 = await enableWallet(key);
  await preprod(cip30);
  const entry = window.cardano![key]!;
  await use({
    api: cip30,
    info: { name: entry.name, icon: entry.icon },
    address: addressToBech32(await cip30.getChangeAddress()),
  });
}

select.addEventListener('change', () => {
  showError(null);
  const [kind, ...rest] = select.value.split(':');
  const id = rest.join(':');
  const next =
    kind === 'ext'
      ? () => connect(id)
      : () => use(null, config.testWallets.find(({ name }) => name === id));
  select.disabled = true;
  next()
    .catch(async (error: unknown) => {
      showError(error);
      await use(null);
    })
    .finally(() => (select.disabled = false));
});

fundButton.hidden = !config.canFund;
fundButton.addEventListener('click', () => {
  showError(null);
  fundButton.disabled = true;
  api('/api/fund', { address: address() })
    .then(refreshBalance)
    .catch(showError)
    .finally(() => (fundButton.disabled = false));
});

/** CIP-30 has no change events, so extension account and network switches are polled. */
async function poll() {
  const current = extension;
  try {
    if (current) {
      const next = addressToBech32(await (await preprod(current.api)).getChangeAddress());
      pollFailures = 0;
      if (extension === current && next !== current.address) {
        await use({ ...current, address: next });
      }
    }
    await refreshBalance();
  } catch (error) {
    if (extension === current && ++pollFailures >= MAX_POLL_FAILURES) {
      showError(error);
      await use(null);
    }
  }
  setTimeout(() => void poll(), POLL_MS);
}

// --- Start ------------------------------------------------------------------------------------

for (const wallet of config.testWallets) {
  select.add(new Option(`Test wallet · ${wallet.name}`, testOption(wallet)));
}
select.value = testOption(testWallet);
byId('address').textContent = address();
byId('game-url').textContent = config.gameUrl;
byId('permissions').textContent = config.walletPermissions.join(', ') || 'none';
byId('auto-approve').hidden = !config.autoApprove;
byId('reload').addEventListener('click', mountFrame);
narrowScreen.addEventListener('change', mountFrame);

// The host must listen before the game sends its handshake.
host.start();
mountFrame();
void poll();

for (const { key, name } of await detectWallets()) {
  select.add(new Option(name, `ext:${key}`));
}
