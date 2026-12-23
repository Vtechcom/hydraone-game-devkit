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
  /** NewTx commands reach the node under a name it does not know, so it answers InvalidInput. */
  mangleNewTx: boolean
  /** The UTxOs of this address are missing from the snapshot, as if they had been spent. */
  hideUtxosOf: string | undefined
  /** The node gives its head this id, as after being set up again with another head. */
  headId: string | undefined
  /** The node says the head is closed. */
  closedHead: boolean
  /** The head also holds data from somebody else that nests deep enough to break a CBOR parser. */
  hostileHead: boolean
  /** The greeting that ends the replay comes this much later, as after a long history. */
  delayGreetingMs: number
  /** Reads of the UTxOs of the head are not answered. */
  holdSnapshot: boolean
}

/** 5000 nested arrays. */
export const DEEP_CBOR = '81'.repeat(5_000) + '00'
/** A transaction whose witness data nests that deeply: the parser gets all the way down. */
const DEEP_TX = '84' + 'a300d901028001800200' + 'a10481' + DEEP_CBOR + 'f5f6'

export interface Seen {
  tag: string
  txIds: string[]
}

export async function startProxy() {
  const target = new URL(head.url)
  const faults: Faults = { dropNewTx: false, dropConfirmations: false, truncateHistory: false, refuse: false, hideUtxosOf: undefined, headId: undefined, mangleNewTx: false, closedHead: false, hostileHead: false, delayGreetingMs: 0, holdSnapshot: false }
  /** Live traffic between the server and the node (not replayed history), including dropped messages. */
  const seen: Seen[] = []
  const sockets = new Set<WebSocket>()
  const clients = new Set<WebSocket>()
  let mostClients = 0
  let accepted = 0
  /** Connections up to this number stay open and no longer deliver anything to the server. */
  let mutedUpTo = 0
  let snapshotReads = 0
  let heldReads = 0
  let refused = 0

  const http = createServer((request, response) => {
    const url = `${target.protocol === 'wss:' ? 'https' : 'http'}://${target.host}${request.url}`
    if (request.url?.endsWith('/snapshot/utxo')) snapshotReads++
    if (faults.holdSnapshot && request.url?.endsWith('/snapshot/utxo')) return void heldReads++
    fetch(url, { headers: { 'X-Api-Key': head.token } })
      .then(async (upstream) => {
        let body = Buffer.from(await upstream.arrayBuffer())
        if (faults.hideUtxosOf && request.url?.endsWith('/snapshot/utxo')) {
          const utxos = JSON.parse(body.toString()) as Record<string, { address: string }>
          const kept = Object.entries(utxos).filter(([, output]) => output.address !== faults.hideUtxosOf)
          body = Buffer.from(JSON.stringify(Object.fromEntries(kept)))
        }
        if (faults.hostileHead && request.url?.endsWith('/snapshot/utxo')) {
          const utxos = JSON.parse(body.toString()) as Record<string, unknown>
          utxos[`${'ab'.repeat(32)}#0`] = {
            address: 'addr_test1vqg9ywrpx6e50uam03nlu0ewunh3yrscxmjayurmkp52lfskgkq5k',
            value: { lovelace: 1_000_000 },
            inlineDatumRaw: DEEP_CBOR,
          }
          body = Buffer.from(JSON.stringify(utxos))
        }
        response.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') ?? '' })
        response.end(body)
      })
      .catch(() => response.writeHead(502).end())
  })

  const websockets = new WebSocketServer({ server: http })
  websockets.on('connection', (client, request) => {
    if (faults.refuse) {
      refused++
      return client.close(1013)
    }
    clients.add(client)
    const serial = ++accepted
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
      const sent =
        command.tag === 'NewTx' && faults.mangleNewTx ? JSON.stringify({ ...command, tag: 'UnknownCommand' }) : text
      if (node.readyState === WebSocket.OPEN) node.send(sent)
      else queued.push(sent)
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
      if (serial <= mutedUpTo) return
      greeted ||= message.tag === 'Greetings'
      let forwarded = text
      if (faults.headId && message.tag === 'Greetings') {
        forwarded = JSON.stringify({ ...message, hydraHeadId: faults.headId })
      }
      if (faults.closedHead && message.tag === 'Greetings') {
        forwarded = JSON.stringify({ ...message, headStatus: 'Closed' })
      }
      if (faults.hostileHead && message.tag === 'SnapshotConfirmed') {
        message.snapshot!.confirmed.unshift({ txId: 'cd'.repeat(32), cborHex: DEEP_TX } as { txId: string })
        forwarded = JSON.stringify(message)
      }
      const forward = () => void (client.readyState === WebSocket.OPEN && client.send(forwarded))
      if (message.tag === 'Greetings' && faults.delayGreetingMs) setTimeout(forward, faults.delayGreetingMs)
      else forward()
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
    /** How often the server sent a message with this tag. */
    count: (tag: string) => seen.filter((s) => s.tag === tag).length,
    /** How often the UTxOs of the head were read so far. */
    snapshotReads: () => snapshotReads,
    /** How many of those reads were left without an answer. */
    heldReads: () => heldReads,
    /** How many connections are open now, and how many were refused so far. */
    openConnections: () => clients.size,
    refusedConnections: () => refused,
    /** How many connections the server has opened so far. */
    connections: () => accepted,
    /** The most connections the server held at the same time. */
    mostConnections: () => mostClients,
    /** The open connections go silent without closing. */
    mute: () => {
      mutedUpTo = accepted
    },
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
