import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import { CliError } from '../cli.js';
import type { HeadConnection } from '../hydra/types.js';
import { type Head, HexcoreClient, HexcoreError, isHealthy, nodeUrl, type Utxo } from './client.js';
import { type DevkitConfig, devkitConfig, HEXCORE_START, HYDRA_NODE_IMAGE } from './config.js';
import { readFunds, readNodeState } from './connect.js';
import { hexcoreContainerNames, requireDocker } from './docker.js';
import { ensureInstalled, isInstalled } from './install.js';
import { withLock } from './lock.js';
import { connect, findProcess, login, stopProcess } from './process.js';
import { openProject, type Project, readConnection, writeConnection } from './project.js';

type Progress = (message: string) => void;

/** Covers the first image pull, which happens inside the start request. */
const START_TIMEOUT_MS = 10 * 60_000;
const UTXO_TIMEOUT_MS = 90_000;

const AGAIN = 'Fix what the message names, such as a busy port or a stopped Docker, then run "hydraone head up" again.';

export interface ReadyHead {
  headId: number;
  nodeUrl: string;
  connectionFile: string;
}

export interface HeadStatus {
  status: 'none' | 'stopped' | 'starting' | 'running' | 'failed';
  headId?: number;
  nodeUrl?: string;
  utxoCount?: number;
  lovelace?: string;
  lastError?: string;
  /** The user runs this head in their own Hexcore, see "head connect". */
  managedBy?: 'user';
}

export interface Stopped {
  headId?: number;
  hexcore: 'stopped' | 'running' | 'not running';
  otherHeads: number;
}

/** Creates the project's head if needed, starts it and waits until it holds funds. */
export async function up(directory: string, progress: Progress, announce?: () => void): Promise<ReadyHead> {
  const config = devkitConfig();
  const project = await openProject(directory);
  await refuseConnected(
    project,
    '"head up" would replace it with an automatic one',
    'Use your head with "hydraone dev". To switch to an automatic head, delete .hydraone/head.json and run ' +
      '"hydraone head up" again.',
  );
  announce?.();
  await requireDocker();
  return locked(config, progress, async () => {
    await ensureInstalled(config, progress);
    const client = await connect(config, progress);
    const connection = await readConnection(project);
    const existing = await findHead(client, project, connection);
    const head = existing ?? (await createAndStart(client, project, progress));
    if (existing) await start(client, existing.id, progress);
    return finish(config, project, client, head.id, connection, progress);
  });
}

/** Returns the project's offline head to its starting UTxO and leaves it running. */
export async function reset(directory: string, progress: Progress): Promise<ReadyHead> {
  const config = devkitConfig();
  const project = await openProject(directory);
  await refuseConnected(
    project,
    '"head reset" leaves it alone',
    'To reset it, open the head in Hexcore and press "Stop", then "Reset", then "Start".',
  );
  const missing = new CliError('This project has no head yet.', 'Run "hydraone head up" to create one.');
  if (!isInstalled(config)) throw missing;
  await requireDocker();
  return locked(config, progress, async () => {
    const client = await connect(config, progress);
    const connection = await readConnection(project);
    const existing = await findHead(client, project, connection);
    if (!existing) throw missing;

    progress(`Resetting head ${existing.id}...`);
    await client.stopHead(existing.id);
    await client.resetHead(existing.id);
    let headId = existing.id;
    try {
      await start(client, headId, progress);
    } catch (error) {
      if (!(error instanceof NameTaken)) throw error;
      // The state is gone anyway, so the project can move to a number that is free.
      await client.deleteHead(headId);
      headId = (await createAndStart(client, project, progress)).id;
    }
    return finish(config, project, client, headId, connection, progress);
  });
}

/** Stops this project's head, then Hexcore itself when no other head is up. */
export async function down(directory: string, progress: Progress): Promise<Stopped> {
  const config = devkitConfig();
  const project = await openProject(directory);
  await refuseConnected(project, '"head down" leaves it running', 'To stop it, open the head in Hexcore and press "Stop".');
  const nothing: Stopped = { hexcore: 'not running', otherHeads: 0 };
  if (!isInstalled(config)) return nothing;
  return locked(config, progress, async () => {
    const connection = await readConnection(project);
    const wasRunning = await findProcess(config);
    if (!wasRunning && !connection) return nothing;
    await requireDocker();
    // Containers outlive a Hexcore that crashed or a reboot, and stopping them needs it back.
    if (!wasRunning && connection) {
      const names = await hexcoreContainerNames();
      if (!names.has(`hexcore-h${connection.headId}-n0`)) return { ...nothing, headId: connection.headId };
    }
    const client = await connect(config, progress);
    const head = await findHead(client, project, connection);
    if (head && head.status !== 'STOPPED' && head.status !== 'CONFIGURED') {
      progress(`Stopping head ${head.id}...`);
      await client.stopHead(head.id);
    }
    const otherHeads = (await client.heads()).filter(
      (other) => other.id !== head?.id && (other.status === 'RUNNING' || other.status === 'STARTING'),
    ).length;
    const running = await findProcess(config);
    if (otherHeads === 0 && running) await stopProcess(config, running);
    return {
      ...(head ? { headId: head.id } : {}),
      hexcore: otherHeads === 0 ? 'stopped' : 'running',
      otherHeads,
    };
  });
}

