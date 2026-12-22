// The connection to the hydra-node. Only NewTx and read requests are used.
import { HydraBridge } from '@hydra-sdk/bridge'
import type { Protocol } from '@hydra-sdk/core'

import type { Coin } from './coins.ts'

/** How long one read of the head's UTxOs answers balance requests. */
const SHARED_READ_MS = 1_000
const RECONNECT_MIN_MS = 1_000
const RECONNECT_MAX_MS = 30_000
/** A node that says nothing for this long after being asked something is not listening any more. */
const SILENCE_MS = 30_000
const OFFLINE_HEAD_ID_PREFIX = '6f66666c696e652d' // "offline-"

export interface ConfirmedTx {
  txId: string
  cborHex: string
}

export type NodeEvent =
  /** The past events have been replayed and the head state is known: after every (re)connect, or when it opens. */
  | { type: 'synced' }
  /** Includes transactions replayed from the node's history. */
  | { type: 'confirmed'; transactions: ConfirmedTx[] }
  /** Only transactions refused while connected. */
  | { type: 'invalid'; txId: string; reason: string }
  /** The node did not even validate a command of ours, for instance a transaction it cannot read. */
  | { type: 'refused'; how: 'InvalidInput' | 'CommandFailed'; cborHex: string; reason: string }

export interface Snapshot {
  /** Every UTxO as `txHash#index`. */
  refs: Set<string>
  /** Transaction ids that have at least one output in the head. */
  txIds: Set<string>
}

/** A server output of the node. The bridge's own union does not list every field that is read here. */
interface Message {
  tag: string
}

/**
 * One WebSocket connection, shared by everything in this process: the Hexcore proxy accepts only
 * a few per node. It asks for the event history, so after every (re)connect the node first
 * replays all past events, then greets, then streams new ones.
 */
export class HydraNode {
  readonly #url: string
  /** A new one for every connection, so nothing from a dropped one is heard. */
  #link!: ReturnType<typeof createBridge>
  #silence: NodeJS.Timeout | undefined
  #status: string | null = null
  #headId: string | null = null
  #protocol: Protocol | undefined
  #shared: { at: number; utxos: ReturnType<SnapshotReader> } | undefined
  #retryDelay = RECONNECT_MIN_MS
  #retryTimer: NodeJS.Timeout | undefined
  #stopping = false

  onEvent: (event: NodeEvent) => void = () => {}

  constructor(nodeUrl: string, token: string) {
    const url = new URL(nodeUrl)
    url.searchParams.set('X-Api-Key', token)
    this.#url = url.toString()
    this.#prepare()
  }

  start(): void {
    this.#connect()
  }

