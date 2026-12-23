// The part of the Workers runtime that worker.ts, head.ts and db-cloudflare.ts use, so that a game
// needs no package of Cloudflare's to type-check.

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

declare module 'cloudflare:workers' {
  export abstract class DurableObject<Env = unknown> {
    protected ctx: DurableObjectState
    protected env: Env
    constructor(ctx: DurableObjectState, env: Env)
    fetch?(request: Request): Response | Promise<Response>
    alarm?(): void | Promise<void>
  }
}
