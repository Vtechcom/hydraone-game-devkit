// Two players on a real offline head buy turns and race each other: the winner gets exactly 1.8 ADA,
// and what is not set aside reaches the studio. The server is the one of templates/prizes/.game, on
// both runtimes of the template unless PRIZES_TARGET picks one. The head comes from the global setup of
// the integration project.
import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { readFileSync, writeFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { WebSocket } from 'ws'

import { setValue } from '../../templates/prizes/.game/server/cloudflare/wrangler-config.ts'
import { SOCKET_PATH, type Command, type ServerEvent } from '../../templates/prizes/.game/src/match/protocol.ts'
import { connectChain, type Chain } from '../payment/support/chain.ts'
import { head } from '../payment/support/env.ts'
import { createWallet, signData, signTx, type TestWallet } from '../payment/support/wallet.ts'

const game = fileURLToPath(new URL('../../templates/prizes/.game/', import.meta.url))
const wranglerBin = join(dirname(createRequire(import.meta.url).resolve('wrangler/package.json')), 'bin', 'wrangler.js')
const picked = process.env['PRIZES_TARGET']

async function waitFor(what: string, check: () => boolean | Promise<boolean>, timeoutMs = 60_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}.`)
    await sleep(100)
  }
}

describe.each(picked ? [picked] : ['node', 'cloudflare'])('prizes on %s', (target) => {
  const studio = createWallet()
  const sockets: WebSocket[] = []
  let base = ''
  let pageOrigin = ''
  let dataDir = ''
  let output = ''
  let server: ChildProcess | undefined
  let chain: Chain

  async function freePort(): Promise<number> {
    const probe = createServer()
    await once(probe.listen(0, '127.0.0.1'), 'listening')
    const { port } = probe.address() as AddressInfo
    await once(probe.close(), 'close')
    return port
  }

  async function spawnServer(port: number): Promise<ChildProcess> {
    const settings = {
      HYDRA_NODE_URL: head.url,
      HYDRA_NODE_TOKEN: head.token,
      STUDIO_ADDRESS: studio.address,
      SESSION_SECRET: randomBytes(32).toString('hex'),
    }
    if (target === 'node') {
      return spawn(process.execPath, ['--experimental-strip-types', 'server/index.ts'], {
        cwd: game,
        env: {
          PATH: process.env['PATH'],
          ...settings,
          HOST_ORIGINS: 'http://localhost:4400',
          DATA_DIR: dataDir,
          PORT: String(port),
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    }
    // The config of the template with a build command of its own: the shims of node_modules/.bin,
    // which "npm run" uses, do not work through the link of .game.
    const build =
      'node node_modules/vite/bin/vite.js build --outDir dist/cloudflare && ' +
      'node --experimental-strip-types server/cloudflare/assets.ts'
    const config = readFileSync(join(game, 'wrangler.jsonc'), 'utf8')
    writeFileSync(join(game, 'wrangler.test.jsonc'), setValue(config, ['build', 'command'], build))
    // A file, so that no secret shows in the process list.
    const envFile = join(dataDir, 'worker.env')
    const worker = {
      ...settings,
      HOST_ORIGINS: 'https://host.example',
      PUBLIC_ORIGIN: 'https://game.example',
      PRIZE_WALLET_KEY: randomBytes(32).toString('hex'),
    }
    writeFileSync(envFile, Object.entries(worker).map(([name, value]) => `${name}=${value}\n`).join(''), {
      mode: 0o600,
    })
    const args = [
      ...[wranglerBin, 'dev', '--config', 'wrangler.test.jsonc'],
      ...['--ip', '127.0.0.1', '--port', String(port), '--inspector-port', String(await freePort())],
      ...['--persist-to', join(dataDir, 'state'), '--env-file', envFile, '--show-interactive-dev-session=false'],
    ]
    // Its own group, so that stopping takes workerd along. An empty HOME, so that no account of this
    // machine can be reached.
    return spawn(process.execPath, args, {
      cwd: game,
      detached: true,
      env: {
        PATH: process.env['PATH'],
        HOME: join(dataDir, 'home'),
        HOST_ORIGINS: 'https://host.example',
        CI: 'true',
        WRANGLER_SEND_METRICS: 'false',
        CLOUDFLARE_CF_FETCH_ENABLED: 'false',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  }

  beforeAll(async () => {
    chain = await connectChain()
    dataDir = await mkdtemp(join(tmpdir(), 'prizes-test-'))
    const port = await freePort()
    base = `http://127.0.0.1:${port}`
    pageOrigin = target === 'node' ? base : 'https://game.example'
    server = await spawnServer(port)
    server.stdout!.on('data', (chunk: Buffer) => (output += chunk.toString()))
    server.stderr!.on('data', (chunk: Buffer) => (output += chunk.toString()))
    await waitFor(
      'the server to reach the head',
      async () => {
        if (server!.exitCode !== null || output.includes('Build failed')) throw new Error(`The server stopped:\n${output}`)
        // On Cloudflare /healthz wakes nothing: a request the page starts with connects the head.
        await fetch(`${base}/api/catalog`, { signal: AbortSignal.timeout(5_000) }).catch(() => null)
        const health = await fetch(`${base}/healthz`, { signal: AbortSignal.timeout(5_000) }).catch(() => null)
        return health?.ok === true && ((await health.json()) as { head: { status: string } }).head.status === 'Open'
      },
      120_000,
    )
  })

  afterAll(async () => {
    sockets.forEach((socket) => socket.terminate())
    if (server && server.exitCode === null) {
      const exited = once(server, 'exit')
      if (target === 'node') server.kill('SIGKILL')
      else process.kill(-server.pid!, 'SIGKILL')
      await exited
    }
    await chain?.close()
    await rm(dataDir, { recursive: true, force: true })
  })

  async function call<T>(method: string, path: string, token?: string, body?: unknown): Promise<T> {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    if (!response.ok) throw new Error(`${method} ${path} answered ${response.status}: ${await response.text()}`)
    return (await response.json()) as T
  }

  interface Me {
    turns: number
    coins: number
    balanceLovelace: string
  }

  /** A signed-in player with 6 ADA in the head, who has bought the pack of 5 turns for 5 of them. */
  async function buyer(wallet: TestWallet = createWallet()) {
    await chain.fund(wallet.address, 6_000_000n)
    const { address } = wallet
    const challenge = await call<{ nonce: string; payload: string }>('POST', '/api/auth/challenge', undefined, {
      address,
    })
    const { token } = await call<{ token: string }>('POST', '/api/auth/verify', undefined, {
      address,
      nonce: challenge.nonce,
      ...signData(wallet, challenge.payload),
    })
    const order = await call<{ orderId: string; txCbor: string }>('POST', '/api/orders', token, { productId: 'turns-5' })
    await call('POST', `/api/orders/${order.orderId}/submit`, token, {
      txCbor: signTx(order.txCbor, wallet.paymentKey),
    })
    const me = () => call<Me>('GET', '/api/me', token)
    await waitFor('the turns', async () => (await me()).turns === 5)

    const events: ServerEvent[] = []
    const socket = new WebSocket(base.replace('http', 'ws') + SOCKET_PATH, { origin: pageOrigin })
    sockets.push(socket)
    socket.on('message', (data: Buffer) => {
      const event = JSON.parse(data.toString()) as ServerEvent
      if (event.type === 'ping') socket.send(JSON.stringify({ type: 'pong', id: event.id }))
      else events.push(event)
    })
    await once(socket, 'open')
    const send = (command: Command) => socket.send(JSON.stringify(command))
    async function next<T extends ServerEvent['type']>(type: T, timeoutMs?: number) {
      const find = () => events.find((event): event is Extract<ServerEvent, { type: T }> => event.type === type)
      await waitFor(`a "${type}" event`, () => find() !== undefined, timeoutMs)
      return find()!
    }
    send({ type: 'hello', token })
    await next('welcome')
    return { address, token, me, send, next }
  }

  it('pays the winner of a race between two buyers exactly 1.8 ADA, and the studio what is not set aside', async () => {
    const catalog = await call<{ prizes: { perDriverLovelace: string; wallet: string } }>('GET', '/api/catalog')
    expect(catalog.prizes.perDriverLovelace).toBe('900000')
    const { wallet } = catalog.prizes

    const host = await buyer()
    const guest = await buyer()
    const players = [host, guest]
    expect(await chain.balanceOf(wallet)).toBe(10_000_000n)
    host.send({ type: 'create' })
    const { code } = await host.next('room')
    guest.send({ type: 'join', code: code! })
    await guest.next('room')
    host.send({ type: 'start' })

    // Nobody steers: the race ends by itself, at the latest when the server ends it.
    const results = await Promise.all(players.map((player) => player.next('result', 200_000)))
    const places = results.map((result) => result.standings.find((standing) => standing.slot === result.you)!.place!)
    // Of a tie, the lower lane wins: the host's.
    const winner = places[1]! < places[0]! ? 1 : 0
    expect(results[winner]!.prize).toEqual({ lovelace: '1800000', paid: false })
    expect(results[1 - winner]!.prize).toBeUndefined()

    await players[winner]!.next('paid')
    // 6 ADA, less the pack of 5, and the prize.
    expect(await chain.balanceOf(players[winner]!.address)).toBe(2_800_000n)
    expect(await chain.balanceOf(players[1 - winner]!.address)).toBe(1_000_000n)
    expect(await chain.balanceOf(studio.address)).toBe(0n)

    // Two single runs: 10 ADA sold - 1.8 of prizes - 6 turns x 0.9 - 1 ADA.
    for (let i = 0; i < 2; i++) {
      const { runId } = await call<{ runId: string }>('POST', '/api/runs', host.token)
      await call('POST', `/api/runs/${runId}/finish`, host.token, { score: 1, coins: 0 })
    }
    // As the page does: it asks for the account, which connects a server that sleeps to the head.
    await waitFor('the studio to be paid', async () => {
      await host.me()
      return (await chain.balanceOf(studio.address)) > 0n
    })
    expect(await chain.balanceOf(studio.address)).toBe(1_800_000n)
    expect(await chain.balanceOf(wallet)).toBe(6_400_000n)
  }, 300_000)
})
