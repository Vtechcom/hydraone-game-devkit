import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';

import { CliError, type Output } from '../cli.js';
import { startDevHost } from '../dev-host/index.js';
import { type Game, startGame } from '../dev/game.js';
import { openSavedHead, savedHead } from '../dev/head.js';
import { openGame, sessionSecret } from '../dev/project.js';
import { devHostPort, gamePort, localHostOrigins } from '../env.js';
import { createWallets, fundAddress, getBalance } from '../hydra/index.js';
import { isPortFree } from '../ports.js';
import { type StandInServer, startStandInBatcher } from '../stand-in-batcher/index.js';

const USAGE = `Usage: hydraone dev [--auto-approve] [--chain offline] [--json]

Starts the game ("npm run dev") and the dev host against this project's head, then prints the URL
to open. The head is the one connected with "hydraone head connect", or made by "hydraone head up".
Ctrl+C stops the game and the dev host; the head keeps running.

It also runs a stand-in for the deposit service (BATCHER_URL) on this machine, so that the game shows
Deposit and Withdraw. It moves test ADA in the offline head; the dev host page controls it.

  --auto-approve  Let the test wallets sign without asking, so that an agent can test on its own

PORT sets the port of the game (default 3000).
HOST_ORIGINS adds local pages that may embed the game: http://localhost:<port> or http://127.0.0.1:<port>, comma-separated.`;

/** Test ADA sent by one click on the dev host's funding button. */
const FUND_LOVELACE = 10_000_000n;
const READY_TIMEOUT_MS = 120_000;

