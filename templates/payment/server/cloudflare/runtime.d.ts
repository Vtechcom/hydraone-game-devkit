// The part of the Workers runtime that worker.ts, head.ts, db-cloudflare.ts and
// match/socket-cloudflare.ts use, so that a game needs no package of Cloudflare's to type-check.

interface SqlStorageCursor {
  toArray(): Record<string, unknown>[]
  one(): Record<string, unknown>
}

interface DurableObjectStorage {
  sql: { exec(query: string, ...bindings: unknown[]): SqlStorageCursor }
  transactionSync<Result>(work: () => Result): Result
  /** Resolves once every write made before the call is on disk. */
  sync(): Promise<void>
  /** An object has one alarm. Setting it is a write like any other. */
  getAlarm(): Promise<number | null>
  setAlarm(scheduledTime: number): Promise<void>
  deleteAlarm(): Promise<void>
}

interface DurableObjectState {
  storage: DurableObjectStorage
  /** No request is delivered until `work` is done. */
  blockConcurrencyWhile<Result>(work: () => Promise<Result>): Promise<Result>
}

interface DurableObjectNamespace {
  idFromName(name: string): unknown
  get(id: unknown): { fetch(request: Request): Promise<Response> }
}

/** One end of a WebSocketPair. The server's end is accepted before it is used. */
interface WorkerSocket {
  accept(): void
  readonly readyState: number
  /** Bytes passed to send() that have not been written to the connection yet. */
  readonly bufferedAmount: number
  send(data: string): void
  close(code?: number, reason?: string): void
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void
  addEventListener(type: 'close' | 'error', listener: () => void): void
}

/** The browser's end and the server's. */
declare const WebSocketPair: new () => { 0: WorkerSocket; 1: WorkerSocket }

/** What Workers adds: the browser's end of a socket, in a response with status 101. */
interface ResponseInit {
  webSocket?: WorkerSocket
}

declare module 'cloudflare:workers' {
  export abstract class DurableObject<Env = unknown> {
    protected ctx: DurableObjectState
    protected env: Env
    constructor(ctx: DurableObjectState, env: Env)
    fetch?(request: Request): Response | Promise<Response>
    alarm?(): void | Promise<void>
  }
}