/** Reads the state without starting or changing anything. */
export async function status(directory: string): Promise<HeadStatus> {
  const config = devkitConfig();
  const project = await openProject(directory);
  const connection = await readConnection(project);
  if (connection?.managedBy === 'user') return connectedStatus(connection);
  const running = isInstalled(config) ? await findProcess(config) : undefined;
  if (!running || !(await isHealthy(running.port))) {
    return connection ? { status: 'stopped', headId: connection.headId } : { status: 'none' };
  }
  const client = await login(config, running.port);
  const head = await findHead(client, project, connection, { adoptMoved: false });
  if (!head) return { status: 'none' };
  const state: HeadStatus = {
    status:
      head.status === 'CONFIGURED' || head.status === 'CREATED' || head.status === 'STOPPED'
        ? 'stopped'
        : (head.status.toLowerCase() as 'starting' | 'running' | 'failed'),
    headId: head.id,
    ...(head.lastError ? { lastError: head.lastError } : {}),
  };
  if (state.status !== 'running') return state;
  state.nodeUrl = nodeUrl(client.port, head.id);
  const utxo = connection?.headId === head.id ? await client.utxo(head.id, connection.nodeToken) : undefined;
  if (utxo) {
    const outputs = Object.values(utxo);
    state.utxoCount = outputs.length;
    state.lovelace = String(outputs.reduce((sum, output) => sum + BigInt(output.value.lovelace), 0n));
  }
  return state;
}

/** A head the user opened is theirs: the commands that manage a head do not touch it. */
async function refuseConnected(project: Project, what: string, next: string): Promise<void> {
  const connection = await readConnection(project);
  if (connection?.managedBy !== 'user') return;
  throw new CliError(
    `Nothing was changed: this project uses head ${connection.headId}, which you run in your own Hexcore, and ${what}.`,
    next,
  );
}

/** Asks the node itself; the devkit has no login to the user's Hexcore. */
async function connectedStatus(connection: HeadConnection): Promise<HeadStatus> {
  const head = { headId: connection.headId, nodeUrl: connection.nodeUrl, managedBy: 'user' as const };
  const state = await readNodeState(connection);
  if (state.answer === 'none') {
    return {
      ...head,
      status: 'stopped',
      lastError: `It is not answering. Start Hexcore ("${HEXCORE_START}") and press "Start" on the head.`,
    };
  }
  if (state.answer === 'refused') {
    return {
      ...head,
      status: 'failed',
      lastError: 'Hexcore refused the access token. Create a new one and run "hydraone head connect".',
    };
  }
  if (state.tag !== 'Open') return { ...head, status: 'starting', lastError: `The head reports "${state.tag}".` };
  const outputs = await readFunds(connection, 0);
  return {
    ...head,
    status: 'running',
    utxoCount: outputs.length,
    lovelace: String(outputs.reduce((sum, output) => sum + BigInt(output.value.lovelace), 0n)),
  };
}

function locked<T>(config: DevkitConfig, progress: Progress, action: () => Promise<T>): Promise<T> {
  return withLock(config.lockFile, () => progress('Waiting for another hydraone command...'), action);
}

/**
 * The head that belongs to this project. `head.json` wins when its token opens the head, which also
 * covers a moved directory; otherwise the head is looked up by name. With `adoptMoved` a moved
 * head is renamed, so that it is still found if `head.json` is lost later.
 */
async function findHead(
  client: HexcoreClient,
  project: Project,
  connection: HeadConnection | undefined,
  { adoptMoved } = { adoptMoved: true },
): Promise<Head | undefined> {
  const heads = await client.heads();
  const byName = heads.find((head) => head.name === project.headName);
  const recorded = heads.find((head) => head.id === connection?.headId);
  if (recorded && connection && (await client.acceptsToken(recorded.id, connection.nodeToken))) {
    if (recorded.name === project.headName) return recorded;
    // Another directory's head.json still pointing here means this project is a copy, not a move.
    if (!(await isClaimedBy(recorded, project))) {
      if (byName) return byName;
      if (adoptMoved) await client.renameHead(recorded.id, describe(project));
      return recorded;
    }
  }
  return byName;
}

