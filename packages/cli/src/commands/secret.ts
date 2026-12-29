import { parseArgs } from 'node:util';

import { CliError, type Output } from '../cli.js';
import { readClipboard, writeClipboard } from '../clipboard.js';
import { readSecretLine } from '../prompt.js';
import { isSecretName, listSecrets, readSecret, saveSecret, SECRETS_FOLDER } from '../secrets.js';

const USAGE = `Usage: hydraone secret <save|copy|list> [--json]

  save <NAME>  Store a secret in ${SECRETS_FOLDER}/<NAME> of this folder; asks for it without showing it,
               or reads one line from a pipe
               --clipboard  Take it from the clipboard instead
  copy <NAME>  Put a stored secret on the clipboard
  list         Show the names of the stored secrets

A value is never printed, and never taken on the command line.
"npm run deploy" sends ${SECRETS_FOLDER}/HYDRA_NODE_TOKEN to Cloudflare with the game.`;

const ACTIONS = ['save', 'copy', 'list'] as const;

// Nothing of the command line is quoted in an error: it may be a value typed in the wrong place.
export async function run(args: string[], output: Output): Promise<number> {
  const help = 'Run "hydraone secret --help" to see how to use it.';
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: { help: { type: 'boolean', short: 'h' }, json: { type: 'boolean' }, clipboard: { type: 'boolean' } },
    });
  } catch {
    throw new CliError('Unknown option. A value is never taken on the command line.', help);
  }
  const { values, positionals } = parsed;
  if (values.help) {
    output.log(USAGE);
    return 0;
  }
  const [command, name, extra] = positionals;
  const action = ACTIONS.find((known) => known === command);
  if (!action) throw new CliError(command ? 'Unknown secret command.' : 'Missing secret command.', help);
  if (action === 'save' && extra !== undefined) {
    throw new CliError(
      'The value is not taken on the command line, where your shell history and other programs can read it.',
      'Run "hydraone secret save <NAME>" and paste it when asked, or copy it and add --clipboard. If what you typed ' +
        'was the real value, revoke it and make a new one.',
    );
  }
  if (values.clipboard && action !== 'save') throw new CliError('--clipboard only goes with "secret save".', help);
  if ((action === 'list' && name !== undefined) || extra !== undefined) {
    throw new CliError('Unexpected argument.', help);
  }
  const json = values.json === true;
  const print = (result: object, text: string) => output.log(json ? JSON.stringify(result) : text);
  const directory = process.cwd();

  if (action === 'list') {
    const names = await listSecrets(directory);
    print(
      { secrets: names },
      names.length > 0 ? names.join('\n') : 'No secrets in this folder. Store one with "hydraone secret save <NAME>".',
    );
    return 0;
  }

  if (name === undefined) throw new CliError('Missing the name of the secret.', help);
  if (!isSecretName(name)) {
    throw new CliError('A name has only letters, digits, "_" and "-", and does not start with "-".', help);
  }
  const file = `${SECRETS_FOLDER}/${name}`;
  if (action === 'save') {
    const prompt = `Paste the value of ${name}, then press Enter. What you paste is not shown.\nValue: `;
    const value = values.clipboard
      ? await readClipboard('Or leave out --clipboard and paste the value when asked.')
      : (await readSecretLine(json && !process.stdin.isTTY ? '' : prompt)).trim();
    await saveSecret(directory, name, value);
    print({ saved: name, file }, `Saved ${name} in ${file}.`);
  } else {
    const value = await readSecret(directory, name);
    if (!value) {
      throw new CliError(
        value === undefined ? `This folder has no secret called ${name}.` : `${file} is empty.`,
        `Run "hydraone secret list" to see the names, or store it with "hydraone secret save ${name}".`,
      );
    }
    await writeClipboard(value);
    print({ copied: name }, `Copied ${name} to the clipboard. It stays there until you copy something else.`);
  }
  return 0;
}