export async function run(args: string[], output: Output): Promise<number> {
  const help = 'Run "hydraone dev --help" to see how to use it.';
  let values;
  try {
    ({ values } = parseArgs({
      args,
      options: {
        help: { type: 'boolean', short: 'h' },
        json: { type: 'boolean' },
        chain: { type: 'string', default: 'offline' },
        'auto-approve': { type: 'boolean' },
      },
    }));
  } catch (error) {
    throw new CliError((error as Error).message, help);
  }
  if (values.help) {
    output.log(USAGE);
    return 0;
  }
  if (values.chain !== 'offline') {
    throw new CliError(`Unknown chain "${values.chain}".`, 'Leave out "--chain" to use the offline head.');
  }

  const json = values.json === true;
  const autoApprove = values['auto-approve'] === true;
  const progress = (message: string) => {
    if (!json) output.log(message);
  };
  const dir = process.cwd();
  const manifest = await openGame(dir, 'dev');
  const saved = await savedHead(dir);

  // Before the head is started, so that a busy port fails fast and leaves nothing behind.
  const port = gamePort();
  const hostPort = devHostPort();
  const inherited = localHostOrigins();
  if (port === hostPort) {
    throw new CliError(`Port ${port} cannot serve both the game and the dev host.`, 'Set PORT to another port.');
  }
  if (!(await isPortFree(port))) {
    throw new CliError(`Port ${port}, for the game, is already in use.`, 'Stop the program using it, or set PORT.');
  }
  if (!(await isPortFree(hostPort))) {
    throw new CliError(
      `Port ${hostPort}, for the dev host, is already in use.`,
      'Stop the program using it. If it is another "hydraone dev", stop that one with Ctrl+C.',
    );
  }

  const head = await openSavedHead(dir, saved, progress);
  const stopHint = head.managedBy === 'user' ? 'stop it in Hexcore' : '"hydraone head down" stops it';
  const { wallets, created } = await createWallets(dir);
  if (created) progress('Created the test wallets of this project.');
  const secret = await sessionSecret(dir);

  const stop = new AbortController();
  const onSignal = () => stop.abort();
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;
  for (const signal of signals) process.on(signal, onSignal);

  const gameUrl = `http://localhost:${port}/`;
  let devHost;
  let game: Game | undefined;
  let batcher: StandInServer | undefined;
  try {
    batcher = await startStandInBatcher({
      head,
      origins: [`http://localhost:${port}`, `http://127.0.0.1:${port}`],
      // With --json, stdout carries the result only.
      log: (message) => (json ? output.error(message) : output.log(message)),
    });
    devHost = await startDevHost({
      batcher: batcher.batcher,
      manifest,
      gameUrl,
      wallets: (['player', 'player2'] as const).map((name) => ({ name, wallet: wallets[name] })),
      getBalance: (address) => getBalance(head, address),
      fund: (address) => fundAddress(head, address, FUND_LOVELACE),
      autoApprove,
      port: hostPort,
    });
    if (stop.signal.aborted) return 0;
    const origins = [...new Set([...devHost.origins, ...inherited])];
    const extraHostOrigins = origins.slice(devHost.origins.length);

    progress('Starting the game with "npm run dev"...');
    game = startGame({
      dir,
      script: 'dev',
      env: {
        ...process.env,
        // An inherited "production" would make the game refuse the localhost origins of the dev host.
        NODE_ENV: undefined,
        HYDRA_NODE_URL: head.nodeUrl,
        HYDRA_NODE_TOKEN: head.nodeToken,
        STUDIO_ADDRESS: wallets.revenue.address,
        HOST_ORIGINS: origins.join(','),
        // Always the stand-in: the offline head has no L1 that a real deposit service could serve.
        BATCHER_URL: batcher.url,
        SESSION_SECRET: secret,
        PORT: String(port),
        // The test wallets sign for whoever reaches the game, so only this machine does.
        HOST: '127.0.0.1',
      },
      secrets: [head.nodeToken, secret],
      // With --json, stdout carries the result only.
      stdout: (line) => (json ? output.error(line) : output.log(line)),
      stderr: (line) => output.error(line),
    });

    let ended: string | undefined;
    void game.ended.then((how) => (ended = how));
    await waitUntilReady(`${gameUrl}healthz`, () => stop.signal.aborted || ended !== undefined);

    if (!stop.signal.aborted && ended === undefined) {
      // After the game's own output, so that they are still on the screen next to the address.
      for (const warning of manifest.warnings ?? []) output.error(`Warning, hydraone.json: ${warning}.`);
      if (json) {
        output.log(JSON.stringify({ url: devHost.url, autoApprove, extraHostOrigins, batcherUrl: batcher.url }));
      } else {
        if (autoApprove) output.log('Test wallets sign without asking (--auto-approve).');
        if (extraHostOrigins.length > 0) {
          output.log(`These pages may also embed the game (HOST_ORIGINS): ${extraHostOrigins.join(', ')}`);
        }
        output.log(`\nOpen ${devHost.url}\n\nPress Ctrl+C to stop. The head keeps running; ${stopHint}.`);
      }
      await Promise.race([game.ended.then((how) => (ended = how)), aborted(stop.signal)]);
    }
    // A Ctrl+C that reaches the game too is a stop, not a failure.
    if (!stop.signal.aborted && ended !== undefined) {
      throw new CliError(`The game ${ended}.`, 'Read its output above, fix the problem and run "hydraone dev" again.');
    }
    progress('Stopping the game and the dev host. The head keeps running.');
    return 0;
  } finally {
    await game?.stop();
    await devHost?.close();
    await batcher?.close();
    for (const signal of signals) process.removeListener(signal, onSignal);
  }
}

function aborted(signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve();
  return new Promise((resolve) => signal.addEventListener('abort', () => resolve(), { once: true }));
}

async function waitUntilReady(url: string, gaveUp: () => boolean): Promise<void> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (!gaveUp()) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      await response.body?.cancel();
      if (response.status === 200) return;
    } catch {
      // Not listening yet.
    }
    if (Date.now() > deadline) {
      throw new CliError(
        `The game did not answer ${url} within ${READY_TIMEOUT_MS / 1000} seconds.`,
        'Its "dev" script has to serve the game on the port in PORT, with GET /healthz answering 200.',
      );
    }
    await sleep(300);
  }
}
