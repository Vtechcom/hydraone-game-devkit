// The real game server, on Node.js or on "wrangler dev", and WebSocket players for it. No head is
// needed: versus play never touches it, so the server is pointed at a closed port and turns are seeded.
import { once } from 'node:events'
import { createServer, type AddressInfo } from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'

import Database from 'better-sqlite3'
import { WebSocket } from 'ws'

import { createReplay, type Replay } from '../../templates/payment/src/match/replay.ts'
import { SOCKET_PATH, type Command, type Pong, type ServerEvent } from '../../templates/payment/src/match/protocol.ts'
import type { CarInput } from '../../templates/payment/src/game/versus.ts'
import { createGame as createServerGame, type Target } from '../payment/support/game.ts'
import { createWallet } from '../payment/support/wallet.ts'
import { autopilot } from './autopilot.ts'

export type { Target }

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
  /** What the server sent, apart from its pings. */
  events: ServerEvent[]
  raw: WebSocket
  send(command: Command | Record<string, unknown> | string): void
  /** The first event of a type that no earlier call returned. */
  next<T extends ServerEvent['type']>(type: T, timeoutMs?: number): Promise<EventOf<T>>
  closed: Promise<number>
  close(): Promise<number>
}

export interface OpenOptions {
  /** False: answers no ping, of the WebSocket protocol or of the game. */
  autoPong?: boolean
  headers?: Record<string, string>
  path?: string
}

export async function createGame(target: Target = 'node') {
  const server = await createServerGame({
    target,
    nodeUrl: `ws://127.0.0.1:${await freePort()}`,
    nodeToken: 'no-node',
    headStatus: null,
  })
  const base = server.url
  const sockets = new Set<WebSocket>()
  const { sql } = server

  /** Makes every write of a race fail, until the returned function is called. */
  async function lock(): Promise<() => Promise<void>> {
    if (target === 'node') {
      // As another program holding the file would.
      const db = new Database(server.databaseFile())
      db.exec('BEGIN IMMEDIATE')
      return () => {
        db.exec('ROLLBACK')
        db.close()
        return Promise.resolve()
      }
    }
    // Only the Durable Object opens its database, so here the database itself refuses.
    const triggers = ['players', 'match_players', 'matches'].flatMap((table) =>
      ['INSERT', 'UPDATE', 'DELETE'].map((change) => ({ name: `locked_${table}_${change}`, table, change })),
    )
    for (const { name, table, change } of triggers) {
      await sql(`CREATE TRIGGER ${name} BEFORE ${change} ON ${table} BEGIN SELECT RAISE(ABORT, 'database is locked'); END`)
    }
    return async () => {
      for (const { name } of triggers) await sql(`DROP TRIGGER ${name}`)
    }
  }

  /** A socket that has not said anything yet. Resolves when it is open or refused. */
  async function open(origin: string = server.pageOrigin, options: OpenOptions = {}): Promise<Socket> {
    const { autoPong = true, headers = {}, path = SOCKET_PATH } = options
    const raw = new WebSocket(base.replace('http', 'ws') + path, { origin, autoPong, headers })
    sockets.add(raw)
    const events: ServerEvent[] = []
    const taken = new Set<ServerEvent>()
    raw.on('message', (data: Buffer) => {
      const event = JSON.parse(data.toString()) as ServerEvent
      if (event.type !== 'ping') return events.push(event)
      // As the page does. One that has stopped answering answers neither kind of ping.
      if (autoPong) raw.send(JSON.stringify({ type: 'pong', id: event.id } satisfies Pong))
      return 0
    })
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
    const { token } = await server.login(wallet)
    await sql('INSERT INTO players (address, turns) VALUES (?, ?)', wallet.address, turns)
    const row = async <T>(query: string) => (await sql<T>(query, wallet.address))[0]

    return {
      address: wallet.address,
      token,
      turns: async () => (await row<{ turns: number }>('SELECT turns FROM players WHERE address = ?'))!.turns,
      coins: async () => (await row<{ coins: number }>('SELECT coins FROM players WHERE address = ?'))!.coins,
      rating: async () => (await row<{ rating: number }>('SELECT rating FROM ratings WHERE player = ?'))?.rating ?? 1000,
      /** Signs in on a new socket and waits to hear where the player stands. */
      async connect(matchId?: string, options?: OpenOptions): Promise<Socket> {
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

  return {
    target,
    base,
    /** The close code a browser sees when the server cuts it off: Workers can only close. */
    cutOff: target === 'node' ? 1006 : 1001,
    start: () => server.start(),
    stop: server.stop,
    call: server.call,
    open,
    player,
    sql,
    lock,
    output: server.output,
    /** Cloudflare only: the object is thrown away with everything it holds, as for a new deployment. */
    replaceObject: () => fetch(`${base}/api/__test/replace`).then(() => undefined, () => undefined),
    async destroy(): Promise<void> {
      sockets.forEach((socket) => socket.terminate())
      await server.destroy()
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
