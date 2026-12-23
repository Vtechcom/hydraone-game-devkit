// Versus play on Node.js: the upgrade of the HTTP server and the sockets of "ws".
import type { IncomingMessage, Server } from 'node:http'
import type { Duplex } from 'node:stream'

import type { ServerType } from '@hono/node-server'
import { WebSocket, WebSocketServer, type RawData } from 'ws'

import { SOCKET_PATH } from '../../src/match/protocol.ts'
import { createMatches, type MatchServices } from './index.ts'
import { MAX_MESSAGE_BYTES, sameOrigin, type SocketRules } from './socket.ts'

/** How long a closing socket may take to answer before it is cut off. */
const CLOSE_TIMEOUT_MS = 1_000

export interface Matches {
  close(): void
}

/** Call once the server is listening, and before it has handled any connection. */
export function attachMatches(server: ServerType, services: MatchServices): Matches {
  const matches = createMatches(services)
  const sockets = attachSocket(server as Server, matches.rules)
  return {
    close() {
      matches.close()
      sockets.close()
    },
  }
}

function refuse(socket: Duplex, status: string): void {
  // After an upgrade no timeout of the HTTP server applies, so a client that keeps its side
  // open would hold the socket for good.
  socket.once('finish', () => socket.destroy())
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`)
}

function attachSocket(server: Server, rules: SocketRules): { close(): void } {
  // Not a literal in the call: the types do not list closeTimeout yet.
  const options = {
    noServer: true,
    maxPayload: MAX_MESSAGE_BYTES,
    perMessageDeflate: false,
    closeTimeout: CLOSE_TIMEOUT_MS,
  }
  const sockets = new WebSocketServer(options)

  function accept(socket: WebSocket): void {
    let answered = true
    let probes = 0
    let lastPong = ''
    const listener = rules.accept({
      get open() {
        return socket.readyState === WebSocket.OPEN
      },
      get bufferedAmount() {
        return socket.bufferedAmount
      },
      send: (data) => socket.send(data),
      close: (code, reason) => socket.close(code, reason),
      terminate: () => socket.terminate(),
      probe() {
        // A pong repeats what its ping carried, so an older one cannot pass for this answer.
        const id = String(++probes)
        if (socket.readyState === WebSocket.OPEN) socket.ping(id)
        return () => socket.readyState === WebSocket.OPEN && lastPong === id
      },
      beat() {
        if (!answered) return false
        answered = false
        socket.ping()
        return true
      },
    })

    socket.on('message', (data: RawData, isBinary) =>
      listener.message(isBinary ? null : (data as Buffer).toString('utf8')),
    )
    socket.on('pong', (data) => {
      answered = true
      if (data.length > 0) lastPong = data.toString()
    })
    // An oversized or broken frame ends this connection; "close" follows.
    socket.on('error', () => socket.terminate())
    socket.on('close', () => listener.closed())
  }

  server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    socket.on('error', () => socket.destroy())
    if (request.url !== SOCKET_PATH) return refuse(socket, '404 Not Found')
    if (!sameOrigin(request.headers.origin, request.headers.host)) return refuse(socket, '403 Forbidden')
    sockets.handleUpgrade(request, socket, head, accept)
  })

  return { close: () => sockets.close() }
}
