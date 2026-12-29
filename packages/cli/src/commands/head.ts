import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { CliError, type Output } from '../cli.js';
import { readClipboard } from '../clipboard.js';
import { devkitConfig, HEXCORE_VERSION, HYDRA_NODE_IMAGE } from '../hexcore/config.js';
import { type Connected, connectHead, parseNodeUrl } from '../hexcore/connect.js';
import { down, type HeadStatus, type ReadyHead, reset, status, type Stopped, up } from '../hexcore/heads.js';
import { formatAda } from '../hydra/index.js';
import { readSecretLine } from '../prompt.js';

const USAGE = `Usage: hydraone head <connect|up|status|reset|down> [--json]

  connect  Use a head you opened in your own Hexcore; asks for its address and token
           --clipboard           Take the address, with its token, from the clipboard
           --hexcore-home <dir>  Data folder of that Hexcore (default ~/.hexcore)
  up       Automatic: create and start an offline head in a Hexcore of the devkit's own
  status   Show the head without changing it
  reset    Return a head made by "up" to its starting funds
  down     Stop a head made by "up"`;

const PROMPT = `Paste the WebSocket URL of your Hydra Head, then press Enter. What you paste is not shown.
In Hexcore: open the head, press "Connect your app" (or "Console" on the node,
then the "Connect" tab), press "Create token" and copy the "WebSocket URL".
URL: `;

const ACTIONS = ['connect', 'up', 'status', 'reset', 'down'] as const;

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
        'hexcore-home': { type: 'string' },
        clipboard: { type: 'boolean' },
      },
    });
  } catch (error) {
    throw new CliError(withoutTokens((error as Error).message), help);
  }
  const { values, positionals } = parsed;
  if (values.help) {
    output.log(USAGE);
    return 0;
  }
  const [name, extra] = positionals;
  const action = ACTIONS.find((known) => known === name);
  if (!action) {
    throw new CliError(name ? `Unknown head command "${withoutTokens(name)}".` : 'Missing head command.', help);
  }
  if (action === 'connect' && extra !== undefined) {
    // Not quoted: it is most likely the address, with its token.
    throw new CliError(
      'The address is not taken on the command line, where your shell history and other programs can read it.',
      'Run "hydraone head connect" and paste it when asked. If it held your token, revoke that token in Hexcore ' +
        'and create a new one.',
    );
  }
  if (extra !== undefined) throw new CliError(`Unexpected argument "${withoutTokens(extra)}".`, help);
  if (values.chain !== 'offline') {
    throw new CliError(`Unknown chain "${values.chain}".`, 'Leave out "--chain" to use the offline head.');
  }
  if (values['hexcore-home'] !== undefined && action !== 'connect') {
    throw new CliError('--hexcore-home only goes with "head connect".', help);
  }
  if (values.clipboard && action !== 'connect') {
    throw new CliError('--clipboard only goes with "head connect".', help);
  }

  const json = values.json === true;
  const progress = (message: string) => {
    if (!json) output.log(message);
  };
  const print = (result: object, text: string) => output.log(json ? JSON.stringify(result) : text);
  const directory = process.cwd();

  if (action === 'connect') {
    const pasted = values.clipboard
      ? await readClipboard('Or leave out --clipboard and paste the address when asked.')
      : await readSecretLine(json && !process.stdin.isTTY ? '' : PROMPT);
    const home = values['hexcore-home'] || join(homedir(), '.hexcore');
    const { replacedAutomaticHead, lovelace, ...result } = await connectHead(directory, parseNodeUrl(pasted), home);
    print(
      { status: 'connected', managedBy: 'user', ...result, lovelace: String(lovelace) },
      describeConnected({ ...result, lovelace, replacedAutomaticHead }),
    );
  } else if (action === 'status') {
    const result = await status(directory);
    print(result, describeStatus(result));
  } else if (action === 'down') {
    const result = await down(directory, progress);
    print(result, describeStop(result));
  } else {
    let result;
    if (action === 'up') {
      result = await up(directory, progress, () => progress(describeAutomatic()));
    } else {
      result = await reset(directory, progress);
    }
    print({ status: 'running', ...result }, describeReady(result));
  }
  return 0;
}

const withoutTokens = (text: string) => text.replace(/hxn_[\w-]+/g, '[hidden]');

/** Said before "head up" does anything, so that nothing is installed unannounced. */
function describeAutomatic(): string {
  return (
    `"head up" uses a Hexcore of its own, not one you started: it installs @vtechcom/hexcore@${HEXCORE_VERSION} ` +
    `into ${devkitConfig().installDir},\ndownloads the Docker image ${HYDRA_NODE_IMAGE} and creates an offline ` +
    'head for this folder (what is already there is reused).'
  );
}

function describeConnected(head: Connected): string {
  const lines = [
    `Connected to head ${head.headId}. It is open and offline, so it holds test money only: ${formatAda(head.lovelace)}.`,
    'This project now uses it for "hydraone dev" and "hydraone test". You start and stop it in Hexcore; hydraone never does.',
    `Connection saved to ${head.connectionFile}`,
  ];
  if (head.replacedAutomaticHead) {
    lines.push(
      'The head that "hydraone head up" made for this project before was left as it is and may still be running. ' +
        'To stop it: delete .hydraone/head.json, run "hydraone head down", then connect again.',
    );
  }
  lines.push('\nNext: hydraone dev');
  return lines.join('\n');
}

function describeReady(head: ReadyHead): string {
  return `Head ${head.headId} is ready.\nNode URL: ${head.nodeUrl}\nConnection saved to ${head.connectionFile}`;
}

function describeStatus(head: HeadStatus): string {
  if (head.status === 'none') {
    return 'This project has no head. Run "hydraone head connect" for one you opened in Hexcore, or "hydraone head up".';
  }
  const lines = [`Head ${head.headId} is ${head.status}.`];
  if (head.managedBy === 'user') lines.push('You run it in your own Hexcore.');
  if (head.nodeUrl) lines.push(`Node URL: ${head.nodeUrl}`);
  if (head.lovelace !== undefined) lines.push(`Test money in the head: ${formatAda(BigInt(head.lovelace))}`);
  if (head.lastError) lines.push(head.managedBy === 'user' ? head.lastError : `Last error: ${head.lastError}`);
  if (head.status !== 'running' && head.managedBy !== 'user') lines.push('Run "hydraone head up" to start it.');
  return lines.join('\n');
}

function describeStop(result: Stopped): string {
  const head = result.headId === undefined ? 'This project has no head to stop.' : `Head ${result.headId} is stopped.`;
  if (result.hexcore === 'running') {
    return `${head}\nHexcore keeps running for ${result.otherHeads} other head(s).`;
  }
  return result.hexcore === 'stopped' ? `${head}\nHexcore is stopped.` : head;
}
