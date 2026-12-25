const LOVELACE_PER_ADA = 1_000_000n;

/** Lovelace as a decimal ADA number, without going through floating point. */
export function formatAda(lovelace: string | bigint): string {
  const value = BigInt(lovelace);
  const whole = value / LOVELACE_PER_ADA;
  const fraction = String(value % LOVELACE_PER_ADA)
    .padStart(6, '0')
    .replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : String(whole);
}

/** ADA as a player types it, "5" or "2.5" (or "2,5"), in lovelace. Null when it is not an amount. */
export function parseAda(input: string): bigint | null {
  const match = /^(\d{1,9})(?:[.,](\d{0,6}))?$/.exec(input.trim());
  if (!match) return null;
  return BigInt(match[1]!) * LOVELACE_PER_ADA + BigInt((match[2] ?? '').padEnd(6, '0') || '0');
}

/** What a withdrawal may leave behind, unless it leaves nothing. A smaller output is refused. */
export const MIN_REMAINDER = LOVELACE_PER_ADA;

export type WithdrawalProblem = 'tooSmall' | 'overBalance' | 'leavesTooLittle';

/** Why `amount` of `balance` cannot be withdrawn, or null. */
export function withdrawalProblem(amount: bigint, balance: bigint, minimum: bigint): WithdrawalProblem | null {
  if (amount > balance) return 'overBalance';
  if (amount < minimum) return 'tooSmall';
  const left = balance - amount;
  return left > 0n && left < MIN_REMAINDER ? 'leavesTooLittle' : null;
}
