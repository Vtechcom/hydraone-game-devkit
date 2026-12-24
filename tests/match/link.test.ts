// The browser's side of the connection, with a WebSocket and a clock of the test's own.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { openLink } from '../../templates/payment/src/match/link.ts'

/** How long after the newest socket is refused the next one is opened. */
async function refused(): Promise<number> {
  const tried = SilentSocket.all.length
  SilentSocket.all.at(-1)!.onclose?.({ code: 1006 })
  let waited = 0
  for (; SilentSocket.all.length === tried; waited += 500) await vi.advanceTimersByTimeAsync(500)
  return waited
}

/** A socket on which nothing happens until the test says so. */
class SilentSocket {
  static readonly OPEN = 1
  static readonly all: SilentSocket[] = []
  readyState = 0
  closed = false
  onopen: (() => void) | null = null
  onmessage: ((message: { data: string }) => void) | null = null
  onclose: ((event: { code: number }) => void) | null = null
  readonly sent: string[] = []
  constructor() {
    SilentSocket.all.push(this)
  }
  send(data: string): void {
    this.sent.push(data)
  }
  close(): void {
    this.closed = true
  }
}

beforeEach(() => {
  SilentSocket.all.length = 0
  vi.useFakeTimers()
  vi.stubGlobal('window', { setTimeout, clearTimeout })
  vi.stubGlobal('location', { href: 'http://game.test/' })
  vi.stubGlobal('WebSocket', SilentSocket)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function link(matchId: () => string | null = () => null) {
  const closed: string[] = []
  const opened = openLink({
    token: () => 'token',
    matchId,
    onEvent: () => undefined,
    onClosed: (reason) => closed.push(reason),
  })
  return { opened, closed }
}

describe('the link to the race server', () => {
  it('gives up an attempt that swallows the handshake, and tries again', async () => {
    const { opened, closed } = link()
    await vi.advanceTimersByTimeAsync(9_000)
    expect(SilentSocket.all).toHaveLength(2)
    expect(SilentSocket.all[0]!.closed).toBe(true)
    expect(closed).toEqual(['down'])

    // And the next one, which opens but is never welcomed.
    SilentSocket.all[1]!.onopen?.()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(SilentSocket.all).toHaveLength(3)
    opened.close()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(SilentSocket.all).toHaveLength(3)
  })

  it('waits longer after each refusal, up to a minute, and starts over once welcomed', async () => {
    link()
    const waits: number[] = []
    for (let attempt = 0; attempt < 9; attempt++) waits.push(await refused())
    expect(waits).toEqual([500, 1000, 2000, 4000, 8000, 16_000, 32_000, 60_000, 60_000])

    SilentSocket.all.at(-1)!.onmessage?.({ data: JSON.stringify({ type: 'welcome', rating: 1000 }) })
    expect(await refused()).toBe(500)
  })

  it('never waits more than 5 seconds while a race runs', async () => {
    let race: string | null = 'race-1'
    link(() => race)
    const waits: number[] = []
    for (let attempt = 0; attempt < 6; attempt++) waits.push(await refused())
    expect(waits).toEqual([500, 1000, 2000, 4000, 5000, 5000])

    // The race is over: from here the wait grows again.
    race = null
    expect([await refused(), await refused()]).toEqual([10_000, 20_000])
  })

  it('leaves a connection that was welcomed alone', async () => {
    const { closed } = link()
    SilentSocket.all[0]!.onmessage?.({ data: JSON.stringify({ type: 'welcome', rating: 1000 }) })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(SilentSocket.all).toHaveLength(1)
    expect(closed).toEqual([])
  })

  it('answers a ping of the server, and leaves it at that', () => {
    const { opened } = link()
    SilentSocket.all[0]!.onmessage?.({ data: JSON.stringify({ type: 'ping', id: '7' }) })
    expect(SilentSocket.all[0]!.sent).toEqual(['{"type":"pong","id":"7"}'])
    opened.close()
  })
})
