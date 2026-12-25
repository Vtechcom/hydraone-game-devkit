// Versus races in real time, over real WebSockets against the real game server, on both runtimes
// of the template unless MATCH_TARGET picks one. No head is involved, and each case has a server
// of its own.
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { build } from 'vite'
import { describe, expect, it, type TestContext } from 'vitest'

import { createReplay } from '../../templates/payment/src/match/replay.ts'
import { standingsOf } from '../../templates/payment/src/game/versus.ts'
import { CLOSE_IDLE, LATE_TICKS } from '../../templates/payment/src/match/protocol.ts'
import { roomCases } from './rooms.ts'
import { createGame, drive, waitFor, type Accepted, type Game, type Player, type Socket, type Target } from './support.ts'

const picked = process.env['MATCH_TARGET']
const targets: Target[] = picked ? [picked as Target] : ['node', 'cloudflare']
if (targets.some((target) => !['node', 'cloudflare'].includes(target))) {
  throw new Error('MATCH_TARGET must be "node" or "cloudflare".')
}

const all = <T>(...values: Promise<T>[]) => Promise.all(values)

/** A code room of the given players; the first is its host and starts the race. */
async function startRace(players: Player[]) {
  const sockets: Socket[] = []
  let code = ''
  for (const player of players) {
    const socket = await player.connect()
    socket.send(sockets.length === 0 ? { type: 'create' } : { type: 'join', code })
    code = (await socket.next('room')).code!
    sockets.push(socket)
  }
  sockets[0]!.send({ type: 'start' })
  const races = await Promise.all(sockets.map((socket) => socket.next('race', 10_000)))
  return { sockets, races }
}

/** Makes one statement of the server fail, the way a full disk or a bug in it would. */
const breakWrites = (game: Game, column: 'left_at' | 'coins_awarded') =>
  game.sql(
    `CREATE TRIGGER fault BEFORE UPDATE OF ${column} ON match_players
     BEGIN SELECT RAISE(ABORT, 'fault injected by the test'); END`,
  )

const matchStatuses = async (game: Game) =>
  (await game.sql<{ status: string }>('SELECT status FROM matches')).map((row) => row.status)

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

