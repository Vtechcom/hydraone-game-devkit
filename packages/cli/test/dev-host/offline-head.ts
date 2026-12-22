import { readFile } from 'node:fs/promises';
import { CardanoWASM } from '@hydra-sdk/cardano-wasm';
import { buildTx, createTestWallet } from './test-wallet.js';

/*
 * Just enough of a running offline head to hand real functions to the dev host:
 * balances and funding over the node's HTTP API. Set by the environment:
 * HYDRA_NODE_URL, HYDRA_NODE_TOKEN and NODE_CARDANO_SK (path to the node's signing key).
 */
const { HYDRA_NODE_URL, HYDRA_NODE_TOKEN, NODE_CARDANO_SK } = process.env;

export const headConfigured = Boolean(HYDRA_NODE_URL && HYDRA_NODE_TOKEN && NODE_CARDANO_SK);

interface UtxoJson {
  address: string;
  value: { lovelace: number };
}

async function node<T>(path: string, body?: unknown): Promise<T> {
  // The URL and token are never part of an error message.
  const response = await fetch(`${HYDRA_NODE_URL!.replace(/^ws/, 'http')}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'x-api-key': HYDRA_NODE_TOKEN!, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new Error(`Node request ${path} failed with ${response.status}`);
  return (await response.json()) as T;
}

export async function utxosOf(address: string) {
  const snapshot = await node<Record<string, UtxoJson>>('/snapshot/utxo');
  return Object.entries(snapshot)
    .filter(([, utxo]) => utxo.address === address)
    .map(([ref, utxo]) => {
      const [txHash, index] = ref.split('#');
      return { txHash: txHash!, index: Number(index), lovelace: BigInt(utxo.value.lovelace) };
    });
}

export async function getBalance(address: string): Promise<bigint> {
  return (await utxosOf(address)).reduce((total, utxo) => total + utxo.lovelace, 0n);
}

/** Submits a signed transaction and waits until a confirmed snapshot holds its outputs. */
export async function submit(signedTx: string): Promise<void> {
  const txId = CardanoWASM.FixedTransaction.from_hex(signedTx).transaction_hash().to_hex();
  await node('/transaction', {
    type: 'Witnessed Tx ConwayEra',
    description: '',
    cborHex: signedTx,
    txId,
  });
  for (let attempt = 0; attempt < 100; attempt++) {
    const snapshot = await node<Record<string, unknown>>('/snapshot/utxo');
    if (Object.keys(snapshot).some((ref) => ref.startsWith(txId))) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('The transaction did not appear in a confirmed snapshot');
}

/** Sends test ADA from the node's address. */
export async function fund(address: string, lovelace: bigint): Promise<void> {
  const envelope = JSON.parse(await readFile(NODE_CARDANO_SK!, 'utf8')) as { cborHex: string };
  // A text envelope wraps the 32 key bytes in a CBOR byte string (prefix 5820).
  const key = CardanoWASM.PrivateKey.from_normal_bytes(
    Buffer.from(envelope.cborHex.slice(4), 'hex'),
  );
  const source = createTestWallet(key).address;
  const [input] = (await utxosOf(source)).sort((a, b) => (a.lovelace < b.lovelace ? 1 : -1));
  if (!input) throw new Error('The node has no funds on this head');

  const tx = CardanoWASM.FixedTransaction.from_hex(
    buildTx(
      [
        { address, lovelace: lovelace.toString() },
        { address: source, lovelace: (input.lovelace - lovelace).toString() },
      ],
      input,
    ),
  );
  tx.sign_and_add_vkey_signature(key);
  await submit(tx.to_hex());
}
