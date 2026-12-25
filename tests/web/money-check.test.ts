// The check before signing, against transactions that the stand-in batcher builds: each case changes
// one thing from what the player was shown, and nothing else.
import { CardanoWASM } from '@hydra-sdk/cardano-wasm';
import { describe, expect, it } from 'vitest';

import {
  buildUnsigned,
  type DepositDatum,
  depositDatum,
  depositTx,
  keyHashOf,
  type Output,
  refundTx,
  STAND_IN_SCRIPT_ADDRESS,
  withdrawalTx,
  withdrawDatum,
} from '../../packages/cli/src/stand-in-batcher/tx.js';
import { parseAda, withdrawalProblem } from '../../templates/payment/src/platform/amounts.ts';
import {
  checkDeposit,
  checkRefund,
  checkWithdrawal,
  MAX_LOCK_MS,
  Refused,
} from '../../templates/payment/src/platform/money/check.ts';
import { SCRIPT_ADDRESS, scriptAddressFor } from '../../templates/payment/src/platform/money/contract.ts';

const ADA = 1_000_000n;
const NOW = 1_800_000_000_000;

const key = (byte: number) => CardanoWASM.Ed25519KeyHash.from_hex(byte.toString(16).padStart(2, '0').repeat(28));
const address = (payment: number, stake: number) =>
  CardanoWASM.BaseAddress.new(0, CardanoWASM.Credential.from_keyhash(key(payment)), CardanoWASM.Credential.from_keyhash(key(stake)))
    .to_address()
    .to_bech32();

const WALLET = address(0x11, 0x22);
const OTHER = address(0x33, 0x44);
/** The player's payment key with somebody else's stake key. */
const OTHER_STAKE = address(0x11, 0x44);
const HEAD_ID = '6f66666c696e652d00000001';
const SCRIPT = STAND_IN_SCRIPT_ADDRESS;
const OTHER_SCRIPT = CardanoWASM.EnterpriseAddress.new(
  0,
  CardanoWASM.Credential.from_scripthash(CardanoWASM.ScriptHash.from_hex('ab'.repeat(28))),
)
  .to_address()
  .to_bech32();

const datum: DepositDatum = {
  owner: keyHashOf(WALLET)!,
  recipient: WALLET,
  headId: HEAD_ID,
  batcher: 'aa'.repeat(28),
  operator: 'bb'.repeat(28),
  fee: 1_500_000n,
  refundAfter: BigInt(NOW + 3_600_000),
};

const input = { txHash: 'cd'.repeat(32), index: 0 };

interface Change {
  datum?: Partial<DepositDatum>;
  locked?: bigint;
  script?: string;
  change?: string;
  fee?: bigint;
  outputs?: Output[];
}

function deposit({ datum: changed, locked, script, change, fee, outputs }: Change = {}): string {
  return buildUnsigned({
    inputs: [input],
    outputs: outputs ?? [
      { address: script ?? SCRIPT, lovelace: locked ?? 5n * ADA + datum.fee, datum: depositDatum({ ...datum, ...changed }) },
      { address: change ?? WALLET, lovelace: 40n * ADA },
    ],
    fee: fee ?? 200_000n,
  }).txCbor;
}

const expectDeposit = (txCbor: string) => () =>
  checkDeposit(txCbor, {
    scriptAddress: SCRIPT,
    walletAddress: WALLET,
    headId: HEAD_ID,
    batcher: datum.batcher,
    operator: datum.operator,
    amount: 5n * ADA,
    fee: datum.fee,
    now: NOW,
  });

