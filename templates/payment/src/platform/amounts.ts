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
