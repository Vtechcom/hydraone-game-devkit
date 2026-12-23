// The head a user opened in their own Hexcore. Nothing here starts, stops or signs in to a Hexcore:
// it asks the node with the access token, and reads one key file of an offline head.
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import { CliError } from '../cli.js';
import { OFFLINE_HEAD_ID } from '../hydra/node.js';
import { loadNodeWallet } from '../hydra/store.js';
import type { HeadConnection } from '../hydra/types.js';
import { HEXCORE_START } from './config.js';
import { openProject, readConnection, writeConnection } from './project.js';

const HOW_TO_COPY =
  'In Hexcore, open your head and press "Connect your app" (or "Console" on the node, then the "Connect" ' +
  'tab). Press "Create token", copy the address under "WebSocket URL", then run "hydraone head connect" again.';

const REQUEST_TIMEOUT_MS = 5_000;
/** A node reports an open head a few seconds before it lists the starting funds. */
const FUNDS_TIMEOUT_MS = 15_000;

/** A node of a head as the user's Hexcore serves it, with the access token taken off the URL. */
export interface NodeAddress {
  nodeUrl: string;
  nodeToken: string;
  headId: number;
  nodeIndex: number;
}

/** What a node says about its head, or why it says nothing. */
type NodeState = { answer: 'head'; tag: string; headId?: string } | { answer: 'refused' } | { answer: 'none' };

export interface Connected {
  headId: number;
  nodeUrl: string;
  connectionFile: string;
  utxoCount: number;
  lovelace: bigint;
  /** The project had a head made by "head up" before, which may still be running. */
  replacedAutomaticHead: boolean;
}

