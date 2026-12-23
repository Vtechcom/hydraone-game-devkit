// Versus play in the browser when the server closes a connection nobody was using.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createVersusController } from '../../templates/payment/src/match/controller.ts'
import { CLOSE_IDLE } from '../../templates/payment/src/match/protocol.ts'

// The race screen draws on a canvas, which there is none of here.
vi.mock('../../templates/payment/src/match/play.ts', () => ({ showRace: () => ({}) }))

/** A socket of the test: it opens, speaks and closes when the test says so. */
class FakeSocket {
  static readonly OPEN = 1
  static readonly all: FakeSocket[] = []
  readyState = 0
  sent: { type: string }[] = []
  onopen: (() => void) | null = null
  onmessage: ((message: { data: string }) => void) | null = null
  onclose: ((event: { code: number }) => void) | null = null
  constructor() {
    FakeSocket.all.push(this)
  }
  send(data: string): void {
    this.sent.push(JSON.parse(data) as { type: string })
  }
  close(): void {}
  /** Opens, and welcomes the player who signs in on it. */
  welcome(): void {
    this.readyState = 1
    this.onopen?.()
    this.hear({ type: 'welcome', rating: 1000, name: 'Neon Fox' })
  }
  hear(event: object): void {
    this.onmessage?.({ data: JSON.stringify(event) })
  }
}

beforeEach(() => {
  FakeSocket.all.length = 0
  vi.useFakeTimers()
  vi.stubGlobal('window', { setTimeout, clearTimeout })
  vi.stubGlobal('location', { href: 'http://game.test/' })
  vi.stubGlobal('WebSocket', FakeSocket)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('an idle versus connection', () => {
  it('stays closed until the player does something, which is then sent on a new one', async () => {
    let drawn = 0
    const versus = createVersusController({
      stage: {} as HTMLElement,
      token: () => 'token',
      changed: () => drawn++,
      raceStarted: () => undefined,
      raceEnded: () => undefined,
      signedOut: () => undefined,
    })
    versus.connect()
    FakeSocket.all[0]!.welcome()
    const before = drawn

    FakeSocket.all[0]!.onclose!({ code: CLOSE_IDLE })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(FakeSocket.all).toHaveLength(1)
    // Nothing on screen changes, so a field keeps the focus it has.
    expect(drawn).toBe(before)

    versus.actions.quick()
    expect(FakeSocket.all).toHaveLength(2)
    FakeSocket.all[1]!.welcome()
    expect(FakeSocket.all[1]!.sent.map((command) => command.type)).toEqual(['hello', 'quick'])
    expect(versus.state.link).toBe('online')
  })

  it('says so when it takes the player out of a room', () => {
    const versus = createVersusController({
      stage: {} as HTMLElement,
      token: () => 'token',
      changed: () => undefined,
      raceStarted: () => undefined,
      raceEnded: () => undefined,
      signedOut: () => undefined,
    })
    versus.connect()
    FakeSocket.all[0]!.welcome()
    FakeSocket.all[0]!.hear({ type: 'room', code: 'ABCDE', drivers: [], you: 0, starting: false, startsInMs: null })
    FakeSocket.all[0]!.onclose!({ code: CLOSE_IDLE })
    expect(versus.state.phase.name).toBe('idle')
    expect(versus.state.notice).toBe('The room was closed because the race did not start.')
  })
})
