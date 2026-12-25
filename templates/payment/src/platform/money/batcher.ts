// The API of the batcher, called straight from the browser. It needs no token: what a player may do
// is decided by their signature and by the contract. Nothing it answers is trusted for signing;
// check.ts reads every transaction.

export type TransferStatus =
  | 'created'
  | 'submitted'
  | 'waiting'
  | 'batched'
  | 'done'
  | 'expired'
  | 'refundable'
  | 'refunded'
  | 'returned'
  | 'cancelled';

export interface Transfer {
  /** The player's own transaction: on L1 for a deposit, in the head for a withdrawal. */
  txId: string;
  kind: 'deposit' | 'withdrawal';
  status: TransferStatus;
  /** What reaches the head, or what leaves it. */
  amount: bigint;
  fee: bigint;
  /** A deposit on L1, `txHash#index`: what a refund takes back. */
  ref: string | null;
  /** When it was made, in ms. Missing if the batcher does not say. */
  createdAt?: number | undefined;
  /** When its status last changed, in ms: once the status is final, when it ended. */
  updatedAt?: number | undefined;
}

export interface BatcherInfo {
  network: string;
  headId: string;
  scriptAddress: string;
  batcher: string;
  operator: string;
  depositFee: bigint;
  minDeposit: bigint;
  maxDeposit: bigint;
  minWithdrawal: bigint;
  /** Estimates that follow the queue. */
  depositWaitSeconds: number;
  withdrawalWaitSeconds: number;
  paused: boolean;
}

export interface NewDeposit {
  txCbor: string;
  txId: string;
  amount: bigint;
  fee: bigint;
  total: bigint;
}

export interface NewTransaction {
  txCbor: string;
  txId: string;
}

/** `code` is the batcher's, or `NETWORK` when there was no usable answer. */
export class BatcherError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export interface Batcher {
  info(): Promise<BatcherInfo>;
  deposit(address: string, amount: bigint): Promise<NewDeposit>;
  withdraw(address: string, amount: bigint | 'all'): Promise<NewTransaction>;
  refund(ref: string): Promise<NewTransaction>;
  submit(txId: string, txCbor: string): Promise<void>;
  transfer(txId: string): Promise<Transfer>;
  transfers(address: string): Promise<Transfer[]>;
}

const TIMEOUT_MS = 20_000;

type Json = Record<string, unknown>;

const unusable = () => new BatcherError('NETWORK', 'No usable answer from the batcher.');

const text = (value: unknown): string => {
  if (typeof value !== 'string') throw unusable();
  return value;
};

/** Lovelace travels as a string of digits, never as a number. */
const lovelace = (value: unknown): bigint => {
  const digits = text(value);
  if (!/^\d{1,19}$/.test(digits)) throw unusable();
  return BigInt(digits);
};

const count = (value: unknown): number => {
  if (typeof value !== 'number' || !(value >= 0)) throw unusable();
  return value;
};

/** ISO 8601. Only shown, so a missing or odd one is left out instead of refused. */
const time = (value: unknown): number | undefined => {
  const ms = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isNaN(ms) ? undefined : ms;
};

const STATUSES: TransferStatus[] = [
  ...(['created', 'submitted', 'waiting', 'batched', 'done'] as const),
  ...(['expired', 'refundable', 'refunded', 'returned', 'cancelled'] as const),
];

function transferOf(json: Json): Transfer {
  const kind = text(json['kind']);
  const status = text(json['status']) as TransferStatus;
  if ((kind !== 'deposit' && kind !== 'withdrawal') || !STATUSES.includes(status)) throw unusable();
  return {
    txId: text(json['txId']),
    kind,
    status,
    amount: lovelace(json['amount']),
    fee: lovelace(json['fee']),
    ref: typeof json['ref'] === 'string' ? json['ref'] : null,
    createdAt: time(json['createdAt']),
    updatedAt: time(json['updatedAt']),
  };
}

/** `game` is the slug of the game, sent with every new deposit and withdrawal. */
export function createBatcher(url: string, game: string): Batcher {
  const base = url.replace(/\/+$/, '');

  async function request(path: string, body?: unknown): Promise<Json> {
    const init: RequestInit = { credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT_MS) };
    if (body !== undefined) {
      Object.assign(init, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });
    }
    let response: Response;
    let json: Json | null;
    try {
      response = await fetch(base + path, init);
      json = (await response.json()) as Json | null;
    } catch {
      throw unusable();
    }
    if (json === null || typeof json !== 'object') throw unusable();
    if (response.ok) return json;
    const error = json['error'] as { code?: unknown; message?: unknown } | undefined;
    if (typeof error?.code !== 'string' || typeof error.message !== 'string') throw unusable();
    throw new BatcherError(error.code, error.message);
  }

  const id = encodeURIComponent;
  const unsigned = (json: Json): NewTransaction => ({ txCbor: text(json['txCbor']), txId: text(json['txId']) });

  return {
    async info() {
      const json = await request('/v1/info');
      return {
        network: text(json['network']),
        headId: text(json['headId']),
        scriptAddress: text(json['scriptAddress']),
        batcher: text(json['batcher']),
        operator: text(json['operator']),
        depositFee: lovelace(json['depositFee']),
        minDeposit: lovelace(json['minDeposit']),
        maxDeposit: lovelace(json['maxDeposit']),
        minWithdrawal: lovelace(json['minWithdrawal']),
        depositWaitSeconds: count(json['depositWaitSeconds']),
        withdrawalWaitSeconds: count(json['withdrawalWaitSeconds']),
        paused: json['paused'] === true,
      };
    },
    async deposit(address, amount) {
      const json = await request('/v1/deposits', { address, amount: String(amount), game });
      return { ...unsigned(json), amount: lovelace(json['amount']), fee: lovelace(json['fee']), total: lovelace(json['total']) };
    },
    async withdraw(address, amount) {
      return unsigned(await request('/v1/withdrawals', { address, amount: String(amount), game }));
    },
    async refund(ref) {
      return unsigned(await request('/v1/refunds', { ref }));
    },
    async submit(txId, txCbor) {
      await request(`/v1/transactions/${id(txId)}/submit`, { txCbor });
    },
    async transfer(txId) {
      return transferOf(await request(`/v1/transfers/${id(txId)}`));
    },
    async transfers(address) {
      const json = await request(`/v1/transfers?address=${id(address)}`);
      const list = json['transfers'];
      if (!Array.isArray(list)) throw unusable();
      return (list as Json[]).map(transferOf);
    },
  };
}
