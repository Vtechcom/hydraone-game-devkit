// The real game server as a process, and WebSocket players for it. No head is needed: versus
// play never touches it, so the server is pointed at a closed port and turns are seeded.
import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import Database from 'better-sqlite3'
import { WebSocket } from 'ws'

import { createReplay, type Replay } from '../../templates/payment/src/match/replay.ts'
import { SOCKET_PATH, type Command, type ServerEvent } from '../../templates/payment/src/match/protocol.ts'
import type { CarInput } from '../../templates/payment/src/game/versus.ts'
import { createWallet, signData } from '../payment/support/wallet.ts'
import { autopilot } from './autopilot.ts'

const templateDir = fileURLToPath(new URL('../../templates/payment/', import.meta.url))

export async function waitFor(what: string, check: () => boolean | Promise<boolean>, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}.`)
    await sleep(20)
  }
}

async function freePort(): Promise<number> {
  const server = createServer()
  await once(server.listen(0, '127.0.0.1'), 'listening')
  const { port } = server.address() as AddressInfo
  await once(server.close(), 'close')
  return port
}

type EventOf<T extends ServerEvent['type']> = Extract<ServerEvent, { type: T }>

export interface Socket {
  events: ServerEvent[]
  raw: WebSocket
  send(command: Command | Record<string, unknown> | string): void
  /** The first event of a type that no earlier call returned. */
  next<T extends ServerEvent['type']>(type: T, timeoutMs?: number): Promise<EventOf<T>>
  closed: Promise<number>
  close(): Promise<number>
}

export async function createGame() {
  const dataDir = mkdtempSync(join(tmpdir(), 'match-test-'))
  const port = await freePort()
  const closedPort = await freePort()
  const base = `http://127.0.0.1:${port}`
  const sockets = new Set<WebSocket>()
  let server: ChildProcess | undefined
  let output = ''

  async function start(): Promise<void> {
    server = spawn(process.execPath, ['--experimental-strip-types', 'server/index.ts'], {
      cwd: templateDir,
      env: {
        PATH: process.env['PATH'],
        HYDRA_NODE_URL: `ws://127.0.0.1:${closedPort}`,
        HYDRA_NODE_TOKEN: 'no-node',
        STUDIO_ADDRESS: createWallet().address,
        HOST_ORIGINS: 'http://localhost:4400',
        SESSION_SECRET: 'test-only-session-secret',
        DATA_DIR: dataDir,
        PORT: String(port),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    server.stdout!.on('data', (chunk: Buffer) => (output += chunk.toString()))
    server.stderr!.on('data', (chunk: Buffer) => (output += chunk.toString()))
    await waitFor('the game server', async () => {
      if (server!.exitCode !== null) throw new Error(`The game server stopped:\n${output}`)
      return (await fetch(`${base}/healthz`).catch(() => null))?.status === 200
    })
  }

  async function stop(signal: NodeJS.Signals = 'SIGTERM'): Promise<void> {
    if (!server || server.exitCode !== null || server.signalCode !== null) return
    const exited = once(server, 'exit')
    server.kill(signal)
    await exited
  }

  async function call<T>(method: string, path: string, token?: string, body?: unknown) {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    return { status: response.status, body: (await response.json()) as T }
  }

  function database<T>(use: (db: Database.Database) => T): T {
    const db = new Database(join(dataDir, 'game.db'))
    try {
      return use(db)
    } finally {
      db.close()
    }
  }

  /** Holds the write lock of the database, as another program on the file would. */
  function lock(): () => void {
    const db = new Database(join(dataDir, 'game.db'))
    db.exec('BEGIN IMMEDIATE')
    return () => {
      db.exec('ROLLBACK')
      db.close()
    }
  }

  /** A socket that has not said anything yet. Resolves when it is open or refused. */
  async function open(origin: string = base, options: { autoPong?: boolean } = {}): Promise<Socket> {
    const raw = new WebSocket(base.replace('http', 'ws') + SOCKET_PATH, { origin, ...options })
    sockets.add(raw)
    const events: ServerEvent[] = []
    const taken = new Set<ServerEvent>()
    raw.on('message', (data: Buffer) => events.push(JSON.parse(data.toString()) as ServerEvent))
    const closed = new Promise<number>((resolve) => raw.on('close', resolve))
    await new Promise<void>((resolve, reject) => {
      raw.once('open', resolve)
      raw.once('error', reject)
    })
    raw.on('error', () => undefined)
    return {
      events,
      raw,
      closed,
      send: (command) => raw.send(typeof command === 'string' ? command : JSON.stringify(command)),
      async next<T extends ServerEvent['type']>(type: T, timeoutMs = 20_000) {
        const find = () => events.find((event): event is EventOf<T> => event.type === type && !taken.has(event))
        await waitFor(`a "${type}" event (got ${events.map((event) => event.type).join(', ')})`, () => find() !== undefined, timeoutMs)
        const event = find()!
        taken.add(event)
        return event
      },
      close() {
        raw.close()
        return closed
      },
    }
  }

  /** A signed-in player with `turns` turns, seeded in the database. */
  async function player(turns = 3) {
    const wallet = createWallet()
    const challenge = await call<{ nonce: string; payload: string }>('POST', '/api/auth/challenge', undefined, {
      address: wallet.address,
    })
    const verified = await call<{ token: string }>('POST', '/api/auth/verify', undefined, {
      address: wallet.address,
      nonce: challenge.body.nonce,
      ...signData(wallet, challenge.body.payload),
    })
    const token = verified.body.token
    database((db) => db.prepare('INSERT INTO players (address, turns) VALUES (?, ?)').run(wallet.address, turns))
    const row = <T>(sql: string) => database((db) => db.prepare(sql).get(wallet.address) as T | undefined)

    return {
      address: wallet.address,
      token,
      turns: () => row<{ turns: number }>('SELECT turns FROM players WHERE address = ?')!.turns,
      coins: () => row<{ coins: number }>('SELECT coins FROM players WHERE address = ?')!.coins,
      rating: () => row<{ rating: number }>('SELECT rating FROM ratings WHERE player = ?')?.rating ?? 1000,
      /** Signs in on a new socket and waits to hear where the player stands. */
      async connect(matchId?: string, options?: { autoPong?: boolean }): Promise<Socket> {
        const socket = await open(undefined, options)
        socket.send({ type: 'hello', token, ...(matchId === undefined ? {} : { matchId }) })
        await socket.next('welcome')
        // After the welcome comes the room, race or result, or "left" for none of them. Take that
        // "left" here, so that a later next('left') waits for one a test has caused.
        await waitFor('the state after the welcome', () => socket.events.length > 1)
        if (socket.events[1]!.type === 'left') await socket.next('left')
        return socket
      },
    }
  }

  await start()
  return {
    base,
    start,
    stop,
    call,
    open,
    player,
    database,
    lock,
    output: () => output,
    async destroy(): Promise<void> {
      sockets.forEach((socket) => socket.terminate())
      await stop('SIGKILL')
      rmSync(dataDir, { recursive: true, force: true })
    },
  }
}

export type Game = Awaited<ReturnType<typeof createGame>>
export type Player = Awaited<ReturnType<Game['player']>>

export type Accepted = [slot: number, tick: number, input: CarInput]

export interface AutoDriver {
  replay: Replay
  /** Own inputs the server accepted and every input it sent for other drivers. */
  accepted(): Accepted[]
  stop(): void
}

/** Drives a race with the autopilot the way the browser does: predict, send, follow the acks. */
export function drive(socket: Socket, race: EventOf<'race'>): AutoDriver {
  const me = race.you
  const replay = createReplay(
    race.seed,
    race.cars.filter((car) => !car.bot).map((car) => car.slot),
  )
  const own = new Map<number, { tick: number; input: CarInput; acked: boolean }>()
  const others: Accepted[] = []
  const startedAt = performance.now() - (race.tick * 1000) / 60
  let decided = 0
  let seq = 0

  socket.raw.on('message', (data: Buffer) => {
    const event = JSON.parse(data.toString()) as ServerEvent
    if (event.type === 'input') {
      const input: CarInput = { direction: event.direction, use: event.use }
      others.push([event.slot, event.tick, input])
      replay.set(event.slot, event.tick, input)
    } else if (event.type === 'ack') {
      const entry = own.get(event.seq)!
      const from = Math.min(entry.tick, event.tick ?? entry.tick)
      if (event.tick === null) own.delete(event.seq)
      else Object.assign(entry, { tick: event.tick, acked: true })
      replay.replace(me, new Map([...own.values()].map(({ tick, input }) => [tick, input])), from)
    }
  })

  const timer = setInterval(() => {
    const target = Math.floor(((performance.now() - startedAt) * 60) / 1000)
    replay.advance(Math.min(target, decided))
    while (replay.state.tick < target) {
      const tick = replay.state.tick + 1
      const input = tick > decided ? autopilot(replay.state, me) : undefined
      if (input) {
        own.set(++seq, { tick, input, acked: false })
        replay.set(me, tick, input)
        socket.send({ type: 'input', seq, tick, direction: input.direction, use: input.use === true })
      }
      decided = Math.max(decided, tick)
      replay.advance(tick)
      if (replay.state.tick < tick) break
    }
  }, 8)

  return {
    replay,
    accepted: () => [
      ...[...own.values()].filter((entry) => entry.acked).map(({ tick, input }): Accepted => [me, tick, input]),
      ...others,
    ],
    stop: () => clearInterval(timer),
  }
}
