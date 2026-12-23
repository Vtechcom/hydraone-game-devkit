// The rules of the versus socket that a real server cannot be driven into quickly: a browser that
// does not read, the timer behind the pings and the limits on quiet sockets. Sockets, lobby and
// clock are the test's own.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createSocketRules, type IdleLimits, type Wire } from '../../templates/payment/server/match/socket.ts'
import { CLOSE_IDLE } from '../../templates/payment/src/match/protocol.ts'

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] }))
afterEach(() => vi.useRealTimers())

/** A socket of the test, which answers every ping unless told otherwise. */
function socket() {
  const state = { bufferedAmount: 0, alive: true, open: true, sent: [] as string[], closes: [] as number[], cut: false }
  const wire: Wire = {
    get open() {
      return state.open
    },
    get bufferedAmount() {
      return state.bufferedAmount
    },
    send: (data) => state.sent.push(data),
    close(code) {
      state.open = false
      state.closes.push(code)
    },
    terminate() {
      state.open = false
      state.cut = true
    },
    probe: () => () => state.alive,
    beat: () => state.alive,
  }
  return { state, wire }
}

/** The rules, with a lobby that puts each player where the test says. */
function rules(idle?: IdleLimits) {
  const places = new Map<string, 'race' | 'room'>()
  const connections = new Map<string, { send(event: object): void }>()
  const lobby = {
    connect: (address: string, connection: { send(event: object): void }) => void connections.set(address, connection),
    disconnect: () => undefined,
    handle: () => undefined,
    placeOf: (address: string) => places.get(address) ?? null,
  }
  const sessions = { authenticate: (header: string) => Promise.resolve(header.replace('Bearer ', '')) }
  const created = createSocketRules(lobby as never, sessions as never, idle)

  async function signIn(player: string) {
    const client = socket()
    const listener = created.accept(client.wire)
    listener.message(JSON.stringify({ type: 'hello', token: player }))
    await vi.advanceTimersByTimeAsync(0)
    return { ...client, listener, connection: connections.get(player)! }
  }
  return { ...created, places, signIn }
}

describe('the rules of the versus socket', () => {
  it('cuts off a browser that does not read, rather than keep what is sent to it', async () => {
    const { signIn } = rules()
    const { state, connection } = await signIn('ann')
    state.bufferedAmount = 1_000_000
    connection.send({ type: 'left' })
    expect(state.sent).toHaveLength(1)

    state.bufferedAmount = 1_000_001
    connection.send({ type: 'left' })
    expect([state.sent.length, state.cut]).toEqual([1, true])
  })

  it('cuts off a socket that gives no sign of life, and keeps no timer once the last one is gone', async () => {
    const { signIn } = rules()
    const ann = await signIn('ann')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(ann.state.cut).toBe(false)

    ann.state.alive = false
    await vi.advanceTimersByTimeAsync(15_000)
    expect(ann.state.cut).toBe(true)
    ann.listener.closed()
    ann.listener.closed()
    // A timer left behind would keep a Durable Object in memory for good.
    expect(vi.getTimerCount()).toBe(0)

    await signIn('bob')
    expect(vi.getTimerCount()).toBe(1)
  })

  it('closes a quiet socket, sooner outside a room, never in a race, and never where no limit is set', async () => {
    const limited = rules({ lobbyMs: 120_000, roomMs: 600_000 })
    const [idle, waiting, racing] = [await limited.signIn('idle'), await limited.signIn('waiting'), await limited.signIn('racing')]
    limited.places.set('waiting', 'room')
    limited.places.set('racing', 'race')
    const unlimited = await rules().signIn('ann')

    await vi.advanceTimersByTimeAsync(105_000)
    // Something said to it, or by it, is not quiet.
    const busy = await limited.signIn('busy')
    await vi.advanceTimersByTimeAsync(30_000)
    expect([idle, waiting, racing, busy].map((client) => client.state.closes)).toEqual([[CLOSE_IDLE], [], [], []])
    idle.listener.closed()

    await vi.advanceTimersByTimeAsync(600_000)
    expect([waiting.state.closes, racing.state.closes, unlimited.state.closes]).toEqual([[CLOSE_IDLE], [], []])
  })
})