/** Reads the URL copied from Hexcore. No message quotes it: it holds the token. */
export function parseNodeUrl(text: string): NodeAddress {
  // Copied from a code sample, the URL comes with its quotes.
  const value = text.trim().replace(/^["'`]+|["'`,;]+$/g, '');
  const url = URL.canParse(value) ? new URL(value) : undefined;
  if (!url || (url.protocol !== 'ws:' && url.protocol !== 'wss:')) {
    throw new CliError('That is not the address of a head: it starts with "ws://".', HOW_TO_COPY);
  }
  const host = url.hostname;
  if (host !== 'localhost' && host !== '[::1]' && !/^127(\.\d{1,3}){3}$/.test(host)) {
    throw new CliError(
      'That address points to another computer. hydraone only connects to a head on this one.',
      'Open Hexcore on this computer, at http://localhost:4000, and copy the address from there.',
    );
  }
  const path = /^\/api\/heads\/([1-9]\d*)\/nodes\/(\d+)\/socket\/?$/.exec(url.pathname);
  if (!path || url.username || url.password) {
    throw new CliError('That is not the address of a node in Hexcore.', HOW_TO_COPY);
  }
  const token = url.searchParams.get('X-Api-Key');
  if (!token || token === 'YOUR_ACCESS_TOKEN') {
    throw new CliError(
      'The address has no access token yet.',
      'In Hexcore, press "Connect your app" on your head, then "Create token", and copy the address again: ' +
        'it now holds the token, which is shown only once. Then run "hydraone head connect" again.',
    );
  }
  if (!/^hxn_[\w-]+$/.test(token)) {
    throw new CliError('The token in that address is not a Hexcore access token.', HOW_TO_COPY);
  }
  const headId = Number(path[1]);
  const nodeIndex = Number(path[2]);
  // "localhost" can mean ::1 first, where a Hexcore started on 127.0.0.1 does not listen.
  const address = `${host === 'localhost' ? '127.0.0.1' : host}${url.port ? `:${url.port}` : ''}`;
  const nodeUrl = `${url.protocol}//${address}/api/heads/${headId}/nodes/${nodeIndex}/socket`;
  return { nodeUrl, nodeToken: token, headId, nodeIndex };
}

/** Throws unless the node answers to the token with an open offline head. */
export async function requireOpenOfflineHead(node: Pick<HeadConnection, 'nodeUrl' | 'nodeToken'>): Promise<void> {
  const state = await readNodeState(node);
  if (state.answer === 'none') {
    throw new CliError(
      'Your head is not answering.',
      `Start Hexcore in its own terminal ("${HEXCORE_START}"), open the head and press "Start". ` +
        'Then run the command again.',
    );
  }
  if (state.answer === 'refused') {
    throw new CliError(
      'Hexcore refused the access token: it is wrong, was revoked, or the head was deleted.',
      'In Hexcore, press "Connect your app" on your head and create a new token, then run "hydraone head connect".',
    );
  }
  if (state.tag !== 'Open') {
    throw new CliError(
      `The head is not open yet (it reports "${state.tag}").`,
      'In Hexcore, wait until the head shows "Open", then run the command again.',
    );
  }
  if (!state.headId?.startsWith(OFFLINE_HEAD_ID)) {
    throw new CliError(
      'This head is not an offline head. hydraone only connects to offline heads, which hold test money only.',
      'In Hexcore, create a head with "Try it on this machine" (2.0.0: chain backend "Offline"), then run ' +
        '"hydraone head connect" with its address.',
    );
  }
}

/**
 * Connects the project to the head at `node`. The key file of the node is opened only after the
 * head has proven to be offline, and is only read.
 */
export async function connectHead(directory: string, node: NodeAddress, hexcoreHome: string): Promise<Connected> {
  const project = await openProject(directory);
  await requireOpenOfflineHead(node);
  const funds = await readFunds(node);
  if (funds.length === 0) {
    throw new CliError(
      'The head is open but holds no money, so there would be no test ADA to hand out.',
      'In Hexcore, press "Stop", then "Reset", then "Start" on the head, and run "hydraone head connect" again.',
    );
  }

  const keyFile = join(resolve(hexcoreHome), 'heads', `head-${node.headId}`, 'keys', `n${node.nodeIndex}.cardano.sk`);
  const elsewhere =
    'If your Hexcore keeps its data in another folder, run "hydraone head connect --hexcore-home <folder>": ' +
    'it is the folder that holds "heads", by default ~/.hexcore.';
  const connection: HeadConnection = {
    headId: node.headId,
    nodeUrl: node.nodeUrl,
    nodeToken: node.nodeToken,
    nodeSigningKeyPath: keyFile,
    managedBy: 'user',
  };
  const wallet = await loadNodeWallet(connection).catch(() => {
    // The cause is left out: nothing about the content of a key file may be printed.
    throw new CliError(`Could not read the key of this head's node at ${keyFile}.`, elsewhere);
  });
  const own = funds.filter((output) => output.address === wallet.address);
  const lovelace = own.reduce((sum, output) => sum + BigInt(output.value.lovelace), 0n);
  if (lovelace === 0n) {
    throw new CliError(
      `The key at ${keyFile} is not the one that holds the money of this head.`,
      `${elsewhere} If you gave the head your own starting funds, create a head with the default ones.`,
    );
  }

  const previous = await readConnection(project).catch(() => undefined);
  await writeConnection(project, connection);
  return {
    headId: node.headId,
    nodeUrl: node.nodeUrl,
    connectionFile: project.headFile,
    utxoCount: own.length,
    lovelace,
    replacedAutomaticHead: previous !== undefined && previous.managedBy !== 'user',
  };
}

export async function readNodeState(node: Pick<HeadConnection, 'nodeUrl' | 'nodeToken'>): Promise<NodeState> {
  const response = await ask(node, '/head');
  if (response?.status === 401) return { answer: 'refused' };
  const body = (response?.ok ? await response.json().catch(() => undefined) : undefined) as
    | { tag?: unknown; contents?: { headId?: unknown } }
    | undefined;
  if (typeof body?.tag !== 'string') return { answer: 'none' };
  const headId = body.contents?.headId;
  return { answer: 'head', tag: body.tag, ...(typeof headId === 'string' ? { headId } : {}) };
}

interface Output {
  address: string;
  value: { lovelace: number };
}

/** The outputs of the confirmed snapshot, waiting a moment for a head that has just opened. */
export async function readFunds(
  node: Pick<HeadConnection, 'nodeUrl' | 'nodeToken'>,
  timeoutMs = FUNDS_TIMEOUT_MS,
): Promise<Output[]> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const response = await ask(node, '/snapshot/utxo');
    const body = (response?.ok ? await response.json().catch(() => undefined) : undefined) as
      | Record<string, Output>
      | undefined;
    const outputs = Object.values(body ?? {});
    if (outputs.length > 0 || Date.now() >= deadline) return outputs;
    await sleep(300);
  }
}

async function ask(
  { nodeUrl, nodeToken }: Pick<HeadConnection, 'nodeUrl' | 'nodeToken'>,
  path: string,
): Promise<Response | undefined> {
  try {
    return await fetch(`${nodeUrl.replace(/^ws/, 'http')}${path}`, {
      headers: { 'x-api-key': nodeToken },
      // A redirect could carry the token to another computer.
      redirect: 'error',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    return undefined;
  }
}
