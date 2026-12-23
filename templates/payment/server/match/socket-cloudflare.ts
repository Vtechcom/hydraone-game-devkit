// Versus play on Cloudflare: a WebSocketPair for every player, accepted by the Durable Object
// itself. Not with the Hibernation API, as the rooms and the races live in memory. Workers sockets
// cannot send a ping, so the server asks in a message and the page answers in one.
import type { ServerEvent } from '../../src/match/protocol.ts'
import { createMatches, type MatchServices } from './index.ts'
import { MAX_MESSAGE_BYTES, type IdleLimits, type SocketRules } from './socket.ts'

/**
 * An open socket keeps the Durable Object in memory, and Cloudflare counts that time. One that
 * nobody plays on is closed; the next thing the player does opens another.
 */
const IDLE: IdleLimits = { lobbyMs: 2 * 60_000, roomMs: 10 * 60_000 }

const OPEN = 1
const GOING_AWAY = 1001
const TOO_BIG = 1009

/** Call when the object of the game is made, which is when no other can be running its races. */
export function attachMatches(services: MatchServices): { upgrade(): Response } {
  const { rules } = createMatches(services, IDLE)
  return { upgrade: () => upgrade(rules) }
}

/** Bytes of a message. The runtime takes up to 32 MiB, far more than the rules allow. */
function sizeOf(data: unknown): number {
  if (typeof data !== 'string') {
    const binary = data as { size?: number; byteLength?: number }
    return binary.size ?? binary.byteLength ?? 0
  }
  return data.length > MAX_MESSAGE_BYTES ? data.length : new TextEncoder().encode(data).length
}

/** The id of the ping a message answers, or null when it is not an answer to one. */
function pongOf(data: string): string | null {
  if (!data.startsWith('{"type":"pong",')) return null
  try {
    const { id } = JSON.parse(data) as { id?: unknown }
    return typeof id === 'string' ? id : null
  } catch {
    return null
  }
}

/** The answer to an upgrade request that the Worker has let through. */
function upgrade(rules: SocketRules): Response {
  const { 0: client, 1: server } = new WebSocketPair()
  server.accept()
  let closed = false
  let heard = true
  let probes = 0
  let lastPong = ''
  const open = () => !closed && server.readyState === OPEN
  const ping = (id: string) => {
    if (open()) server.send(JSON.stringify({ type: 'ping', id } satisfies ServerEvent))
  }

  /** There is no cutting off here: a close frame is sent, and the socket is forgotten at once. */
  function end(code: number, reason: string): void {
    if (closed) return
    closed = true
    server.close(code, reason)
    // A browser that is gone never answers, so the server does not wait for the "close" event.
    // Later rather than now, as on Node.js: the lobby may be in the middle of sending.
    queueMicrotask(() => listener.closed())
  }

  const listener = rules.accept({
    get open() {
      return open()
    },
    get bufferedAmount() {
      return server.bufferedAmount
    },
    send: (data) => server.send(data),
    close: end,
    terminate: () => end(GOING_AWAY, 'cut off'),
    probe() {
      const id = String(++probes)
      ping(id)
      return () => open() && lastPong === id
    },
    beat() {
      if (!heard) return false
      heard = false
      ping('')
      return true
    },
  })

  server.addEventListener('message', ({ data }) => {
    heard = true
    if (sizeOf(data) > MAX_MESSAGE_BYTES) return end(TOO_BIG, 'too big')
    const pong = typeof data === 'string' ? pongOf(data) : null
    if (pong === null) return listener.message(typeof data === 'string' ? data : null)
    if (pong) lastPong = pong
    listener.pong()
  })
  const gone = () => {
    closed = true
    listener.closed()
  }
  server.addEventListener('close', gone)
  server.addEventListener('error', gone)

  return new Response(null, { status: 101, webSocket: client } as ResponseInit)
}