async function isClaimedBy(head: Head, project: Project): Promise<boolean> {
  if (!head.description || head.description === project.dir) return false;
  try {
    const other = await openProject(head.description);
    const theirs = await readConnection(other);
    // The number of a head the user connected counts in their Hexcore, not in this one.
    return other.dir !== project.dir && theirs?.managedBy !== 'user' && theirs?.headId === head.id;
  } catch {
    return false;
  }
}

function describe(project: Project): { name: string; description?: string } {
  // Hexcore caps descriptions at 280 characters.
  return { name: project.headName, ...(project.dir.length <= 280 ? { description: project.dir } : {}) };
}

/** The container name of the head is used by an installation that is not this one. */
class NameTaken extends CliError {
  constructor(headId: number) {
    super(
      `Container hexcore-h${headId}-n0 belongs to another installation, so head ${headId} cannot start. It was left alone.`,
      'Run "hydraone head reset" to move this project to a new head; its current L2 state is discarded.',
    );
  }
}

/**
 * Another installation numbers its containers the same way. Heads whose number is taken are
 * deleted while still empty; Hexcore never hands out a deleted number again.
 */
async function createAndStart(client: HexcoreClient, project: Project, progress: Progress): Promise<Head> {
  const taken = await hexcoreContainerNames();
  const highest = Math.max(0, ...[...taken].map((name) => Number(/-h(\d+)-/.exec(name)![1])));
  for (let attempt = 0; attempt <= highest + 10; attempt++) {
    const head = await client.createHead({
      ...describe(project),
      nodeCount: 1,
      chainBackend: 'offline',
      hydraNodeImage: HYDRA_NODE_IMAGE,
    });
    if (!taken.has(`hexcore-h${head.id}-n0`)) {
      try {
        await start(client, head.id, progress);
        return head;
      } catch (error) {
        // Taken after the listing above.
        if (!(error instanceof NameTaken)) throw error;
      }
    }
    await client.deleteHead(head.id);
  }
  throw new CliError(
    'Every head number tried is used by containers of another installation.',
    'Run "docker ps -a --filter name=hexcore-h" to see them, then run "hydraone head up" again.',
  );
}

async function start(client: HexcoreClient, headId: number, progress: Progress): Promise<void> {
  let head = await client.head(headId);
  if (head.status === 'RUNNING') return;
  if (head.status !== 'STARTING') {
    progress(`Starting head ${headId}...`);
    try {
      await client.startHead(headId);
    } catch (error) {
      if (error instanceof HexcoreError) {
        if (error.code === 'CONTAINER_NOT_OWNED') throw new NameTaken(headId);
        throw new CliError(`Head ${headId} did not start: ${error.message}`, AGAIN);
      }
      // The request timed out during a long image pull; Hexcore carries on, so keep polling.
    }
  }
  const deadline = Date.now() + START_TIMEOUT_MS;
  for (;;) {
    head = await client.head(headId);
    if (head.status === 'RUNNING') return;
    if (head.status === 'FAILED' || Date.now() > deadline) {
      throw new CliError(`Head ${headId} did not start: ${head.lastError ?? `status is ${head.status}`}`, AGAIN);
    }
    await sleep(500);
  }
}

/** Gets a node token, waits for funds and records the connection. */
async function finish(
  config: DevkitConfig,
  project: Project,
  client: HexcoreClient,
  headId: number,
  previous: HeadConnection | undefined,
  progress: Progress,
): Promise<ReadyHead> {
  const reusable = previous?.headId === headId && (await client.acceptsToken(headId, previous.nodeToken));
  const nodeToken = reusable ? previous.nodeToken : await client.createToken(headId);

  // A node reports RUNNING a few seconds before its snapshot holds the starting UTxO.
  progress('Waiting for the head to hold funds...');
  const deadline = Date.now() + UTXO_TIMEOUT_MS;
  let utxo: Utxo | undefined;
  while (!utxo || Object.keys(utxo).length === 0) {
    if (Date.now() > deadline) {
      throw new CliError(
        `Head ${headId} is running but its snapshot is still empty.`,
        'Run "hydraone head reset", or read the container logs with "docker logs".',
      );
    }
    await sleep(300);
    utxo = await client.utxo(headId, nodeToken);
  }

  const url = nodeUrl(client.port, headId);
  await writeConnection(project, {
    headId,
    nodeUrl: url,
    nodeToken,
    nodeSigningKeyPath: join(config.stateDir, 'heads', `head-${headId}`, 'keys', 'n0.cardano.sk'),
  });
  return { headId, nodeUrl: url, connectionFile: project.headFile };
}
