import { parseArgs } from 'node:util';

import { CliError, type Output } from '../cli.js';
import { checkBatcher, checkHeadFees } from '../doctor/batcher.js';
import { type Check, checkMachine } from '../doctor/checks.js';

const USAGE = `Usage: hydraone doctor [--json]

Checks Node.js, Docker, Hexcore, the ports and the memory that a local head needs.
Exits with code 1 when something blocks "hydraone dev".

With BATCHER_URL set, in the environment or in the wrangler.jsonc of this directory, it also checks
that the deposit service answers, is on preprod, and serves the head of the game (HYDRA_NODE_URL and
HYDRA_NODE_TOKEN, or PUBLIC_ORIGIN of the deployed game).

With HYDRA_NODE_URL and HYDRA_NODE_TOKEN set, it warns when that head charges a fee.`;

export async function run(args: string[], output: Output): Promise<number> {
  let values;
  try {
    ({ values } = parseArgs({
      args,
      options: { json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
    }));
  } catch (error) {
    throw new CliError((error as Error).message, 'Run "hydraone doctor --help" to see how to use it.');
  }
  if (values.help) {
    output.log(USAGE);
    return 0;
  }

  const game = { env: process.env, directory: process.cwd() };
  const ofTheGame = [await checkBatcher(game), await checkHeadFees(game)].filter((check) => check !== undefined);
  const checks = [...(await checkMachine()), ...ofTheGame];
  const blocked = checks.filter((check) => check.status === 'fail').length;
  if (values.json) output.log(JSON.stringify({ ok: blocked === 0, checks }));
  else output.log([...checks.map(describe), summary(blocked)].join('\n'));
  return blocked === 0 ? 0 : 1;
}

function describe({ name, status, message, fix }: Check): string {
  const line = `${status.padEnd(5)} ${name.padEnd(8)} ${message}`;
  return fix ? `${line}\n               Fix: ${fix}` : line;
}

function summary(blocked: number): string {
  if (blocked === 0) return '\nThis machine can run a local head.';
  return `\n${blocked} problem(s) to fix. Then run "hydraone doctor" again.`;
}
