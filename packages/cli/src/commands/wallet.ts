import { parseArgs } from 'node:util';

import { CliError, type Output } from '../cli.js';
import {
  createWallets,
  formatAda,
  getBalance,
  loadWallets,
  readHeadConnection,
  WALLET_NAMES,
  type DevWallets,
} from '../hydra/index.js';

const HELP = `Usage: hydraone wallet <command> [--json]

Commands:
  new       Create the test wallets of this project (player, player2, revenue)
  address   Show their addresses
  balance   Show their L2 balances in the head
  faucet    Get preprod tADA (not supported yet)`;

type Rows = Record<keyof DevWallets, { address: string; lovelace?: string }>;

export async function run(args: string[], output: Output): Promise<number> {
  const help = 'Run "hydraone wallet --help" to see how to use it.';
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: { json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
    });
  } catch (error) {
    throw new CliError((error as Error).message, help);
  }
  const { values, positionals } = parsed;
  const [command, extra] = positionals;
  if (values.help || command === undefined) {
    output.log(HELP);
    return 0;
  }
  if (extra !== undefined) throw new CliError(`Unexpected argument "${extra}".`, help);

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
      for (const name of WALLET_NAMES) {
        rows[name].lovelace = String(await getBalance(head, rows[name].address));
      }
      if (values.json) output.log(JSON.stringify(rows));
      else print(rows, output);
      return 0;
    }
    case 'faucet':
      throw new CliError(
        '"hydraone wallet faucet" is not supported yet.',
        'An offline head does not need it.',
      );
    default:
      throw new CliError(`Unknown wallet command "${command}".`, help);
  }
}

async function existingWallets(projectDir: string): Promise<DevWallets> {
  const wallets = await loadWallets(projectDir);
  if (!wallets) throw new CliError('No wallets yet.', 'Run "hydraone wallet new" first.');
  return wallets;
}

function addresses(wallets: DevWallets): Rows {
  const rows = WALLET_NAMES.map((name) => [name, { address: wallets[name].address }]);
  return Object.fromEntries(rows) as Rows;
}

function print(rows: Rows, output: Output): void {
  for (const name of WALLET_NAMES) {
    const { address, lovelace } = rows[name];
    const balance = lovelace === undefined ? '' : `  ${formatAda(BigInt(lovelace))}`;
    output.log(`${name.padEnd(8)} ${address}${balance}`);
  }
}