describe('the check before signing a deposit', () => {
  it('passes what the stand-in builds, amount and fee as shown', () => {
    expect(expectDeposit(depositTx(WALLET, 5n * ADA, datum).txCbor)).not.toThrow();
    expect(expectDeposit(deposit())).not.toThrow();
  });

  it.each<[string, Change, RegExp]>([
    ['another script', { script: OTHER_SCRIPT }, /batcher contract/],
    ['another owner', { datum: { owner: keyHashOf(OTHER)! } }, /Another key/],
    ['another recipient', { datum: { recipient: OTHER } }, /does not go to your wallet/],
    ['another stake key of the recipient', { datum: { recipient: OTHER_STAKE } }, /does not go to your wallet/],
    ['another head', { datum: { headId: '6f66666c696e652d00000002' } }, /another head/],
    ['another batcher', { datum: { batcher: 'cc'.repeat(28) } }, /another batcher/],
    ['another operator', { datum: { operator: 'cc'.repeat(28) } }, /another batcher/],
    ['more locked', { locked: 7n * ADA }, /amount/],
    ['less locked', { locked: 6n * ADA }, /amount/],
    ['another fee in the datum', { datum: { fee: 2n * ADA } }, /fee is not/],
    ['a refund far away', { datum: { refundAfter: BigInt(NOW + MAX_LOCK_MS + 1) } }, /too long/],
    ['change to somebody else', { change: OTHER }, /does not come back/],
    ['a huge network fee', { fee: 30n * ADA }, /network fee/],
    ['a second output to the script', { change: SCRIPT }, /batcher contract/],
    ['a withdrawal datum', { outputs: [{ address: SCRIPT, lovelace: 6_500_000n, datum: withdrawDatum(datum.owner, WALLET, datum.batcher) }] }, /way the contract/],
    ['no datum', { outputs: [{ address: SCRIPT, lovelace: 6_500_000n }] }, /way the contract/],
  ])('refuses %s', (_, change, reason) => {
    expect(expectDeposit(deposit(change))).toThrow(reason);
  });

  it('refuses anything that does more than pay, such as withdrawing rewards', () => {
    const transaction = CardanoWASM.Transaction.from_hex(deposit());
    const body = transaction.body();
    const rewards = CardanoWASM.Withdrawals.new();
    rewards.insert(
      CardanoWASM.RewardAddress.new(0, CardanoWASM.Credential.from_keyhash(key(0x22))),
      CardanoWASM.BigNum.from_str('5'),
    );
    body.set_withdrawals(rewards);
    const changed = CardanoWASM.Transaction.new(body, CardanoWASM.TransactionWitnessSet.new()).to_hex();
    expect(expectDeposit(changed)).toThrow(/more than move your money/);
  });

  it('refuses what it cannot read', () => {
    for (const txCbor of ['', 'zz', '80', `${deposit()}00`]) expect(expectDeposit(txCbor)).toThrow(Refused);
  });

  it('takes the placeholder of the stand-in on an offline head only', () => {
    expect(SCRIPT_ADDRESS.offline).toBe(STAND_IN_SCRIPT_ADDRESS);
    expect(scriptAddressFor(HEAD_ID)).toBe(STAND_IN_SCRIPT_ADDRESS);
    expect(scriptAddressFor('00'.repeat(28))).toBe(SCRIPT_ADDRESS.preprod);
    expect(SCRIPT_ADDRESS.preprod).not.toBe(SCRIPT_ADDRESS.offline);
  });
});

const coins = [
  { txHash: '01'.repeat(32), index: 0, lovelace: 4n * ADA },
  { txHash: '02'.repeat(32), index: 1, lovelace: 3n * ADA },
];
const headCoins = coins.map((coin) => ({ ref: `${coin.txHash}#${coin.index}`, lovelace: coin.lovelace }));

const expectWithdrawal = (txCbor: string, amount: bigint | 'all') => () =>
  checkWithdrawal(txCbor, { scriptAddress: SCRIPT, walletAddress: WALLET, batcher: datum.batcher, coins: headCoins, amount });

/** A withdrawal of 5 of the 7 ADA, with one thing changed. */
function withdrawal(changes: { order?: Output; rest?: Output; inputs?: typeof coins; fee?: bigint } = {}): string {
  return buildUnsigned({
    inputs: changes.inputs ?? coins,
    outputs: [
      changes.order ?? order(WALLET, WALLET),
      changes.rest ?? { address: WALLET, lovelace: 2n * ADA },
    ],
    fee: changes.fee ?? 0n,
  }).txCbor;
}

