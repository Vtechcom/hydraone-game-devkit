import type { BridgeMessage } from '@hydraone-sdk/core';
import { byId, el } from './ui.js';

/** The `walletPermissions` name each wallet request needs. Other requests need none. */
const PERMISSION_FOR: Record<string, string> = {
  GET_USED_ADDRESSES: 'getAddress',
  GET_UNUSED_ADDRESSES: 'getAddress',
  GET_REWARD_ADDRESSES: 'getAddress',
  GET_CHANGE_ADDRESS: 'getAddress',
  GET_NETWORK_ID: 'getNetwork',
  GET_BALANCE: 'getUtxos',
  GET_UTXOS: 'getUtxos',
  GET_COLLATERAL: 'getUtxos',
  SIGN_DATA: 'signData',
  SIGN_TX: 'signTx',
  SUBMIT_TX: 'submitTx',
};

const MAX_ENTRIES = 200;
const ARROWS: Record<string, string> = { in: '←', warning: '!', note: 'i' };

export interface MessageLog {
  request(message: BridgeMessage): void;
  response(message: BridgeMessage): void;
  warn(text: string): void;
  /** Adds an explanation once per page. */
  note(text: string): void;
}

export function createMessageLog(declared: string[]): MessageLog {
  const list = byId('log');
  const warnings = byId('warnings');
  const undeclared = new Set<string>();
  const requestTypes = new Map<string, string>();
  const noted = new Set<string>();

  function add(kind: string, label: string, detail?: unknown) {
    const summary = el(
      'summary',
      '',
      el('span', 'arrow', ARROWS[kind] ?? '→'),
      el('span', 'type', label),
      el('time', '', new Date().toLocaleTimeString([], { hour12: false })),
    );
    const entry = el('details', `entry ${kind}`, summary);
    if (detail !== undefined) entry.append(el('pre', '', JSON.stringify(detail, null, 2)));
    list.prepend(el('li', '', entry));
    while (list.children.length > MAX_ENTRIES) list.lastElementChild?.remove();
  }

  return {
    request(message) {
      requestTypes.set(message.id, message.type);
      add('in', message.type, message.payload);

      const permission = PERMISSION_FOR[message.type];
      if (!permission || declared.includes(permission) || undeclared.has(permission)) return;
      undeclared.add(permission);
      const text = `The game used "${permission}" (${message.type}) but hydraone.json does not declare it in walletPermissions.`;
      warnings.append(el('li', '', text));
      add('warning', text);
    },
    response(message) {
      const payload = message.payload as
        { requestId?: string; error?: unknown; result?: unknown } | undefined;
      const requestType = payload?.requestId ? requestTypes.get(payload.requestId) : undefined;
      if (payload?.requestId) requestTypes.delete(payload.requestId);
      const failed = message.type === 'RPC_ERROR';
      add(
        failed ? 'out error' : 'out',
        requestType ? `${message.type} · ${requestType}` : message.type,
        failed ? payload?.error : (payload?.result ?? message.payload),
      );
    },
    warn(text) {
      add('warning', text);
    },
    note(text) {
      if (noted.has(text)) return;
      noted.add(text);
      add('note', text);
    },
  };
}