  async stop(): Promise<void> {
    this.#stopping = true
    clearTimeout(this.#retryTimer)
    clearTimeout(this.#silence)
    if (this.connected) await this.#link.bridge.disconnect()
  }

  /**
   * Makes the node replay its history again, by reconnecting: the only connection stays the only
   * one. A replay can miss a transaction when another client was reading the history too.
   */
  rereadHistory(): void {
    if (this.connected) this.#replace()
  }

  #prepare(): void {
    // Snapshots are read over HTTP when needed, so events do not have to carry them.
    const link = createBridge({ url: this.#url, history: true, noSnapshotUtxo: true })
    this.#link = link
    link.bridge.events.on('onMessage', (message) => {
      if (link !== this.#link) return
      clearTimeout(this.#silence)
      this.#silence = undefined
      this.#handle(message)
      // The replay ends with a greeting: until then, the next message is still expected.
      if (this.#status === null) this.#expectMessage()
    })
    link.bridge.events.on('onDisconnected', () => {
      if (link === this.#link) this.#replace()
    })
  }

  #connect(): void {
    this.#expectMessage()
    // A failed attempt is retried like a lost connection.
    this.#link.bridge.connect().catch(() => console.warn('Cannot reach the Hydra node yet. Retrying.'))
  }

  #expectMessage(): void {
    this.#silence ??= setTimeout(() => {
      console.warn('The Hydra node stopped answering. Reconnecting.')
      this.#replace()
    }, SILENCE_MS)
  }

  /**
   * Drops the connection and opens another one after the backoff. It does not wait for the old one
   * to close, which a connection that silently died may never do.
   */
  #replace(): void {
    if (this.#stopping) return
    clearTimeout(this.#retryTimer)
    clearTimeout(this.#silence)
    this.#silence = undefined
    this.#status = null
    this.#shared = undefined
    const old = this.#link.bridge
    this.#prepare()
    if (old.connected()) old.connector.disconnect()
    this.#retryTimer = setTimeout(() => this.#connect(), this.#retryDelay)
    this.#retryDelay = Math.min(this.#retryDelay * 2, RECONNECT_MAX_MS)
  }

  get connected(): boolean {
    return this.#link.bridge.connected()
  }

  /** Head state reported by the node, or null while disconnected. */
  get headStatus(): string | null {
    return this.connected ? this.#status : null
  }

  /** Id of the head of the last greeting. */
  get headId(): string | null {
    return this.#headId
  }

  get headOffline(): boolean | null {
    return this.#headId === null ? null : this.#headId.startsWith(OFFLINE_HEAD_ID_PREFIX)
  }

  /** True when transactions can be sent. */
  get ready(): boolean {
    return this.headStatus === 'Open'
  }

  async protocol(): Promise<Protocol> {
    return (this.#protocol ??= await this.#link.bridge.getProtocolParameters())
  }

  async snapshot(): Promise<Snapshot> {
    const refs = new Set(Object.keys(await this.#link.readSnapshot()))
    return { refs, txIds: new Set([...refs].map((ref) => ref.slice(0, ref.indexOf('#')))) }
  }

  /**
   * ADA-only UTxOs of an address. UTxOs that carry assets or a datum are never spent. With
   * `shared`, the answer may be up to a second old; never use that to choose what to spend.
   */
  async coinsOf(address: string, options: { shared?: boolean } = {}): Promise<Coin[]> {
    const utxos = await (options.shared ? this.#sharedUtxos() : this.#link.readSnapshot())
    return Object.entries(utxos).flatMap(([ref, output]) => {
      const { value, datumhash, inlineDatum, referenceScript } = output as unknown as {
        value: Record<string, unknown>
        datumhash?: unknown
        inlineDatum?: unknown
        referenceScript?: unknown
      }
      if (output.address !== address || datumhash || inlineDatum || referenceScript) return []
      if (Object.keys(value).some((unit) => unit !== 'lovelace')) return []
      const [txHash = '', index = ''] = ref.split('#')
      return [{ txHash, index: Number(index), lovelace: BigInt(value['lovelace'] as number | string) }]
    })
  }

  #sharedUtxos(): ReturnType<SnapshotReader> {
    if (this.#shared && Date.now() - this.#shared.at < SHARED_READ_MS) return this.#shared.utxos
    const shared = { at: Date.now(), utxos: this.#link.readSnapshot() }
    this.#shared = shared
    shared.utxos.catch(() => {
      if (this.#shared === shared) this.#shared = undefined
    })
    return shared.utxos
  }

  send(signedCbor: string): void {
    this.#link.bridge.commands.newTx(signedCbor)
    this.#expectMessage()
  }

  #handle(raw: unknown): void {
    const message = raw as Message
    const { tag } = message
    // Until the greeting, messages are history: past head states and refusals say nothing about now.
    const live = this.#status !== null

    if (tag === 'Greetings') {
      const greetings = raw as { headStatus: string; hydraHeadId?: string }
      this.#status = greetings.headStatus
      this.#headId = greetings.hydraHeadId ?? this.#headId
      // Reset only now, so that a proxy that accepts and then drops us still gets backed off.
      this.#retryDelay = RECONNECT_MIN_MS
      this.onEvent({ type: 'synced' })
    } else if (tag === 'SnapshotConfirmed') {
      // A balance read before this confirmation must not be shown after it.
      this.#shared = undefined
      this.onEvent({ type: 'confirmed', transactions: confirmedIn(message) })
    } else if (!live) {
      return
    } else if (tag === 'HeadIsOpen') {
      this.#status = 'Open'
      this.#headId = (raw as { headId: string }).headId
      this.#protocol = undefined
      this.onEvent({ type: 'synced' })
    } else if (tag === 'HeadIsClosed') {
      this.#status = 'Closed'
    } else if (tag === 'ReadyToFanout') {
      this.#status = 'FanoutPossible'
    } else if (tag === 'HeadIsFinalized') {
      this.#status = 'Idle'
    } else if (tag === 'InvalidInput') {
      // The node echoes the command as the text it received.
      const { input, reason } = raw as { input: string; reason: string }
      const cborHex = newTxCbor(parseJson(input))
      if (cborHex) this.onEvent({ type: 'refused', how: tag, cborHex, reason })
    } else if (tag === 'CommandFailed') {
      const cborHex = newTxCbor((raw as { clientInput?: unknown }).clientInput)
      if (cborHex) this.onEvent({ type: 'refused', how: tag, cborHex, reason: 'the head did not accept the command' })
    } else if (tag === 'TxInvalid') {
      const invalid = raw as { transaction: { txId: string }; validationError: { reason: string } }
      this.onEvent({ type: 'invalid', txId: invalid.transaction.txId, reason: invalid.validationError.reason })
    }
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

function newTxCbor(command: unknown): string | null {
  const cborHex = (command as { transaction?: { cborHex?: unknown } } | null)?.transaction?.cborHex
  return typeof cborHex === 'string' ? cborHex : null
}

function confirmedIn(message: Message): ConfirmedTx[] {
  return (message as unknown as { snapshot: { confirmed: ConfirmedTx[] } }).snapshot.confirmed
}

type SnapshotReader = () => ReturnType<HydraBridge['querySnapshotUtxo']>

function createBridge(options: ConstructorParameters<typeof HydraBridge>[0]) {
  const bridge = new HydraBridge(options)
  const { fetcher } = bridge.connector
  // The bridge requests the protocol parameters on every connect and ignores the result, so a
  // failure there would be an unhandled rejection and stop the process. Callers still see errors.
  const query = fetcher.queryRawProtocolParameters.bind(fetcher)
  fetcher.queryRawProtocolParameters = () => {
    const result = query()
    result.catch(() => {})
    return result
  }
  // The bridge would convert every UTxO of the head with the WASM library, inline datums included,
  // and anybody in the head can write a datum deep enough to break it. The server only needs the
  // plain JSON, so it keeps the reader for itself and the bridge gets an empty head.
  const readSnapshot: SnapshotReader = fetcher.querySnapshotUtxo.bind(fetcher)
  fetcher.querySnapshotUtxo = () => Promise.resolve({})
  Object.assign(bridge, { updateSnapshot: () => {} })
  return { bridge, readSnapshot }
}
