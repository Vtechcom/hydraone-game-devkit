import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { CliError, type Output } from '../cli.js';
import { type Game, startGame } from '../dev/game.js';
import { openSavedHead, savedHead } from '../dev/head.js';
import { openGame } from '../dev/project.js';
import { DEFAULT_DEV_HOST_PORT } from '../env.js';
import { generateSigningKey, walletFromEnvelope } from '../hydra/keys.js';
import { playPurchaseFlow, type Step } from '../playtest/flow.js';
import { freePort } from '../ports.js';

const USAGE = `Usage: hydraone test [--json]

Plays the purchase flow on this project's offline head: it starts the game server ("npm run
start") with an empty temporary database, signs in with a new test wallet, buys turns and coins,
plays one run and checks every amount. A running "hydraone dev" and its data are not touched.
The head is the one connected with "hydraone head connect", or made by "hydraone head up".
Exits with code 1 when a step fails.`;

/** Lines of the game server shown when a step fails. */
const OUTPUT_TAIL = 20;

export async function run(args: string[], output: Output): Promise<number> {
  let values;
  try {
    ({ values } = parseArgs({
      args,
      options: { json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
    }));
  } catch (error) {
    throw new CliError((error as Error).message, 'Run "hydraone test --help" to see how to use it.');
  }
  if (values.help) {
    output.log(USAGE);
    return 0;
  }

  const json = values.json === true;
  const progress = (message: string) => {
    if (!json) output.log(message);
  };
  const dir = process.cwd();
  const { warnings = [] } = await openGame(dir, 'start');
  for (const warning of warnings) output.error(`Warning, hydraone.json: ${warning}.`);
  const head = await openSavedHead(dir, await savedHead(dir), progress);
  // Kept in memory only: these wallets exist for this run.
  const player = walletFromEnvelope(generateSigningKey());
  const studio = walletFromEnvelope(generateSigningKey());
  const secret = randomBytes(32).toString('base64url');

  const interrupt = new AbortController();
  const onSignal = () => interrupt.abort();
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;
  for (const signal of signals) process.on(signal, onSignal);

  const steps: Step[] = [];
  const serverOutput: string[] = [];
  const keep = (line: string) => {
    serverOutput.push(line);
    if (serverOutput.length > OUTPUT_TAIL) serverOutput.shift();
  };
  let data: string | undefined;
  let server: Game | undefined;
  let passed: boolean;
  try {
    data = await mkdtemp(join(tmpdir(), 'hydraone-test-'));
    const port = await freePort();
    server = startGame({
      dir,
      script: 'start',
      env: {
        ...process.env,
        NODE_ENV: undefined,
        HYDRA_NODE_URL: head.nodeUrl,
        HYDRA_NODE_TOKEN: head.nodeToken,
        STUDIO_ADDRESS: studio.address,
        // A game with prizes makes a new prize wallet in DATA_DIR, so that it starts empty.
        PRIZE_WALLET_KEY: undefined,
        // No page embeds this server; it only insists on having an origin.
        HOST_ORIGINS: `http://localhost:${DEFAULT_DEV_HOST_PORT}`,
        SESSION_SECRET: secret,
        DATA_DIR: join(data, 'data'),
        PORT: String(port),
        HOST: '127.0.0.1',
      },
      secrets: [head.nodeToken, secret],
      stdout: keep,
      stderr: keep,
    });
    let ended: string | undefined;
    void server.ended.then((how) => (ended = how));

    const flow = playPurchaseFlow({
      url: `http://localhost:${port}`,
      head,
      player,
      studio,
      serverEnded: () => ended,
      signal: interrupt.signal,
      report(step) {
        steps.push(step);
        if (!json) output.log(`${step.ok ? 'ok  ' : 'fail'}  ${step.name.padEnd(11)} ${step.detail}`);
      },
    });
    const interrupted = new Promise<false>((resolve) =>
      interrupt.signal.addEventListener('abort', () => resolve(false), { once: true }),
    );
    passed = await Promise.race([flow, interrupted]);
  } finally {
    await server?.stop();
    if (data) await rm(data, { recursive: true, force: true });
    for (const signal of signals) process.removeListener(signal, onSignal);
  }

  if (interrupt.signal.aborted) throw new CliError('The test was interrupted.', 'Run "hydraone test" again.');
  if (json) {
    output.log(JSON.stringify({ ok: passed, steps, ...(passed ? {} : { serverOutput }) }));
  } else if (passed) {
    output.log('\nThe purchase flow works.');
  } else {
    if (serverOutput.length > 0) output.error(`\nLast output of the game server:\n${serverOutput.join('\n')}`);
    output.log('\nThe purchase flow failed. Fix the problem above and run "hydraone test" again.');
  }
  return passed ? 0 : 1;
}