describe.each(targets)('versus races over WebSocket, %s', (target) => {
  // Each "wrangler dev" builds the UI into the same folder, and a second one building would restart
  // the first: the cases take turns there.
  const race = target === 'node' ? it.concurrent : it

  async function ownGame(onTestFinished: TestContext['onTestFinished']): Promise<Game> {
    const game = await createGame(target)
    onTestFinished(() => game.destroy())
    return game
  }

  race('decides a race itself: one turn each, bots fill, forged results, reconnect, rewards once', async ({ onTestFinished }) => {
    const game = await ownGame(onTestFinished)
    const [host, guest] = [await game.player(), await game.player()]
    const a = await host.connect()
    let b = await guest.connect()
    a.send({ type: 'create' })
    const { code } = await a.next('room')
    b.send({ type: 'join', code: code! })
    await b.next('room')
    for (let i = 0; i < 5; i++) a.send({ type: 'start' })

    const race = await a.next('race', 10_000)
    const startedAt = performance.now()
    const guestRace = await b.next('race', 10_000)
    expect(guestRace.seed).toBe(race.seed)
    expect(race.cars.map((car) => car.bot)).toEqual([false, false, true, true])
    expect(await all(host.turns(), guest.turns())).toEqual([2, 2])
    a.send({ type: 'start' })

    const pilot = drive(a, race)

    // The page sets its clock by this.
    b.send({ type: 'time', id: 1 })
    const time = await b.next('time')
    expect(time.id).toBe(1)
    expect(time.tick).toBeGreaterThanOrEqual(0)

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
    expect(await all(host.turns(), guest.turns())).toEqual([2, 2])

    const result = await a.next('result', 150_000)
    const took = performance.now() - startedAt
    pilot.stop()
    const theirs = await b.next('result')
    expect(theirs.standings).toEqual(result.standings)

    // The same seed and inputs give the same result here and in the compiled browser build.
    const inputs = pilot.accepted()
    // What the reconnect was told is part of what the race was decided with.
    const decided = inputs.map(([slot, tick, input]) => [slot, tick, input.direction, input.use === true])
    for (const input of resumed.inputs) expect(decided).toContainEqual(input)
    expect(resumed.inputs.length).toBeGreaterThanOrEqual(2)
    const drivers = [race.you, guestRace.you]
    expect(replayRace({ createReplay, standingsOf }, race.seed, drivers, inputs)).toEqual(result.standings)
    // The race ran in real time: over when the last driver's tick had passed on the wall clock, and
    // the inputs the server waits for after it.
    const last = Math.max(...result.standings.filter((car) => drivers.includes(car.slot)).map((car) => car.finishTick!))
    const due = ((last + LATE_TICKS) * 1000) / 60
    expect(took).toBeGreaterThan(due - 250)
    expect(took).toBeLessThan(due + 2_000)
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
      expect(await player.coins()).toBe(mine.coinsAwarded)
      expect(await player.rating()).toBe(1000 + mine.ratingChange)
      expect(await player.turns()).toBe(2)
    }
    // The pilot drives the whole track; the guest runs into almost everything.
    const place = (slot: number) => result.standings.find((standing) => standing.slot === slot)!.place!
    expect(place(race.you)).toBeLessThan(place(guestRace.you))

    // Asking again, also after a restart, repeats the result and pays nothing.
    const coins = await all(host.coins(), guest.coins())
    await game.stop('SIGKILL')
    await game.start()
    const again = await (await host.connect(race.matchId)).next('result')
    expect(again).toMatchObject({ coinsAwarded: result.coinsAwarded, coins: coins[0], standings: result.standings })
    expect(await all(host.coins(), guest.coins())).toEqual(coins)
    expect(await all(host.turns(), guest.turns())).toEqual([2, 2])
  }, 200_000)

  // A kill gives the server no chance to tidy up; a stop asks it to, and it leaves the race as it is.
  for (const signal of ['SIGKILL', 'SIGTERM'] as const) {
    race(`gives the turn back once after a ${signal} mid-race, but not to a driver who left`, async ({ onTestFinished }) => {
      const game = await ownGame(onTestFinished)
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
      expect(await all(stays.turns(), leaves.turns())).toEqual([1, 1])
      // A "leave" meant for the room, arriving late, is not giving up.
      b.send({ type: 'leave' })
      expect((await b.next('race')).matchId).toBe(race.matchId)
      // Asked again on the same connection, the race is not repeated.
      for (let i = 0; i < 5; i++) b.send({ type: 'leave' })
      b.send({ type: 'leave', matchId: race.matchId })
      await b.next('left')
      expect(b.events.filter((event) => event.type === 'race')).toHaveLength(2)
      expect((await a.next('gone')).slot).not.toBe(race.you)

      await game.stop(signal)
      expect(await all(stays.turns(), leaves.turns())).toEqual([1, 1])
      await game.start()
      expect(await all(stays.turns(), leaves.turns())).toEqual([2, 1])
      const back = await stays.connect(race.matchId)
      expect(await back.next('aborted')).toEqual({ type: 'aborted', matchId: race.matchId, refunded: true })

      await game.stop()
      await game.start()
      expect(await all(stays.turns(), leaves.turns())).toEqual([2, 1])
      expect(await stays.coins()).toBe(0)
    }, 60_000)
  }

  race('starts a quick match at once when four people are waiting', async ({ onTestFinished }) => {
    const game = await ownGame(onTestFinished)
    const players = await Promise.all(Array.from({ length: 5 }, () => game.player(2)))
    const sockets = await Promise.all(players.map((player) => player.connect()))
    for (const socket of sockets.slice(0, 3)) {
      socket.send({ type: 'quick' })
      // Fewer than four wait for more: ten seconds, and the countdown after them.
      expect((await socket.next('room')).startsInMs).toBeGreaterThan(10_000)
    }

    const fourth = sockets[3]!
    fourth.send({ type: 'quick' })
    const full = await fourth.next('room')
    expect(full).toMatchObject({ starting: true, code: null })
    expect(full.drivers).toHaveLength(4)
    expect(full.startsInMs).toBeLessThanOrEqual(3000)

    // The full room is closed: a fifth person opens the next one.
    const fifth = sockets[4]!
    fifth.send({ type: 'quick' })
    expect((await fifth.next('room')).drivers).toHaveLength(1)
    fifth.send({ type: 'leave' })

    const four = sockets.slice(0, 4)
    const races = await Promise.all(four.map((socket) => socket.next('race', 8_000)))
    expect(races[0]!.cars.map((car) => car.bot)).toEqual([false, false, false, false])
    expect(races.map((race) => race.you).sort()).toEqual([0, 1, 2, 3])
    expect(await all(...players.map((player) => player.turns()))).toEqual([1, 1, 1, 1, 2])
    four.forEach((socket, i) => socket.send({ type: 'leave', matchId: races[i]!.matchId }))
    await Promise.all(four.map((socket) => socket.next('left')))
  }, 60_000)

  race('gives the turns back once when the server fails during a race', async ({ onTestFinished }) => {
    const game = await ownGame(onTestFinished)
    const players = [await game.player(2), await game.player(2)]
    const { sockets, races } = await startRace(players)
    const [a, b] = sockets
    expect(await all(...players.map((player) => player.turns()))).toEqual([1, 1])

    // The server cannot record that the guest gives up: the race fails, and nobody has left it.
    await breakWrites(game, 'left_at')
    b!.send({ type: 'leave', matchId: races[1]!.matchId })
    const aborted = { type: 'aborted', matchId: races[0]!.matchId, refunded: true }
    expect(await a!.next('aborted')).toEqual(aborted)
    expect(await b!.next('aborted')).toEqual(aborted)
    expect(await all(...players.map((player) => player.turns()))).toEqual([2, 2])
    expect(await matchStatuses(game)).toEqual(['aborted'])
    // "wrangler dev" passes the log of the object on a little later than the messages arrive.
    await waitFor('the failure in the log', () => game.output().includes('A race failed.'))

    // The server goes on, and a restart finds nothing left to give back.
    a!.send({ type: 'create' })
    await a!.next('room')
    await game.stop()
    await game.start()
    expect(await all(...players.map((player) => player.turns()))).toEqual([2, 2])
  }, 60_000)

  race('keeps trying to give the turns back while the database takes no writes', async ({ onTestFinished }) => {
    const game = await ownGame(onTestFinished)
    const players = [await game.player(2), await game.player(2)]
    const { sockets, races } = await startRace(players)
    const [a, b] = sockets
    const { matchId } = races[0]!

    const unlock = await game.lock()
    b!.send({ type: 'leave', matchId })
    // Waiting for the lock blocks the process, so it must not be for long. Asked while it waits.
    await sleep(100)
    const asked = performance.now()
    expect((await game.call('GET', '/healthz')).status).toBe(200)
    expect(performance.now() - asked).toBeLessThan(2_000)
    const pending = { type: 'aborted', matchId, refunded: false }
    expect(await a!.next('aborted')).toEqual(pending)
    expect(await b!.next('aborted')).toEqual(pending)
    // A driver who comes back meanwhile hears the same, and may not be told the race is unknown.
    const back = await players[0]!.connect(matchId)
    expect(await back.next('aborted')).toEqual(pending)
    expect(await all(...players.map((player) => player.turns()))).toEqual([1, 1])

    await unlock()
    const done = { ...pending, refunded: true }
    expect(await back.next('aborted', 15_000)).toEqual(done)
    expect(await b!.next('aborted')).toEqual(done)
    expect(await all(...players.map((player) => player.turns()))).toEqual([2, 2])
    expect(await matchStatuses(game)).toEqual(['aborted'])
  }, 60_000)

  race('closes a room once its countdown starts', async ({ onTestFinished }) => {
    const game = await ownGame(onTestFinished)
    const [host, late] = [await game.player(1), await game.player(1)]
    const a = await host.connect()
    const b = await late.connect()
    a.send({ type: 'create' })
    const { code } = await a.next('room')
    a.send({ type: 'start' })
    expect((await a.next('room')).starting).toBe(true)

    b.send({ type: 'join', code: code! })
    expect((await b.next('error')).code).toBe('ROOM_STARTED')
    const race = await a.next('race', 10_000)
    b.send({ type: 'join', code: code! })
    expect((await b.next('error')).code).toBe('ROOM_STARTED')
    expect(race.cars.filter((car) => !car.bot)).toHaveLength(1)
    expect(await all(host.turns(), late.turns())).toEqual([0, 1])
  }, 60_000)

  race('starts without the members who have no turn or no connection, and charges only the rest', async ({
    onTestFinished,
  }) => {
    const game = await ownGame(onTestFinished)
    const [ready, spent, silent] = [await game.player(1), await game.player(1), await game.player(1)]
    const a = await ready.connect()
    const b = await spent.connect()
    // Stays connected but no longer answers pings.
    const c = await silent.connect(undefined, { autoPong: false })
    a.send({ type: 'create' })
    const { code } = await a.next('room')
    for (const socket of [b, c]) {
      socket.send({ type: 'join', code: code! })
      await socket.next('room')
    }
    a.send({ type: 'start' })
    await game.sql('UPDATE players SET turns = 0 WHERE address = ?', spent.address)

    const race = await a.next('race', 10_000)
    expect(race.cars.map((car) => car.bot)).toEqual([false, true, true, true])
    expect((await b.next('error')).code).toBe('NO_TURNS')
    expect((await c.next('error')).code).toBe('NO_ANSWER')
    await Promise.all([b.next('left'), c.next('left')])
    expect([b, c].flatMap((socket) => socket.events.filter((event) => event.type === 'race'))).toEqual([])
    expect(await all(ready.turns(), spent.turns(), silent.turns())).toEqual([0, 0, 1])
    expect(await game.sql('SELECT player FROM match_players')).toEqual([{ player: ready.address }])
  }, 60_000)

  race('keeps the result of a driver who leaves after crossing the line', async ({ onTestFinished }) => {
    const game = await ownGame(onTestFinished)
    const [first, last] = [await game.player(1), await game.player(1)]
    const { sockets, races } = await startRace([first, last])
    const [a, b] = sockets
    const { matchId, you } = races[0]!
    const pilot = drive(a!, races[0]!)
    onTestFinished(() => pilot.stop())

    // The other driver does nothing and so finishes at least two seconds later.
    await waitFor('the pilot to finish', () => pilot.replay.state.cars[you]!.finishTick !== null, 150_000)
    await sleep(1000)
    pilot.stop()
    a!.send({ type: 'leave', matchId })
    await a!.next('left')
    expect(await matchStatuses(game)).toEqual(['running'])

    const theirs = await b!.next('result', 30_000)
    expect(b!.events.some((event) => event.type === 'gone')).toBe(false)
    const standingOf = (slot: number) => theirs.standings.find((candidate) => candidate.slot === slot)!
    const standing = standingOf(you)
    // Ranked as a car that finished, not as one that gave up, and ahead of the other driver.
    expect(standing.finishTick).not.toBeNull()
    expect(standing.place).toBeLessThan(standingOf(races[1]!.you).place!)
    // A bot may still have been faster: then there is no bonus and no rating.
    const won = standing.place === 1
    const coins = Math.min(standing.coins, 20) + (won ? 10 : 0)
    expect(coins).toBeGreaterThan(0)
    expect(await all(first.turns(), first.coins(), first.rating())).toEqual([0, coins, won ? 1025 : 1000])
    // The result is still theirs to ask for.
    expect((await (await first.connect(matchId)).next('result')).standings).toEqual(theirs.standings)
  }, 200_000)

  race('does not wait for a locked database once for every race', async ({ onTestFinished }) => {
    const game = await ownGame(onTestFinished)
    const players = await Promise.all(Array.from({ length: 4 }, () => game.player(1)))
    const running: Awaited<ReturnType<typeof startRace>>[] = []
    for (const player of players) running.push(await startRace([player]))

    const unlock = await game.lock()
    const asked = performance.now()
    for (const { sockets, races } of running) sockets[0]!.send({ type: 'leave', matchId: races[0]!.matchId })
    await Promise.all(running.map(({ sockets }) => sockets[0]!.next('aborted')))
    // One race waits for the lock; four of them one after the other would take four seconds.
    expect(performance.now() - asked).toBeLessThan(2_500)

    await unlock()
    const back = async () => (await all(...players.map((player) => player.turns()))).every((turns) => turns === 1)
    await waitFor('the turns to come back', back, 15_000)
    expect(await matchStatuses(game)).toEqual(['aborted', 'aborted', 'aborted', 'aborted'])
  }, 60_000)

  race('pays nothing and gives the turn back once when closing a race fails', async ({ onTestFinished }) => {
    const game = await ownGame(onTestFinished)
    const player = await game.player(2)
    const { sockets, races } = await startRace([player])
    const [socket] = sockets
    // Fails after the coins were added, inside the transaction that closes the race.
    await breakWrites(game, 'coins_awarded')
    const pilot = drive(socket!, races[0]!)
    onTestFinished(() => pilot.stop())

    const aborted = await socket!.next('aborted', 150_000)
    pilot.stop()
    expect(aborted.matchId).toBe(races[0]!.matchId)
    // There were coins to pay: the failed transaction took them back.
    expect(pilot.replay.state.cars[races[0]!.you]!.collected).toBeGreaterThan(0)
    expect(await all(player.turns(), player.coins())).toEqual([2, 0])
    expect(await matchStatuses(game)).toEqual(['aborted'])
    expect(socket!.events.some((event) => event.type === 'result')).toBe(false)

    await game.stop('SIGKILL')
    await game.start()
    expect(await (await player.connect(aborted.matchId)).next('aborted')).toEqual(aborted)
    expect(await all(player.turns(), player.coins())).toEqual([2, 0])
  }, 200_000)

  // A deploy replaces the object while the runtime goes on, unlike a stop of the whole server.
  it.runIf(target === 'cloudflare')('gives the turn back once when the object is replaced mid-race', async ({ onTestFinished }) => {
    const game = await ownGame(onTestFinished)
    const players = [await game.player(2), await game.player(2)]
    const { sockets, races } = await startRace(players)
    const { matchId } = races[0]!

    await game.replaceObject()
    await Promise.all(sockets.map((socket) => socket.closed))
    const back = await players[0]!.connect(matchId)
    expect(await back.next('aborted')).toEqual({ type: 'aborted', matchId, refunded: true })
    expect(await all(...players.map((player) => player.turns()))).toEqual([2, 2])
    await game.replaceObject()
    await back.closed
    await players[1]!.connect()
    expect(await all(...players.map((player) => player.turns()))).toEqual([2, 2])
    expect(await matchStatuses(game)).toEqual(['aborted'])
  }, 60_000)

  it.runIf(target === 'cloudflare')('closes a socket nobody uses, but not one in a room or a race', async ({ onTestFinished }) => {
    const game = await ownGame(onTestFinished)
    const [idle, host, driver] = [await game.player(), await game.player(), await game.player()]
    const lobby = await idle.connect()
    const room = await host.connect()
    room.send({ type: 'create' })
    await room.next('room')
    // Drives nothing, so nothing is said either way until the race is over.
    const { sockets } = await startRace([driver])
    const openedAt = performance.now()

    expect(await lobby.closed).toBe(CLOSE_IDLE)
    expect(performance.now() - openedAt).toBeGreaterThan(115_000)
    expect([room.raw.readyState, sockets[0]!.raw.readyState]).toEqual([room.raw.OPEN, room.raw.OPEN])
  }, 180_000)
})

// `pnpm test` runs these on Node.js.
describe.runIf(targets.includes('cloudflare'))('versus rooms over WebSocket, cloudflare', () => roomCases('cloudflare'))
