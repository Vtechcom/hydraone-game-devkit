import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';

const { version } = createRequire(import.meta.url)('../package.json') as { version: string };

const HELP = `Usage: hydraone [options]

Options:
  -h, --help     Show this help
  -v, --version  Show the version

Commands are not supported yet.`;

export interface Output {
  log(message: string): void;
  error(message: string): void;
}

/** Runs the CLI and returns the process exit code. */
export function run(args: string[], output: Output = console): number {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
      },
    });
  } catch (error) {
    return fail(output, (error as Error).message);
  }

  const [command] = parsed.positionals;
  if (command !== undefined) {
    return fail(output, `Command "${command}" is not supported yet.`);
  }

  output.log(parsed.values.version ? version : HELP);
  return 0;
}

function fail(output: Output, message: string): number {
  output.error(`${message}\nRun "hydraone --help" to see what is available.`);
  return 1;
}
