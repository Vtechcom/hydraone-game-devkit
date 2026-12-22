// Runs the template's game server as a real process and talks to its HTTP API.
import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import Database from 'better-sqlite3'

import { head } from './env.ts'
import { createWallet, signData, signTx, type TestWallet } from './wallet.ts'

export const templateDir = fileURLToPath(new URL('../../../templates/payment/', import.meta.url))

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
export async function waitFor(what: string, check: () => boolean | Promise<boolean>, intervalMs = 20) {
  const deadline = Date.now() + 60_000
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

export async function createGame(options: { nodeUrl?: string } = {}) {
  const dataDir = mkdtempSync(join(tmpdir(), 'payment-test-'))
  const studio = createWallet()
  const port = await freePort()
  const base = `http://127.0.0.1:${port}`
  let server: ChildProcess | undefined
  let output = ''

  /** Waits until the server has the head state the node reports. */
  async function start(headStatus = 'Open'): Promise<void> {
    server = spawn(process.execPath, ['--experimental-strip-types', 'server/index.ts'], {
      cwd: templateDir,
      env: {
        PATH: process.env['PATH'],
        HYDRA_NODE_URL: options.nodeUrl ?? head.url,
        HYDRA_NODE_TOKEN: head.token,
        STUDIO_ADDRESS: studio.address,
        HOST_ORIGINS: 'http://localhost:4400',
        SESSION_SECRET: 'test-only-session-secret',
        DATA_DIR: dataDir,
        PORT: String(port),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    server.stdout!.on('data', (chunk: Buffer) => (output += chunk.toString()))
    server.stderr!.on('data', (chunk: Buffer) => (output += chunk.toString()))
    await waitFor('the game server to reach the head', async () => {
      if (server!.exitCode !== null) throw new Error(`The game server stopped:\n${output}`)
      const health = await fetch(`${base}/healthz`).catch(() => null)
      if (!health) return false
      return ((await health.json()) as { head: { status: string | null } }).head.status === headStatus
    })
  }

  async function stop(signal: NodeJS.Signals = 'SIGTERM'): Promise<void> {
    if (!server || server.exitCode !== null || server.signalCode !== null) return
    const exited = once(server, 'exit')
    server.kill(signal)
    await exited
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

  /** Reads or prepares the server's database while it is stopped, or between requests. */
  function database<T>(use: (db: Database.Database) => T): T {
    const db = new Database(join(dataDir, 'game.db'))
    try {
      return use(db)
    } finally {
      db.close()
    }
  }

  await start()

  return {
    studio,
    url: base,
    call,
    login,
    start,
    stop,
    database,
    output: () => output,
    async destroy(): Promise<void> {
      await stop('SIGKILL')
      rmSync(dataDir, { recursive: true, force: true })
    },
  }
}

export type Game = Awaited<ReturnType<typeof createGame>>
