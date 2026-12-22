// A fault-injecting proxy in front of the real node. It only forwards or drops traffic.
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

import { WebSocket, WebSocketServer } from 'ws'

import { head } from './env.ts'

export interface Faults {
  /** NewTx commands of the server never reach the node. */
  dropNewTx: boolean
  /** The server does not learn that transactions were accepted or confirmed. Refusals still arrive. */
  dropConfirmations: boolean
  /** The replayed history no longer says which transactions were confirmed. */
  truncateHistory: boolean
  /** New connections are refused, like a proxy that reached its connection limit. */
  refuse: boolean
}

export interface Seen {
  tag: string
  txIds: string[]
}

export async function startProxy() {
  const target = new URL(head.url)
  const faults: Faults = { dropNewTx: false, dropConfirmations: false, truncateHistory: false, refuse: false }
  /** Live traffic between the server and the node (not replayed history), including dropped messages. */
  const seen: Seen[] = []
  const sockets = new Set<WebSocket>()
  const clients = new Set<WebSocket>()
  let mostClients = 0

  const http = createServer((request, response) => {
    const url = `${target.protocol === 'wss:' ? 'https' : 'http'}://${target.host}${request.url}`
    fetch(url, { headers: { 'X-Api-Key': head.token } })
      .then(async (upstream) => {
        response.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') ?? '' })
        response.end(Buffer.from(await upstream.arrayBuffer()))
      })
      .catch(() => response.writeHead(502).end())
  })

  const websockets = new WebSocketServer({ server: http })
  websockets.on('connection', (client, request) => {
    if (faults.refuse) return client.close(1013)
    clients.add(client)
    mostClients = Math.max(mostClients, clients.size)
    client.on('close', () => clients.delete(client))

    const node = new WebSocket(`${target.protocol}//${target.host}${request.url}`, { maxPayload: 0 })
    const queued: string[] = []
    // The node replays history first and greets afterwards.
    let greeted = false
    sockets.add(client).add(node)

    client.on('message', (data: Buffer) => {
      const text = data.toString()
      const command = JSON.parse(text) as { tag: string }
      seen.push({ tag: command.tag, txIds: [] })
      if (command.tag === 'NewTx' && faults.dropNewTx) return
      if (node.readyState === WebSocket.OPEN) node.send(text)
      else queued.push(text)
    })
    node.on('open', () => queued.forEach((text) => node.send(text)))
    node.on('message', (data: Buffer) => {
      const text = data.toString()
      const message = JSON.parse(text) as {
        tag: string
        transactionId?: string
        transaction?: { txId: string }
        snapshot?: { confirmed: { txId: string }[] }
      }
      const confirmation = message.tag === 'TxValid' || message.tag === 'SnapshotConfirmed'
      if (greeted) {
        const txIds = message.snapshot?.confirmed.map((tx) => tx.txId) ?? [
          message.transaction?.txId ?? message.transactionId ?? '',
        ]
        seen.push({ tag: message.tag, txIds })
        if (confirmation && faults.dropConfirmations) return
      } else if (message.tag === 'SnapshotConfirmed' && faults.truncateHistory) {
        return
      }
      greeted ||= message.tag === 'Greetings'
      if (client.readyState === WebSocket.OPEN) client.send(text)
    })
    for (const [one, other] of [[client, node], [node, client]] as const) {
      one.on('close', () => other.close())
      one.on('error', () => other.terminate())
    }
  })

  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve))
  const { port } = http.address() as AddressInfo

  return {
    url: `ws://127.0.0.1:${port}${target.pathname}`,
    faults,
    seen,
    saw: (tag: string, txId?: string) => seen.some((s) => s.tag === tag && (!txId || s.txIds.includes(txId))),
    /** The most connections the server held at the same time. */
    mostConnections: () => mostClients,
    disconnectAll: () => sockets.forEach((socket) => socket.terminate()),
    async close(): Promise<void> {
      sockets.forEach((socket) => socket.terminate())
      websockets.close()
      http.closeAllConnections()
      await new Promise((resolve) => http.close(resolve))
    },
  }
}

export type Proxy = Awaited<ReturnType<typeof startProxy>>
