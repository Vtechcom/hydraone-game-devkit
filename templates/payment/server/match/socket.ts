// The rules of the versus WebSocket, the same on every runtime. Everything that arrives here is
// untrusted: it is limited in size and rate, checked field by field, and a bad client only loses
// its own connection. The sockets themselves are in socket-node.ts and socket-cloudflare.ts.
import { CLOSE_IDLE, CLOSE_UNAUTHORIZED, type Command, type ServerEvent } from '../../src/match/protocol.ts'
import type { Sessions } from '../auth/session.ts'
import type { Connection, Lobby } from './lobby.ts'

/** Longest message a browser may send, in bytes. Each runtime's sockets enforce it. */
export const MAX_MESSAGE_BYTES = 1024
const HELLO_TIMEOUT_MS = 5_000
/** Connections that have not signed in yet. When there are more, the oldest is cut off. */
const MAX_WAITING = 100
/** Messages a player may send at once, and per second after that, over all their connections. */
const BURST = 60
const PER_SECOND = 30
const MAX_BAD_MESSAGES = 5
/** How often every connection is asked for a sign of life. */
const BEAT_MS = 15_000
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
  const { type, token, matchId, code, name, seq, tick, direction, use, id } = json as Record<string, unknown>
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
    case 'time':
      return isWhole(id) ? { type, id } : null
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

/** The page of the game is served by its own server, so a browser sends that server as its origin. */
export function sameOrigin(origin: string | null | undefined, host: string | undefined): boolean {
  return !!origin && URL.canParse(origin) && new URL(origin).host === host
}

/** What a runtime gives the rules for one socket. */
export interface Wire {
  /** Messages can be sent. */
  readonly open: boolean
  /** Bytes sent that have not left the server yet. */
  readonly bufferedAmount: number
  send(data: string): void
  close(code: number, reason: string): void
  /** Cuts the socket off without waiting for the browser. */
  terminate(): void
  /** Pings the browser. The returned function tells whether that ping has been answered. */
  probe(): () => boolean
  /** Asks for a sign of life. False when none has come since the last call. */
  beat(): boolean
}

/** What a runtime tells the rules about one socket. */
export interface Listener {
  /** A message of the browser; null when it is not text. */
  message(data: string | null): void
  /** The browser answered a ping in a message of its own, which counts against its allowance. */
  pong(): void
  closed(): void
}

/**
 * How long a signed-in socket may stay without a command from its browser or an event for it before
 * it is closed with CLOSE_IDLE. A socket in a race is never closed for being quiet.
 */
export interface IdleLimits {
  lobbyMs: number
  roomMs: number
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

export function createSocketRules(lobby: Lobby, sessions: Sessions, idle?: IdleLimits) {
  /** By wallet address, so that reconnecting does not buy a new allowance. */
  const budgets = new Map<string, Budget>()
  const budgetOf = (address: string) => {
    let budget = budgets.get(address)
    if (!budget) budgets.set(address, (budget = fullBudget()))
    return budget
  }
  /** Not signed in yet, the oldest first. */
  const waiting = new Set<Wire>()
  /** Every socket that has not closed: who it is, once known, and when it last said or heard anything. */
  const sockets = new Map<Wire, { address: string | null; activeAt: number }>()
  /** Runs only while there is a socket: a pending timer keeps a Durable Object in memory. */
  let heartbeat: NodeJS.Timeout | undefined

  function beat(): void {
    for (const [address, budget] of budgets) {
      refill(budget)
      if (budget.left >= BURST) budgets.delete(address)
    }
    const now = performance.now()
    for (const [wire, { address, activeAt }] of sockets) {
      if (!wire.beat()) wire.terminate()
      else if (idle && address !== null && wire.open) {
        const place = lobby.placeOf(address)
        if (place !== 'race' && now - activeAt >= (place === 'room' ? idle.roomMs : idle.lobbyMs)) {
          wire.close(CLOSE_IDLE, 'idle')
        }
      }
    }
  }

  function stopBeating(): void {
    clearInterval(heartbeat)
    heartbeat = undefined
  }

  function accept(wire: Wire): Listener {
    let address: string | null = null
    let greeted = false
    /** Until it has signed in, a connection has an allowance of its own. */
    let budget = fullBudget()
    let bad = 0
    const socket = { address: null as string | null, activeAt: performance.now() }
    const active = () => void (socket.activeAt = performance.now())
    // Idle sockets must not lock players out: the newcomer takes the place of the oldest one.
    if (waiting.size >= MAX_WAITING) {
      const oldest = waiting.values().next().value!
      waiting.delete(oldest)
      oldest.terminate()
    }
    waiting.add(wire)
    sockets.set(wire, socket)
    heartbeat ??= setInterval(beat, BEAT_MS)

    const connection: Connection = {
      send(event: ServerEvent) {
        if (!wire.open) return
        // A browser that does not read must not fill the server's memory.
        if (wire.bufferedAmount > MAX_UNSENT_BYTES) return wire.terminate()
        active()
        wire.send(JSON.stringify(event))
      },
      close: (code, reason) => wire.close(code, reason),
      probe: () => wire.probe(),
    }
    // Cut off without a closing handshake, which a silent client would never answer.
    const deadline = setTimeout(() => wire.terminate(), HELLO_TIMEOUT_MS)

    async function greet(command: Extract<Command, { type: 'hello' }>): Promise<void> {
      let player: string
      try {
        player = await sessions.authenticate(`Bearer ${command.token}`)
      } catch {
        return wire.close(CLOSE_UNAUTHORIZED, 'sign in again')
      }
      if (!wire.open) return
      clearTimeout(deadline)
      waiting.delete(wire)
      // Signing in counts as well, or reconnecting over and over would be free.
      budget = budgetOf(player)
      if (!spend(budget)) return wire.close(POLICY_VIOLATION, 'too many messages')
      address = socket.address = player
      active()
      lobby.connect(player, connection, command.matchId)
    }

    function receive(data: string | null): void {
      // Whatever still arrives on a socket that is closing, such as a replaced one, is ignored.
      if (!wire.open) return
      if (!spend(budget)) return wire.close(POLICY_VIOLATION, 'too many messages')

      const command = data === null ? null : parseCommand(data)
      if (!greeted) {
        if (command?.type !== 'hello') return wire.close(POLICY_VIOLATION, 'hello first')
        greeted = true
        void greet(command).catch((error: unknown) => {
          console.error(error)
          wire.terminate()
        })
        return
      }
      if (!command || command.type === 'hello' || address === null) {
        connection.send({ type: 'error', code: 'BAD_MESSAGE', message: 'This message is not understood.' })
        if (++bad >= MAX_BAD_MESSAGES) wire.close(POLICY_VIOLATION, 'bad messages')
        return
      }
      active()
      lobby.handle(address, command)
    }

    return {
      message(data) {
        // Nothing one client sends may take the server down.
        try {
          receive(data)
        } catch (error) {
          console.error(error)
          wire.terminate()
        }
      },
      pong() {
        if (wire.open && !spend(budget)) wire.close(POLICY_VIOLATION, 'too many messages')
      },
      closed() {
        // A runtime may say so more than once.
        if (!sockets.delete(wire)) return
        if (sockets.size === 0) stopBeating()
        clearTimeout(deadline)
        waiting.delete(wire)
        if (address !== null) {
          try {
            lobby.disconnect(address, connection)
          } catch (error) {
            console.error(error)
          }
        }
      },
    }
  }

  return {
    accept,
    close(): void {
      stopBeating()
      for (const wire of sockets.keys()) wire.terminate()
    },
  }
}

export type SocketRules = ReturnType<typeof createSocketRules>
