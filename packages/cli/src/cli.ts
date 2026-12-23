import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { version } = createRequire(import.meta.url)('../package.json') as { version: string };

/** Every command of the CLI. A command is available once `commands/<name>.ts` exists. */
const COMMANDS = {
  create: 'Copy the game template into a new directory',
  doctor: 'Check that this machine can run a local head',
  dev: 'Run the head, the game and the dev host',
  head: "Manage the project's local head (connect, up, status, reset, down)",
  wallet: 'Manage test wallets and test ADA',
  revenue: 'Show and collect revenue held in the head',
  secret: 'Store a secret value',
  test: 'Run the purchase flow on an offline head',
  check: 'Check a deployed game before publishing',
  publish: 'Submit a release',
  status: 'Show the state of the game on beta',
};

const HELP = `Usage: hydraone <command> [options]

Commands:
${Object.entries(COMMANDS)
  .map(([name, summary]) => `  ${name.padEnd(9)} ${summary}`)
  .join('\n')}

Options:
  -h, --help     Show this help, or the help of a command
  -v, --version  Show the version
  --json         Print results and errors as JSON`;

export interface Output {
  log(message: string): void;
  error(message: string): void;
}

/** Contract of a file in `commands/`. It receives the arguments after the command name. */
export interface Command {
  run(args: string[], output: Output): Promise<number>;
}

/** An error whose message is followed by what the user should do next. */
export class CliError extends Error {
  constructor(
    message: string,
    readonly next: string,
  ) {
    super(message);
    this.name = 'CliError';
  }
}

/** Runs the CLI and returns the process exit code. */
export async function run(args: string[], output: Output = console): Promise<number> {
  const json = args.includes('--json');
  try {
    return await dispatch(args, output);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const next =
      error instanceof CliError
        ? error.next
        : 'Fix the problem above and run the command again, or run "hydraone --help".';
    output.error(json ? JSON.stringify({ error: { message, next } }) : `${message}\n${next}`);
    return 1;
  }
}

async function dispatch(args: string[], output: Output): Promise<number> {
  // --json is global, so it may come before the command name.
  const at = args.findIndex((arg) => !arg.startsWith('-'));
  const name = at === -1 ? undefined : args[at];
  const before = at === -1 ? args : args.slice(0, at);
  const help = 'Run "hydraone --help" to see what is available.';

  if (before.includes('--version') || before.includes('-v')) {
    output.log(args.includes('--json') ? JSON.stringify({ version }) : version);
    return 0;
  }
  const unknown = before.find((arg) => !['--help', '-h', '--json'].includes(arg));
  if (unknown !== undefined) throw new CliError(`Unknown option "${unknown}".`, help);
  if (name === undefined) {
    output.log(HELP);
    return 0;
  }

  if (!Object.hasOwn(COMMANDS, name)) throw new CliError(`Unknown command "${name}".`, help);
  const rest = [...before, ...args.slice(at + 1)];
  if (wantsDemeter(rest)) {
    throw new CliError(
      'Demeter mode is not supported yet.',
      'Leave out "--chain demeter" to use the offline head.',
    );
  }

  const command = await load(name);
  if (!command) throw new CliError(`Command "${name}" is not supported yet.`, help);
  return command.run(rest, output);
}

function wantsDemeter(args: string[]): boolean {
  return args.some(
    (arg, i) => arg === '--chain=demeter' || (arg === '--chain' && args[i + 1] === 'demeter'),
  );
}

async function load(name: string): Promise<Command | undefined> {
  // ".js" in the built package, ".ts" when running from source.
  const extension = extname(fileURLToPath(import.meta.url));
  const file = new URL(`./commands/${name}${extension}`, import.meta.url);
  if (!existsSync(file)) return undefined;
  return (await import(file.href)) as Command;
}