const order = (owner: string, recipient: string, lovelace = 5n * ADA, batcher = datum.batcher): Output => ({
  address: SCRIPT,
  lovelace,
  datum: withdrawDatum(keyHashOf(owner)!, recipient, batcher),
});

describe('the check before signing a withdrawal', () => {
  it('passes a part of the balance, and everything', () => {
    expect(expectWithdrawal(withdrawalTx(WALLET, coins, 5n * ADA, datum.batcher).txCbor, 5n * ADA)).not.toThrow();
    expect(expectWithdrawal(withdrawalTx(WALLET, coins, 7n * ADA, datum.batcher).txCbor, 'all')).not.toThrow();
  });

  it.each<[string, Parameters<typeof withdrawal>[0], RegExp]>([
    ['an input that is not the player’s', { inputs: [coins[0]!, { ...coins[1]!, txHash: '09'.repeat(32) }] }, /not your balance/],
    ['another script', { order: { ...order(WALLET, WALLET), address: OTHER_SCRIPT } }, /batcher contract/],
    ['an order that pays somebody else', { order: order(WALLET, OTHER) }, /does not pay your wallet/],
    ['an order somebody else owns', { order: order(OTHER, WALLET) }, /Another key/],
    ['an order that names another batcher', { order: order(WALLET, WALLET, 5n * ADA, 'cc'.repeat(28)) }, /another batcher/],
    ['another amount', { order: order(WALLET, WALLET, 6n * ADA), rest: { address: WALLET, lovelace: ADA } }, /amount/],
    ['change to somebody else', { rest: { address: OTHER, lovelace: 2n * ADA } }, /does not come back/],
    ['change that is short', { rest: { address: WALLET, lovelace: ADA } }, /amount/],
    ['a fee', { fee: ADA }, /no fee/],
  ])('refuses %s', (_, changes, reason) => {
    expect(expectWithdrawal(withdrawal(changes), 5n * ADA)).toThrow(reason);
  });

  it('refuses a part when everything was asked for', () => {
    expect(expectWithdrawal(withdrawal(), 'all')).toThrow(/amount/);
  });
});

describe('the check before signing a refund', () => {
  const ref = `${input.txHash}#0`;
  const check = (txCbor: string) => () => checkRefund(txCbor, { walletAddress: WALLET, ref, locked: 6_500_000n });

  it('passes the deposit coming back to the player', () => {
    expect(check(refundTx(WALLET, input, 6_500_000n).txCbor)).not.toThrow();
  });

  it.each<[string, string, RegExp]>([
    ['money to somebody else', refundTx(OTHER, input, 6_500_000n).txCbor, /does not come back/],
    ['another deposit', refundTx(WALLET, { ...input, index: 1 }, 6_500_000n).txCbor, /deposit shown/],
    ['less coming back', refundTx(WALLET, input, 3n * ADA).txCbor, /Less than/],
  ])('refuses %s', (_, txCbor, reason) => {
    expect(check(txCbor)).toThrow(reason);
  });
});

describe('the amount of a withdrawal', () => {
  const problem = (ada: string, balance = 5n * ADA) => withdrawalProblem(parseAda(ada)!, balance, 1_500_000n);

  it('takes everything, or leaves at least 1 ADA', () => {
    expect(problem('5')).toBeNull();
    expect(problem('4')).toBeNull();
    expect(problem('4,000001')).toBe('leavesTooLittle');
    expect(problem('4.999999')).toBe('leavesTooLittle');
    expect(problem('5.000001')).toBe('overBalance');
    expect(problem('1.4')).toBe('tooSmall');
  });

  it('reads an amount as typed, and nothing else', () => {
    expect([parseAda(' 2.5 '), parseAda('2,5'), parseAda('3.')]).toEqual([2_500_000n, 2_500_000n, 3n * ADA]);
    for (const wrong of ['', '.5', '-1', '1e3', '1.2.3', '1.0000001', '1 000']) expect(parseAda(wrong), wrong).toBeNull();
  });
});
