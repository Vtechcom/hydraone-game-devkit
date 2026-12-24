// Runs the template's game server as a real process and talks to its HTTP API: on Node.js, or on
// "wrangler dev", which runs the Cloudflare runtime on this machine and needs no account.
import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { appendFileSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import Database from 'better-sqlite3'

import { head } from './env.ts'
import { createWallet, signData, signTx, type TestWallet } from './wallet.ts'

export const templateDir = fileURLToPath(new URL('../../../templates/payment/', import.meta.url))

export type Target = 'node' | 'cloudflare'

const wranglerBin = join(dirname(createRequire(import.meta.url).resolve('wrangler/package.json')), 'bin', 'wrangler.js')
const workerEntry = fileURLToPath(new URL('cloudflare-entry.ts', import.meta.url))

export interface ApiOrder {
  orderId: string
  status: string
  txId: string
  txCbor: string
  expiresAt: string
  productId: string
  amount: number
}

export interface Me {
  turns: number
  coins: number
  items: string[]
  equippedSkin: string | null
  balanceLovelace: string | null
  openOrder: ApiOrder | null
  openRun: { runId: string } | null
}

export interface ApiResponse<T> {
  status: number
  body: T & { error?: { code: string; message: string } }
}

// Generous: every start and reconnect replays the head's history, which grows as the head is used.
export async function waitFor(
  what: string,
  check: () => boolean | Promise<boolean>,
  intervalMs = 20,
  timeoutMs = 60_000,
) {
  const deadline = Date.now() + timeoutMs
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}.`)
    await sleep(intervalMs)
  }
}

/** For checks that call the API as a player: slower than the server's rate limit refills. */
export const PLAYER_POLL_MS = 500

async function freePort(): Promise<number> {
  const server = createServer()
  await once(server.listen(0, '127.0.0.1'), 'listening')
  const { port } = server.address() as AddressInfo
  await once(server.close(), 'close')
  return port
}

export interface GameOptions {
  target: Target
  nodeUrl?: string
  nodeToken?: string
  /** The head status the server must report to count as started. Null: it has no node to reach. */
  headStatus?: string | null
  /** Cloudflare only: so many objects of the game fail while they start. */
  failStarts?: number
  /** PAYMENTS=off: the server is told of no head at all. */
  payments?: 'off'
  /** Cloudflare only: how long the connection to the head is kept after a request. */
  idleMs?: number
  /** BATCHER_URL, for deposits and withdrawals. */
  batcherUrl?: string
}

export async function createGame(options: GameOptions) {
  const { target, nodeUrl, nodeToken, headStatus = 'Open', failStarts = 0, payments, idleMs, batcherUrl } = options
  const dataDir = mkdtempSync(join(tmpdir(), 'payment-test-'))
  const studio = createWallet()
  const port = await freePort()
  const base = `http://127.0.0.1:${port}`
  // A Worker counts as production, which takes exact https origins and a random secret.
  const hostOrigin = target === 'node' ? 'http://localhost:4400' : 'https://host.example'
  const settings: Record<string, string> = {
    ...(payments === 'off'
      ? { PAYMENTS: 'off' }
      : { HYDRA_NODE_URL: nodeUrl ?? head.url, HYDRA_NODE_TOKEN: nodeToken ?? head.token, STUDIO_ADDRESS: studio.address }),
    HOST_ORIGINS: hostOrigin,
    ...(batcherUrl ? { BATCHER_URL: batcherUrl } : {}),
    ...(target === 'node'
      ? { SESSION_SECRET: 'test-only-session-secret', DATA_DIR: dataDir, PORT: String(port) }
      : {
          SESSION_SECRET: randomBytes(32).toString('hex'),
          PUBLIC_ORIGIN: 'https://game.example',
          TEST_FAIL_STARTS: String(failStarts),
          ...(idleMs ? { TEST_IDLE_MS: String(idleMs) } : {}),
        }),
  }
  let server: ChildProcess | undefined
  /** Set PAYMENT_LOG to a file to follow what the servers print. */
  let output = ''
  const collect = (chunk: Buffer) => {
    output += chunk.toString()
    if (process.env['PAYMENT_LOG']) appendFileSync(process.env['PAYMENT_LOG'], chunk)
  }

  function spawnNode(): ChildProcess {
    return spawn(process.execPath, ['--experimental-strip-types', 'server/index.ts'], {
      cwd: templateDir,
      env: { PATH: process.env['PATH'], ...settings },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  }

  async function spawnWrangler(): Promise<ChildProcess> {
    // A file, so that no secret shows in the process list or in wrangler's own list of variables.
    const envFile = join(dataDir, 'worker.env')
    writeFileSync(envFile, Object.entries(settings).map(([name, value]) => `${name}=${value}\n`).join(''), { mode: 0o600 })
    const args = [
      // The config of the template, with the tests' entry in place of its own.
      ...[wranglerBin, 'dev', workerEntry, '--config', 'wrangler.jsonc'],
      ...['--ip', '127.0.0.1', '--port', String(port), '--inspector-port', String(await freePort())],
      ...['--persist-to', join(dataDir, 'state'), '--env-file', envFile, '--show-interactive-dev-session=false'],
    ]
    return spawn(process.execPath, args, {
      cwd: templateDir,
      // Its own group, so that stopping takes workerd along. An empty HOME, so that no account of
      // this machine can be reached.
      detached: true,
      env: {
        PATH: process.env['PATH'],
        HOME: join(dataDir, 'home'),
        // The build writes the headers of the static files from it.
        HOST_ORIGINS: hostOrigin,
        CI: 'true',
        WRANGLER_SEND_METRICS: 'false',
        CLOUDFLARE_CF_FETCH_ENABLED: 'false',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  }

  const running = () => server !== undefined && server.exitCode === null && server.signalCode === null
  /** The server and, on Cloudflare, the processes it started. */
  const signalAll = (signal: NodeJS.Signals | 0) => {
    try {
      if (target === 'node') return server!.kill(signal)
      return process.kill(-server!.pid!, signal)
    } catch {
      return false
    }
  }
  const killOnExit = () => void signalAll('SIGKILL')

  async function spawnServer(): Promise<void> {
    server = target === 'node' ? spawnNode() : await spawnWrangler()
    process.once('exit', killOnExit)
    server.stdout!.on('data', collect)
    server.stderr!.on('data', collect)
  }

  /** Cloudflare only: starts the server again and sends it no request at all. */
  async function startQuietly(): Promise<void> {
    const before = output.length
    await spawnServer()
    await waitFor('wrangler to listen', () => output.slice(before).includes('Ready on'))
  }

  /** Waits until the server has the head state the node reports. */
  async function start(expected: string | null = headStatus): Promise<void> {
    await spawnServer()
    const sells = settings['PAYMENTS'] !== 'off'
    await waitFor('the game server to reach the head', async () => {
      // wrangler stays up when the build fails, and then answers nothing.
      if (!running() || output.includes('Build failed')) throw new Error(`The game server stopped:\n${output}`)
      // On Cloudflare /healthz wakes nothing: a request the UI starts with has the head connected.
      // Not where no head state is waited for.
      if (target === 'cloudflare' && sells && expected !== null) {
        await fetch(`${base}/api/catalog`, { signal: AbortSignal.timeout(5_000) }).catch(() => null)
      }
      // With a timeout: a runtime that is still starting can take a request and never answer it.
      const health = await fetch(`${base}/healthz`, { signal: AbortSignal.timeout(5_000) }).catch(() => null)
      if (!health?.ok) return false
      if (!sells) return true
      return ((await health.json()) as { head: { status: string | null } }).head.status === expected
    })
  }

  /** From the next start on the server sells nothing, on the same database and with the same node. */
  const turnPaymentsOff = () => {
    settings['PAYMENTS'] = 'off'
  }

  async function stop(signal: NodeJS.Signals = 'SIGTERM'): Promise<void> {
    if (!running()) return
    const exited = once(server!, 'exit')
    signalAll(signal)
    await exited
    if (target === 'cloudflare') await waitFor('workerd to stop', () => !signalAll(0))
    process.removeListener('exit', killOnExit)
  }

  async function call<T>(method: string, path: string, token?: string, body?: unknown): Promise<ApiResponse<T>> {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    return { status: response.status, body: (await response.json()) as ApiResponse<T>['body'] }
  }

  async function login(wallet: TestWallet) {
    const challenge = await call<{ nonce: string; payload: string }>('POST', '/api/auth/challenge', undefined, {
      address: wallet.address,
    })
    const verified = await call<{ token: string }>('POST', '/api/auth/verify', undefined, {
      address: wallet.address,
      nonce: challenge.body.nonce,
      ...signData(wallet, challenge.body.payload),
    })
    const token = verified.body.token
    if (!token) throw new Error(`Sign-in failed with status ${verified.status}.`)

    return {
      wallet,
      token,
      me: async () => (await call<Me>('GET', '/api/me', token)).body,
      buy: (productId = 'turns-5') => call<ApiOrder>('POST', '/api/orders', token, { productId }),
      order: (id: string) => call<ApiOrder>('GET', `/api/orders/${id}`, token),
      submit: (id: string, txCbor: string) => call<ApiOrder>('POST', `/api/orders/${id}/submit`, token, { txCbor }),
      sign: (order: ApiOrder) => signTx(order.txCbor, wallet.paymentKey),
    }
  }

  function databaseFile(): string {
    if (target === 'node') return join(dataDir, 'game.db')
    const objects = join(dataDir, 'state', 'v3', 'do', 'payment-game-Game')
    const name = readdirSync(objects).find((file) => file.endsWith('.sqlite') && file !== 'metadata.sqlite')
    return join(objects, name!)
  }

  /** Reads or prepares the server's database, while it is stopped or between requests. */
  async function sql<Row>(query: string, ...params: (string | number)[]): Promise<Row[]> {
    // A running Worker keeps its database to itself, so it runs the statement.
    if (target === 'cloudflare' && running()) {
      const response = await fetch(`${base}/api/__test/sql`, { method: 'POST', body: JSON.stringify({ query, params }) })
      if (!response.ok) throw new Error(`The statement failed: ${await response.text()}`)
      return (await response.json()) as Row[]
    }
    const db = new Database(databaseFile())
    try {
      const statement = db.prepare<unknown[], Row>(query)
      if (statement.reader) return statement.all(...params)
      statement.run(...params)
      return []
    } finally {
      db.close()
    }
  }

  /** Cloudflare only: from now on nothing the server writes counts as on disk. */
  const holdDisk = () => fetch(`${base}/api/__test/hold-disk`)

  /** Cloudflare only: which object answers, and what of its alarm. Connects to no head. */
  const state = async () =>
    (await (await fetch(`${base}/api/__test/state`)).json()) as {
      instance: string
      alarm: number | null
      alarmRuns: number
    }
  const deleteAlarm = () => fetch(`${base}/api/__test/delete-alarm`)
  /** Cloudflare only: from now on the server's statements with this text fail. */
  const breakSql = (text: string) => fetch(`${base}/api/__test/break?sql=${encodeURIComponent(text)}`)

  async function destroy(): Promise<void> {
    await stop('SIGKILL')
    rmSync(dataDir, { recursive: true, force: true })
  }

  // A server that never becomes ready must not stay behind: no test gets a handle to stop it.
  await start().catch(async (error: unknown) => {
    await destroy()
    throw error
  })

  return {
    studio,
    url: base,
    hostOrigin,
    /** What a browser sends as its origin on the page of this game. */
    pageOrigin: target === 'node' ? base : 'https://game.example',
    databaseFile,
    call,
    login,
    start,
    startQuietly,
    turnPaymentsOff,
    stop,
    sql,
    holdDisk,
    state,
    deleteAlarm,
    breakSql,
    output: () => output,
    destroy,
  }
}

export type Game = Awaited<ReturnType<typeof createGame>>
