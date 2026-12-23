// The WebSocket in front of the lobby. Everything that arrives here is untrusted: it is
// limited in size and rate, checked field by field, and a bad client only loses its own
// connection.
import type { IncomingMessage, Server } from 'node:http'
import type { Duplex } from 'node:stream'

import { WebSocket, WebSocketServer, type RawData } from 'ws'

import { CLOSE_UNAUTHORIZED, SOCKET_PATH, type Command, type ServerEvent } from '../../src/match/protocol.ts'
import type { Sessions } from '../auth/session.ts'
import type { Connection, Lobby } from './lobby.ts'

const MAX_MESSAGE_BYTES = 1024
const HELLO_TIMEOUT_MS = 5_000
/** How long a closing socket may take to answer before it is cut off. */
const CLOSE_TIMEOUT_MS = 1_000
/** Connections that have not signed in yet. When there are more, the oldest is cut off. */
const MAX_WAITING = 100
/** Messages a player may send at once, and per second after that, over all their connections. */
const BURST = 60
const PER_SECOND = 30
const MAX_BAD_MESSAGES = 5
const PING_MS = 15_000
const MAX_UNSENT_BYTES = 1_000_000

const POLICY_VIOLATION = 1008

const isWhole = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

/** Returns the command a message holds, with no other fields, or null. */
export function parseCommand(data: string): Command | null {
  let json: unknown
  try {
    json = JSON.parse(data)
  } catch {
    return null
  }
  if (typeof json !== 'object' || json === null) return null
  const { type, token, matchId, code, name, seq, tick, direction, use } = json as Record<string, unknown>
  switch (type) {
    case 'hello':
      if (typeof token !== 'string') return null
      return typeof matchId === 'string' ? { type, token, matchId } : { type, token }
    case 'join':
      return typeof code === 'string' && code.length <= 16 ? { type, code } : null
    case 'name':
      return typeof name === 'string' && name.length <= 64 ? { type, name } : null
    case 'input':
      if (!isWhole(seq) || !isWhole(tick) || typeof use !== 'boolean') return null
      if (direction !== -1 && direction !== 0 && direction !== 1) return null
      return direction !== 0 || use ? { type, seq, tick, direction, use } : null
    case 'leave':
      return typeof matchId === 'string' ? { type, matchId } : { type }
    case 'create':
    case 'quick':
    case 'start':
      return { type }
    default:
      return null
  }
}

/** The page of the game is served by this server, so a browser sends this server as its origin. */
function sameOrigin({ headers }: IncomingMessage): boolean {
  const { origin, host } = headers
  return origin !== undefined && URL.canParse(origin) && new URL(origin).host === host
}

