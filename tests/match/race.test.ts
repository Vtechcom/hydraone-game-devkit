// Two drivers on a slow and uneven network: the real lobby on one side, the client of the page on
// the other, and between them messages that keep their order and take 30 to 140 ms each way.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { random } from '../../templates/payment/src/game/sim.ts'
import { allDone, ITEM_WAIT_TICKS, standingsOf } from '../../templates/payment/src/game/versus.ts'
import { createRaceClient, type RaceClient } from '../../templates/payment/src/match/client.ts'
import type { Command, Result, ServerEvent } from '../../templates/payment/src/match/protocol.ts'
import { openDb } from '../../templates/payment/server/db-node.ts'
import { createGrants } from '../../templates/payment/server/economy/grants.ts'
import { createLobby } from '../../templates/payment/server/match/lobby.ts'
import { createMatchStore } from '../../templates/payment/server/match/store.ts'

const FRAME_MS = 1000 / 60

let dir: string
let db: ReturnType<typeof openDb>

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'race-'))
  db = openDb(dir)
  vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'performance'] })
})

afterEach(() => {
  vi.useRealTimers()
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

/** Runs one race and says what went wrong on the two screens. */
async function race(seed: number) {
  const next = random(seed)
  const grants = createGrants(db)
  const store = createMatchStore(db, grants, { maxCoinsPerRun: 20, winnerCoins: 0 })
  const lobby = createLobby({ store, grants, shop: { equippedSkinOf: () => null } as never })

  function pipe<Message>(deliver: (message: Message) => void) {
    let last = 0
    return (message: Message) => {
      last = Math.max(last, performance.now() + 30 + next() * 110)
      const copy = JSON.stringify(message)
      setTimeout(() => deliver(JSON.parse(copy) as Message), last - performance.now())
    }
  }

  let startedAt = 0
  let code = ''
  function driver(address: string) {
    const page: { client?: RaceClient; result?: Result; you: number } = { you: 0 }
    const up = pipe<Exclude<Command, { type: 'hello' }>>((command) => lobby.handle(address, command))
    const down = pipe<ServerEvent>((event) => {
      if (event.type === 'room') code = event.code!
      else if (event.type === 'race') {
        page.you = event.you
        page.client = createRaceClient(event, (command) => up(command as Exclude<Command, { type: 'hello' }>), () => performance.now())
      } else if (event.type === 'ack') page.client!.ack(event.seq, event.tick)
      else if (event.type === 'input') page.client!.input(event.slot, event.tick, event)
      else if (event.type === 'time') page.client!.time(event.id, event.tick)
      else if (event.type === 'result') page.result = event
    })
    grants.apply(address, 'turns', 1)
    lobby.connect(address, {
      send: (event) => {
        if (event.type === 'race') startedAt = performance.now()
        down(event)
      },
      close: () => {},
      probe: () => () => true,
    })
    return { page, up }
  }

  const drivers = [driver(`a${seed}`), driver(`b${seed}`)]
  drivers[0]!.up({ type: 'create' })
  await vi.advanceTimersByTimeAsync(500)
  drivers[1]!.up({ type: 'join', code })
  await vi.advanceTimersByTimeAsync(500)
  drivers[0]!.up({ type: 'start' })
  await vi.advanceTimersByTimeAsync(3_500)

  let jump = 0
  let clockError = 0
  const owners = [new Map<number, number>(), new Map<number, number>()]
  const changedOwner: string[] = []
  const before: (number[] | undefined)[] = []
  const done = () => drivers.every(({ page }) => page.result && allDone(page.client!.state))

  for (let frame = 0; !done() && frame < 200 * 60; frame++) {
    await vi.advanceTimersByTimeAsync(FRAME_MS)
    drivers.forEach(({ page }, i) => {
      const client = page.client!
      // Presses now and then, towards the middle more often than not.
      if (next() < 0.05) client.press({ direction: next() < 0.5 ? -1 : 1 })
      if (next() < 0.02) client.press({ direction: 0, use: true })
      const { places } = client.frame()
      const rival = 1 - i
      const slot = drivers[rival]!.page.you
      const last = before[i]
      if (last) jump = Math.max(jump, Math.abs(places[slot]!.x - last[slot]!))
      before[i] = places.map((place) => place.x)
      client.state.pickups.forEach((pickup, index) => {
        const open = pickup.owner !== null && client.state.tick >= pickup.at + ITEM_WAIT_TICKS
        const known = owners[i]!.get(index)
        if (known !== undefined && (!open || pickup.owner !== known)) changedOwner.push(`screen ${i}, pickup ${index}`)
        if (open) owners[i]!.set(index, pickup.owner!)
      })
      // Once the clocks have had time to meet.
      if (frame > 180 && !page.result) {
        clockError = Math.max(clockError, Math.abs(client.clock() - ((performance.now() - startedAt) * 60) / 1000))
      }
    })
  }
  lobby.close()
  return { drivers, jump, clockError, changedOwner, opened: owners[0]!.size }
}

it.each([1, 2, 3])('keeps two screens and the server together (seed %i)', async (seed) => {
  const { drivers, jump, clockError, changedOwner, opened } = await race(seed)
  const [one, two] = drivers.map(({ page }) => page) as [
    (typeof drivers)[number]['page'],
    (typeof drivers)[number]['page'],
  ]
  // Both screens end as the server did, and as each other.
  for (const page of [one, two]) expect(standingsOf(page.client!.state)).toEqual(page.result!.standings)
  expect(two.client!.state).toEqual(one.client!.state)
  expect(jump).toBeLessThanOrEqual(0.25)
  expect(clockError).toBeLessThan(5)
  expect(changedOwner).toEqual([])
  expect(opened).toBeGreaterThan(0)
  if (process.env['RACE_REPORT']) console.log(`seed ${seed}: largest drawn jump of a rival ${jump.toFixed(3)} lanes, clock off by ${clockError.toFixed(1)} ticks`)
}, 60_000)

it('names the rival who turns out to have been first to an item, once', () => {
  const cars = [0, 1, 2, 3].map((slot) => ({ slot, name: null, skin: null, bot: slot > 1 }))
  const client = createRaceClient(
    { matchId: 'm', seed: 1, tick: 0, you: 0, cars, inputs: [], left: [] },
    () => {},
    () => performance.now(),
  )
  const pickup = client.state.pickups[0]!
  pickup.owner = 0
  expect(client.frame().lostTo).toBeNull()
  pickup.owner = 1
  expect(client.frame().lostTo).toBe(1)
  expect(client.frame().lostTo).toBeNull()
})
