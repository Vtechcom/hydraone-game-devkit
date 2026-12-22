import { parseArgs } from 'node:util';

import { CliError, type Output } from '../cli.js';
import { down, type HeadStatus, type ReadyHead, reset, status, type Stopped, up } from '../hexcore/heads.js';

const USAGE = `Usage: hydraone head <up|status|reset|down> [--json]

  up      Create and start this project's offline head
  status  Show the head without changing it
  reset   Return the head to its starting UTxO
  down    Stop this project's head`;

export async function run(args: string[], output: Output): Promise<number> {
  const help = 'Run "hydraone head --help" to see how to use it.';
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        help: { type: 'boolean', short: 'h' },
        json: { type: 'boolean' },
        chain: { type: 'string', default: 'offline' },
      },
    });
  } catch (error) {
    throw new CliError((error as Error).message, help);
  }
  const { values, positionals } = parsed;
  if (values.help) {
    output.log(USAGE);
    return 0;
  }
  const [action, extra] = positionals;
  if (action !== 'up' && action !== 'status' && action !== 'reset' && action !== 'down') {
    throw new CliError(action ? `Unknown head command "${action}".` : 'Missing head command.', help);
  }
  if (extra !== undefined) throw new CliError(`Unexpected argument "${extra}".`, help);
  if (values.chain !== 'offline') {
    throw new CliError(`Unknown chain "${values.chain}".`, 'Leave out "--chain" to use the offline head.');
  }

  const json = values.json === true;
  const progress = (message: string) => {
    if (!json) output.log(message);
  };
  const print = (result: object, text: string) => output.log(json ? JSON.stringify(result) : text);
  const directory = process.cwd();

  if (action === 'status') {
    const result = await status(directory);
    print(result, describeStatus(result));
  } else if (action === 'down') {
    const result = await down(directory, progress);
    print(result, describeStop(result));
  } else {
    const result = action === 'up' ? await up(directory, progress) : await reset(directory, progress);
    print({ status: 'running', ...result }, describeReady(result));
  }
  return 0;
}

function describeReady(head: ReadyHead): string {
  return `Head ${head.headId} is ready.\nNode URL: ${head.nodeUrl}\nConnection saved to ${head.connectionFile}`;
}

function describeStatus(head: HeadStatus): string {
  if (head.status === 'none') return 'This project has no head. Run "hydraone head up" to create one.';
  const lines = [`Head ${head.headId} is ${head.status}.`];
  if (head.nodeUrl) lines.push(`Node URL: ${head.nodeUrl}`);
  if (head.utxoCount !== undefined) lines.push(`UTxO: ${head.utxoCount} (${head.lovelace} lovelace)`);
  if (head.lastError) lines.push(`Last error: ${head.lastError}`);
  if (head.status !== 'running') lines.push('Run "hydraone head up" to start it.');
  return lines.join('\n');
}

function describeStop(result: Stopped): string {
  const head = result.headId === undefined ? 'This project has no head to stop.' : `Head ${result.headId} is stopped.`;
  if (result.hexcore === 'running') {
    return `${head}\nHexcore keeps running for ${result.otherHeads} other head(s).`;
  }
  return result.hexcore === 'stopped' ? `${head}\nHexcore is stopped.` : head;
}
