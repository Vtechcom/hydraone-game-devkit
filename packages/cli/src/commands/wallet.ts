import { parseArgs } from 'node:util';

import type { Output } from '../cli.js';
import {
  createWallets,
  formatAda,
  getBalance,
  loadWallets,
  readHeadConnection,
  type DevWallets,
} from '../hydra/index.js';

const HELP = `Usage: hydraone wallet <command> [--json]

Commands:
  new       Create the test wallets of this project (player and revenue)
  address   Show their addresses
  balance   Show their L2 balances in the head
  faucet    Get preprod tADA (not supported yet)`;

const NAMES = ['player', 'revenue'] as const;

type Rows = Record<(typeof NAMES)[number], { address: string; lovelace?: string }>;

export async function run(args: string[], output: Output): Promise<number> {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: { json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
    });
    const [command, ...rest] = positionals;
    if (values.help || command === undefined) {
      output.log(HELP);
      return 0;
    }
    if (rest.length > 0) {
      throw new Error(`Unexpected argument "${rest[0]}". Run "hydraone wallet --help".`);
    }

    const projectDir = process.cwd();
    switch (command) {
      case 'new': {
        const { wallets, created } = await createWallets(projectDir);
        if (values.json) {
          output.log(JSON.stringify({ created, ...addresses(wallets) }));
        } else {
          if (!created) output.log('Wallets already exist; nothing was changed.');
          print(addresses(wallets), output);
        }
        return 0;
      }
      case 'address': {
        const rows = addresses(await existingWallets(projectDir));
        if (values.json) output.log(JSON.stringify(rows));
        else print(rows, output);
        return 0;
      }
      case 'balance': {
        const rows = addresses(await existingWallets(projectDir));
        const head = await readHeadConnection(projectDir);
        for (const name of NAMES) {
          rows[name].lovelace = String(await getBalance(head, rows[name].address));
        }
        if (values.json) output.log(JSON.stringify(rows));
        else print(rows, output);
        return 0;
      }
      case 'faucet':
        throw new Error(
          '"hydraone wallet faucet" is not supported yet. An offline head does not need it.',
        );
      default:
        throw new Error(`Unknown command "${command}". Run "hydraone wallet --help".`);
    }
  } catch (error) {
    output.error((error as Error).message);
    return 1;
  }
}

async function existingWallets(projectDir: string): Promise<DevWallets> {
  const wallets = await loadWallets(projectDir);
  if (!wallets) throw new Error('No wallets yet. Run "hydraone wallet new" first.');
  return wallets;
}

function addresses({ player, revenue }: DevWallets): Rows {
  return { player: { address: player.address }, revenue: { address: revenue.address } };
}

function print(rows: Rows, output: Output): void {
  for (const name of NAMES) {
    const { address, lovelace } = rows[name];
    const balance = lovelace === undefined ? '' : `  ${formatAda(BigInt(lovelace))}`;
    output.log(`${name.padEnd(8)} ${address}${balance}`);
  }
}