function refuse(socket: Duplex, status: string): void {
  // After an upgrade no timeout of the HTTP server applies, so a client that keeps its side
  // open would hold the socket for good.
  socket.once('finish', () => socket.destroy())
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`)
}

/** What is left of a message allowance, and when it was last counted. */
interface Budget {
  left: number
  at: number
}

// A monotonic clock: setting the system clock back must not empty anyone's budget.
const fullBudget = (): Budget => ({ left: BURST, at: performance.now() })

function refill(budget: Budget): void {
  const now = performance.now()
  budget.left = Math.min(BURST, budget.left + ((now - budget.at) / 1000) * PER_SECOND)
  budget.at = now
}

/** Takes one message out of the budget. False when there is none. */
function spend(budget: Budget): boolean {
  refill(budget)
  if (budget.left < 1) return false
  budget.left--
  return true
}

export function attachSocket(server: Server, lobby: Lobby, sessions: Sessions) {
  // Not a literal in the call: the types do not list closeTimeout yet.
  const options = {
    noServer: true,
    maxPayload: MAX_MESSAGE_BYTES,
    perMessageDeflate: false,
    closeTimeout: CLOSE_TIMEOUT_MS,
  }
  const sockets = new WebSocketServer(options)
  const answered = new WeakSet<WebSocket>()
  /** By wallet address, so that reconnecting does not buy a new allowance. */
  const budgets = new Map<string, Budget>()
  const budgetOf = (address: string) => {
    let budget = budgets.get(address)
    if (!budget) budgets.set(address, (budget = fullBudget()))
    return budget
  }
  /** Not signed in yet, the oldest first. */
  const waiting = new Set<WebSocket>()

  function accept(socket: WebSocket): void {
    let address: string | null = null
    let greeted = false
    /** Until it has signed in, a connection has an allowance of its own. */
    let budget = fullBudget()
    let bad = 0
    let probes = 0
    let lastPong = ''
    answered.add(socket)
    // Idle sockets must not lock players out: the newcomer takes the place of the oldest one.
    if (waiting.size >= MAX_WAITING) {
      const oldest = waiting.values().next().value!
      waiting.delete(oldest)
      oldest.terminate()
    }
    waiting.add(socket)

    const connection: Connection = {
      send(event: ServerEvent) {
        if (socket.readyState !== WebSocket.OPEN) return
        // A browser that does not read must not fill the server's memory.
        if (socket.bufferedAmount > MAX_UNSENT_BYTES) return socket.terminate()
        socket.send(JSON.stringify(event))
      },
      close: (code, reason) => socket.close(code, reason),
      probe() {
        // A pong repeats what its ping carried, so an older one cannot pass for this answer.
        const id = String(++probes)
        if (socket.readyState === WebSocket.OPEN) socket.ping(id)
        return () => socket.readyState === WebSocket.OPEN && lastPong === id
      },
    }
    // Cut off without a closing handshake, which a silent client would never answer.
    const deadline = setTimeout(() => socket.terminate(), HELLO_TIMEOUT_MS)

    async function greet(command: Extract<Command, { type: 'hello' }>): Promise<void> {
      let player: string
      try {
        player = await sessions.authenticate(`Bearer ${command.token}`)
      } catch {
        return socket.close(CLOSE_UNAUTHORIZED, 'sign in again')
      }
      if (socket.readyState !== WebSocket.OPEN) return
      clearTimeout(deadline)
      waiting.delete(socket)
      // Signing in counts as well, or reconnecting over and over would be free.
      budget = budgetOf(player)
      if (!spend(budget)) return socket.close(POLICY_VIOLATION, 'too many messages')
      address = player
      lobby.connect(player, connection, command.matchId)
    }

    function receive(data: RawData, isBinary: boolean): void {
      // Whatever still arrives on a socket that is closing, such as a replaced one, is ignored.
      if (socket.readyState !== WebSocket.OPEN) return
      if (!spend(budget)) return socket.close(POLICY_VIOLATION, 'too many messages')

      const command = isBinary ? null : parseCommand((data as Buffer).toString('utf8'))
      if (!greeted) {
        if (command?.type !== 'hello') return socket.close(POLICY_VIOLATION, 'hello first')
        greeted = true
        void greet(command).catch((error: unknown) => {
          console.error(error)
          socket.terminate()
        })
        return
      }
      if (!command || command.type === 'hello' || address === null) {
        connection.send({ type: 'error', code: 'BAD_MESSAGE', message: 'This message is not understood.' })
        if (++bad >= MAX_BAD_MESSAGES) socket.close(POLICY_VIOLATION, 'bad messages')
        return
      }
      lobby.handle(address, command)
    }

    socket.on('message', (data, isBinary) => {
      // Nothing one client sends may take the server down.
      try {
        receive(data, isBinary)
      } catch (error) {
        console.error(error)
        socket.terminate()
      }
    })
    socket.on('pong', (data) => {
      answered.add(socket)
      if (data.length > 0) lastPong = data.toString()
    })
    // An oversized or broken frame ends this connection; "close" follows.
    socket.on('error', () => socket.terminate())
    socket.on('close', () => {
      clearTimeout(deadline)
      waiting.delete(socket)
      if (address !== null) {
        try {
          lobby.disconnect(address, connection)
        } catch (error) {
          console.error(error)
        }
      }
    })
  }

  server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    socket.on('error', () => socket.destroy())
    if (request.url !== SOCKET_PATH) return refuse(socket, '404 Not Found')
    if (!sameOrigin(request)) return refuse(socket, '403 Forbidden')
    sockets.handleUpgrade(request, socket, head, accept)
  })

  const heartbeat = setInterval(() => {
    for (const [address, budget] of budgets) {
      refill(budget)
      if (budget.left >= BURST) budgets.delete(address)
    }
    for (const socket of sockets.clients) {
      if (!answered.delete(socket)) socket.terminate()
      else socket.ping()
    }
  }, PING_MS)

  return {
    close(): void {
      clearInterval(heartbeat)
      for (const socket of sockets.clients) socket.terminate()
      sockets.close()
    },
  }
}
