import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { build } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createReplay } from '../../templates/payment/src/match/replay.ts'
import { standingsOf } from '../../templates/payment/src/game/versus.ts'
import { createGame, drive, waitFor, type Accepted, type Game } from './support.ts'

let game: Game

beforeAll(async () => {
  game = await createGame()
}, 30_000)
afterAll(async () => game?.destroy())

/** The race the given inputs lead to, with the simulation given. */
function replayRace(
  modules: { createReplay: typeof createReplay; standingsOf: typeof standingsOf },
  seed: number,
  drivers: number[],
  inputs: Accepted[],
) {
  const replay = modules.createReplay(seed, drivers)
  for (const input of inputs) replay.set(...input)
  replay.advance(Number.MAX_SAFE_INTEGER)
  return modules.standingsOf(replay.state)
}

describe('versus over WebSocket', () => {
  it('refuses foreign and unsigned sockets, and a bad client harms nobody else', async () => {
    const good = await game.player()
    const bystander = await good.connect()
    const catalog = await game.call<{ pvpWinnerCoins: number }>('GET', '/api/catalog')
    expect(catalog.body.pvpWinnerCoins).toBe(10)

    await expect(game.open('https://elsewhere.example')).rejects.toThrow('403')

    const unsigned = await game.open()
    unsigned.send({ type: 'quick' })
    expect(await unsigned.closed).toBe(1008)
    const forged = await game.open()
    forged.send({ type: 'hello', token: 'not.a.token' })
    expect(await forged.closed).toBe(4002)

    const garbage = await (await game.player()).connect()
    for (const message of ['{', 'null', '{"type":"result","places":[]}', '{"type":"input","tick":-1}', '[]']) {
      garbage.send(message)
    }
    expect(await garbage.closed).toBe(1008)

    const huge = await (await game.player()).connect()
    huge.send({ type: 'join', code: 'A'.repeat(5000) })
    expect(await huge.closed).not.toBe(1000)

    const flood = await (await game.player()).connect()
    for (let i = 0; i < 500; i++) flood.send({ type: 'start' })
    expect(await flood.closed).toBe(1008)

    bystander.send({ type: 'create' })
    expect((await bystander.next('room')).code).toMatch(/^[A-Z2-9]{5}$/)
    bystander.send({ type: 'leave' })
    await bystander.close()
    expect((await game.call('GET', '/healthz')).status).toBe(200)
  }, 30_000)

  it('takes no turn for a room that ends before the race starts', async () => {
    const [host, guest, broke] = [await game.player(1), await game.player(1), await game.player(0)]
    const a = await host.connect()
    const b = await guest.connect()

    const c = await broke.connect()
    c.send({ type: 'quick' })
    expect((await c.next('error')).code).toBe('NO_TURNS')

    a.send({ type: 'create' })
    const { code } = await a.next('room')
    b.send({ type: 'join', code: code!.toLowerCase() })
    expect((await b.next('room')).drivers).toHaveLength(2)
    b.send({ type: 'create' })
    expect((await b.next('error')).code).toBe('ALREADY_IN_ROOM')
    b.send({ type: 'start' })
    expect((await b.next('error')).code).toBe('NOT_HOST')

    // A second connection of the same account takes over the room.
    const a2 = await host.connect()
    expect(await a.closed).toBe(4001)
    expect((await a2.next('room')).drivers).toHaveLength(2)

    // Cancelled during the countdown: one leaves, the other drops the connection.
    a2.send({ type: 'start' })
    await waitFor('the countdown', () => b.events.some((event) => event.type === 'room' && event.starting))
    a2.send({ type: 'leave' })
    await b.close()
    await sleep(3500)
    expect([host.turns(), guest.turns()]).toEqual([1, 1])
    expect(a2.events.some((event) => event.type === 'race')).toBe(false)

    // The last turn goes elsewhere during the countdown: no race, nothing taken twice.
    a2.send({ type: 'create' })
    await a2.next('room')
    a2.send({ type: 'start' })
    game.database((db) => db.prepare('UPDATE players SET turns = 0 WHERE address = ?').run(host.address))
    expect((await a2.next('error', 10_000)).code).toBe('NO_TURNS')
    expect(host.turns()).toBe(0)
    expect(game.database((db) => db.prepare('SELECT COUNT(*) AS n FROM matches').get())).toEqual({ n: 0 })
    await a2.close()
  }, 40_000)

  it('decides a race itself: one turn each, bots fill, forged results, reconnect, rewards once', async () => {
    const [host, guest] = [await game.player(), await game.player()]
    const a = await host.connect()
    let b = await guest.connect()
    a.send({ type: 'create' })
    const { code } = await a.next('room')
    b.send({ type: 'join', code: code! })
    await b.next('room')
    for (let i = 0; i < 5; i++) a.send({ type: 'start' })

    const race = await a.next('race', 10_000)
    const guestRace = await b.next('race', 10_000)
    expect(guestRace.seed).toBe(race.seed)
    expect(race.cars.map((car) => car.bot)).toEqual([false, false, true, true])
    expect([host.turns(), guest.turns()]).toEqual([2, 2])
    a.send({ type: 'start' })

    const pilot = drive(a, race)

    // The guest barely drives, and tries everything a modified browser could.
    b.send({ type: 'input', seq: 1, tick: 20, direction: 1, use: false, z: 3600, place: 1 })
    expect((await b.next('ack')).tick).toEqual(expect.any(Number))
    b.send({ type: 'result', matchId: race.matchId, place: 1, coins: 999 })
    expect((await b.next('error')).code).toBe('BAD_MESSAGE')
    b.send({ type: 'finish', score: 999_999 })
    expect((await b.next('error')).code).toBe('BAD_MESSAGE')
    const claimed = await game.call('POST', `/api/runs/${race.matchId}/finish`, guest.token, { score: 1, coins: 20 })
    expect(claimed.status).toBe(404)
    // "use" without holding anything, far ahead of the clock: accepted late at most, never a win.
    b.send({ type: 'input', seq: 2, tick: 100_000, direction: 0, use: true })
    const clamped = (await b.next('ack')).tick!
    expect(clamped).toBeLessThan(600)

    // Drop the guest mid-race and come back.
    await sleep(3000)
    await b.close()
    await sleep(1000)
    b = await guest.connect(race.matchId)
    const resumed = await b.next('race')
    expect(resumed).toMatchObject({ matchId: race.matchId, seed: race.seed, you: guestRace.you })
    expect(resumed.tick).toBeGreaterThan(200)
    expect(resumed.inputs.filter(([slot]) => slot === resumed.you)).toHaveLength(2)
    b.send({ type: 'input', seq: 3, tick: 1, direction: -1, use: false })
    const late = (await b.next('ack')).tick!
    // A tick long past moves to the first open one.
    expect(late).toBeGreaterThan(200)
    expect([host.turns(), guest.turns()]).toEqual([2, 2])

    const result = await a.next('result', 150_000)
    pilot.stop()
    const theirs = await b.next('result')
    expect(theirs.standings).toEqual(result.standings)

    // The same seed and inputs give the same result here and in the compiled browser build.
    const inputs = pilot.accepted()
    // What the reconnect was told is part of what the race was decided with.
    for (const [slot, tick, direction, use] of resumed.inputs.filter(([slot]) => slot === race.you)) {
      expect(inputs).toContainEqual([slot, tick, { direction, use }])
    }
    const drivers = [race.you, guestRace.you]
    expect(replayRace({ createReplay, standingsOf }, race.seed, drivers, inputs)).toEqual(result.standings)
    const outDir = await mkdtemp(join(tmpdir(), 'match-build-'))
    try {
      await build({
        configFile: false,
        logLevel: 'silent',
        build: {
          outDir,
          lib: { entry: fileURLToPath(new URL('./browser-entry.ts', import.meta.url)), formats: ['es'], fileName: 'race' },
        },
      })
      const built = (await import(pathToFileURL(join(outDir, 'race.js')).href)) as Parameters<typeof replayRace>[0]
      expect(replayRace(built, race.seed, drivers, inputs)).toEqual(result.standings)
    } finally {
      await rm(outDir, { recursive: true, force: true })
    }

    // Rewards follow the standings: track coins, plus the bonus and rating for a human winner.
    for (const [player, mine] of [
      [host, result],
      [guest, theirs],
    ] as const) {
      const standing = mine.standings.find((candidate) => candidate.slot === mine.you)!
      const won = standing.place === 1
      expect(mine.coinsAwarded).toBe(Math.min(standing.coins, 20) + (won ? 10 : 0))
      expect(mine.ratingChange).toBe(won ? 25 : 0)
      expect(player.coins()).toBe(mine.coinsAwarded)
      expect(player.rating()).toBe(1000 + mine.ratingChange)
      expect(player.turns()).toBe(2)
    }
    // The pilot drives the whole track; the guest runs into almost everything.
    const place = (slot: number) => result.standings.find((standing) => standing.slot === slot)!.place!
    expect(place(race.you)).toBeLessThan(place(guestRace.you))

    // Asking again, also after a restart, repeats the result and pays nothing.
    const coins = [host.coins(), guest.coins()]
    await game.stop('SIGKILL')
    await game.start()
    const again = await (await host.connect(race.matchId)).next('result')
    expect(again).toMatchObject({ coinsAwarded: result.coinsAwarded, coins: coins[0], standings: result.standings })
    expect([host.coins(), guest.coins()]).toEqual(coins)
    expect([host.turns(), guest.turns()]).toEqual([2, 2])
  }, 200_000)

  it('gives the turn back once when the server is killed mid-race, but not to a driver who left', async () => {
    const [stays, leaves] = [await game.player(2), await game.player(2)]
    const a = await stays.connect()
    const b = await leaves.connect()
    a.send({ type: 'quick' })
    await a.next('room')
    b.send({ type: 'quick' })
    expect((await b.next('room')).code).toBeNull()

    const race = await a.next('race', 20_000)
    await b.next('race')
    expect(race.cars.filter((car) => car.bot)).toHaveLength(2)
    expect([stays.turns(), leaves.turns()]).toEqual([1, 1])
    b.send({ type: 'leave' })
    await b.next('left')
    expect((await a.next('gone')).slot).not.toBe(race.you)

    await game.stop('SIGKILL')
    expect([stays.turns(), leaves.turns()]).toEqual([1, 1])
    await game.start()
    expect([stays.turns(), leaves.turns()]).toEqual([2, 1])
    const back = await stays.connect(race.matchId)
    expect(await back.next('aborted')).toEqual({ type: 'aborted', matchId: race.matchId })

    await game.stop()
    await game.start()
    expect([stays.turns(), leaves.turns()]).toEqual([2, 1])
    expect(stays.coins()).toBe(0)
  }, 60_000)
})
