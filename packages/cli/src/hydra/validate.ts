import { CardanoWASM } from '@hydra-sdk/cardano-wasm';

import { CliError } from '../cli.js';

/** An amount of lovelace. Numbers are not accepted: they lose precision. */
export type Lovelace = bigint | string;

export function parseLovelace(amount: Lovelace): bigint {
  if (typeof amount === 'bigint' && amount > 0n) return amount;
  if (typeof amount === 'string' && /^[1-9]\d*$/.test(amount)) return BigInt(amount);
  throw new CliError(
    'The amount must be a positive whole number of lovelace (bigint or string).',
    'Pass a value such as "2000000" for 2 ADA.',
  );
}

export function formatAda(lovelace: bigint): string {
  const fraction = (lovelace % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return `${lovelace / 1_000_000n}${fraction && `.${fraction}`} ADA`;
}

/** Throws unless `address` is a testnet payment address. Mainnet is not supported. */
export function assertTestnetAddress(address: string): void {
  if (address.startsWith('addr_test1')) {
    try {
      if (CardanoWASM.Address.from_bech32(address).network_id() === 0) return;
    } catch {
      // Reported below.
    }
  }
  if (address.startsWith('addr1')) {
    throw new CliError('Mainnet addresses are not supported.', 'Use a preprod address (addr_test1…).');
  }
  throw new CliError('Not a valid testnet payment address.', 'Use a preprod address (addr_test1…).');
}
