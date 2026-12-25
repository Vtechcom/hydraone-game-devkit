import type { BridgeMessage } from '@hydraone-sdk/core';
import { createHost, HOST_ERROR_CODES, HostRpcError, type HostWalletAdapter } from '@hydraone-sdk/host';
import { createMessageLog } from './log.js';
import type { Asset, PageConfig, TxSummary } from './protocol.js';
import { tapHostWindow } from './tap.js';
import { byId, confirmSigning, el, formatAda } from './ui.js';

const POLL_MS = 3000;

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

const address = () => testWallet.address;

/**
 * "?wallet-after=8" stands in for HydraOne still restoring the player's wallet: for that many seconds
 * after the game is loaded, the host has none.
 */
const walletAfterMs = Number(new URLSearchParams(location.search).get('wallet-after') ?? 0) * 1000 || 0;
let walletConnected = walletAfterMs <= 0;
let walletArrival: number | undefined;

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

/**
 * On HydraOne these read L1, where a test wallet holds nothing. The game gets what it would get
 * there for an empty wallet, never the L2 funds.
 */
function emptyOnL1<T>(value: T): T {
  log.note('Test wallets hold no L1 funds. The L2 balance is in the Wallet panel.');
  return value;
}

/** The test wallet stands in for HydraOne's embedded wallet, the only one players use. */
const wallet: HostWalletAdapter = {
  isConnected: () => walletConnected,
  getChangeAddress: () => (walletConnected ? address() : null),
  getCip30Api: () => null,
  isEmbedded: () => true,
  getNetworkId: () => Promise.resolve(0),
  fetchBalance: () => Promise.resolve(emptyOnL1([{ unit: 'lovelace', quantity: '0' }])),
  // The host turns an empty list into null for getUtxos and getCollateral, as on HydraOne.
  fetchUtxos: () => Promise.resolve(emptyOnL1([])),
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
  if (walletAfterMs > 0) restoreWalletLater();
}

/** The host has no wallet for a while, then says that it has one, as HydraOne does. */
function restoreWalletLater() {
  clearTimeout(walletArrival);
  walletConnected = false;
  walletArrival = window.setTimeout(() => {
    walletConnected = true;
    void host.handleAddressChange(address(), null);
  }, walletAfterMs);
}

// --- Wallet panel -----------------------------------------------------------------------------

const select = byId<HTMLSelectElement>('wallet-select');
const fundButton = byId<HTMLButtonElement>('fund');

/** Shows a funding failure; `null` clears it. */
const showError = (error: unknown) => {
  byId('error').textContent = error ? (error as Error).message : '';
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

/** Switches the tab to another test wallet. */
async function use(next: (typeof config.testWallets)[number]) {
  const previous = address();
  testWallet = next;
  sessionStorage.setItem(WALLET_KEY, testWallet.name);
  byId('address').textContent = address();
  byId('balance').textContent = '…';
  if (walletConnected) await host.handleAddressChange(address(), previous);
  await refreshBalance();
}

select.addEventListener('change', () => {
  showError(null);
  select.disabled = true;
  use(config.testWallets.find(({ name }) => name === select.value)!)
    .catch(showError)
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

// --- Stand-in deposit service ----------------------------------------------------------------

byId('batcher').hidden = !config.batcher;
const tell = (changes: Record<string, unknown>) => void api('/api/batcher', changes).catch(showError);
for (const id of ['paused', 'slow', 'gameOff'] as const) {
  const box = byId<HTMLInputElement>(`batcher-${id}`);
  box.addEventListener('change', () => tell({ [id]: box.checked }));
}
const deposits = byId<HTMLSelectElement>('batcher-deposits');
deposits.addEventListener('change', () => tell({ deposits: deposits.value }));
byId('batcher-cancel').addEventListener('click', () => void api('/api/batcher/cancel').catch(showError));
// The page may be a second one, or reloaded: it shows what the service is set to.
if (config.batcher) {
  void api<{ paused: boolean; slow: boolean; gameOff: boolean; deposits: string }>('/api/batcher').then((controls) => {
    byId<HTMLInputElement>('batcher-gameOff').checked = controls.gameOff;
    byId<HTMLInputElement>('batcher-paused').checked = controls.paused;
    byId<HTMLInputElement>('batcher-slow').checked = controls.slow;
    deposits.value = controls.deposits;
  });
}

async function poll() {
  await refreshBalance();
  setTimeout(() => void poll(), POLL_MS);
}

// --- Start ------------------------------------------------------------------------------------

for (const { name } of config.testWallets) {
  select.add(new Option(`Test wallet · ${name}`, name));
}
select.value = testWallet.name;
byId('address').textContent = address();
byId('game-url').textContent = config.gameUrl;
byId('permissions').textContent = config.walletPermissions.join(', ') || 'none';
byId('auto-approve').hidden = !config.autoApprove;
byId('portal-warnings').replaceChildren(...(config.warnings ?? []).map((warning) => el('li', '', warning)));
byId('portal').hidden = !config.warnings?.length;
byId('reload').addEventListener('click', mountFrame);
narrowScreen.addEventListener('change', mountFrame);

// The host must listen before the game sends its handshake.
host.start();
mountFrame();
void poll();
