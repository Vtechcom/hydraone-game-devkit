// The parts of versus play that end before a race runs, over real WebSockets against the real
// game server: match.test.ts runs them on Node.js, match.integration.test.ts on Cloudflare. The
// races themselves are in the latter.
import { connect } from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'

import { afterAll, beforeAll, expect, it } from 'vitest'

import { SOCKET_PATH, type ServerEvent } from '../../templates/payment/src/match/protocol.ts'
import { createGame, waitFor, type Game, type Socket, type Target } from './support.ts'

/** The newest view of the room a socket was sent. */
const room = (socket: Socket) =>
  socket.events.filter((event): event is Extract<ServerEvent, { type: 'room' }> => event.type === 'room').at(-1)

const all = <T>(...values: Promise<T>[]) => Promise.all(values)

export function roomCases(target: Target): void {
  let game: Game
  beforeAll(async () => {
    game = await createGame(target)
  }, 60_000)
  afterAll(async () => game?.destroy())

  // One "wrangler dev" is enough, and it keeps the cases apart: see match.integration.test.ts.
  const rooms = target === 'node' ? it.concurrent : it

  rooms('refuses foreign and unsigned sockets, and a bad client harms nobody else', async () => {
    const good = await game.player()
    const bystander = await good.connect()
    const catalog = await game.call<{ pvpWinnerCoins: number; versus: boolean }>('GET', '/api/catalog')
    expect(catalog.body).toMatchObject({ pvpWinnerCoins: 10, versus: true })

    await expect(game.open('https://elsewhere.example')).rejects.toThrow('403')
    if (target === 'cloudflare') {
      // Compared with PUBLIC_ORIGIN, so a caller who chooses the Host header as well gets nowhere.
      await expect(game.open(game.base)).rejects.toThrow('403')
      const forged = { headers: { host: 'elsewhere.example' } }
      await expect(game.open('https://elsewhere.example', forged)).rejects.toThrow('403')
    }
    // Nothing but the upgrade of the socket's own path is answered there.
    await expect(game.open(undefined, { path: `${SOCKET_PATH}?x` })).rejects.toThrow('404')
    await expect(game.open(undefined, { path: '/api/elsewhere' })).rejects.toThrow('404')
    expect((await game.call('GET', SOCKET_PATH)).status).toBe(404)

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

  // Node.js holds the connection of a refused upgrade itself; Cloudflare's network does it there.
  it.runIf(target === 'node')('lets go of a refused upgrade even when the client keeps its side open', async () => {
    const client = connect({ port: Number(new URL(game.base).port), host: '127.0.0.1', allowHalfOpen: true })
    const dropped = new Promise<boolean>((resolve) => {
      client.on('error', () => resolve(true))
      setTimeout(() => resolve(false), 3_000)
    })
    client.write(
      'GET /elsewhere HTTP/1.1\r\nHost: game\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n',
    )
    client.resume()
    // A socket the server has destroyed answers further data with a reset.
    client.on('end', () => {
      const poke = setInterval(() => (client.destroyed ? clearInterval(poke) : client.write('still here')), 100)
      void dropped.then(() => clearInterval(poke))
    })
    expect(await dropped).toBe(true)
    client.destroy()
  }, 10_000)

  rooms('hangs up on a socket that says nothing for five seconds', async () => {
    const silent = await game.open()
    const opened = performance.now()
    expect(await silent.closed).toBe(game.cutOff)
    expect(performance.now() - opened).toBeGreaterThan(4_000)
  }, 15_000)

  rooms('lets a player in past a full list of idle sockets, cutting off the oldest', async ({ onTestFinished }) => {
    // Filling a waiting list cuts off sockets of other cases: on Node.js, where they run side by side,
    // this one has a server of its own.
    const crowded = target === 'node' ? await createGame(target) : game
    if (crowded !== game) onTestFinished(() => crowded.destroy())
    const player = await crowded.player()
    const idle: Socket[] = []
    for (let i = 0; i < 100; i++) idle.push(await crowded.open())

    const socket = await player.connect()
    expect(await idle[0]!.closed).toBe(crowded.cutOff)
    expect(idle.slice(1).every((other) => other.raw.readyState === other.raw.OPEN)).toBe(true)
    socket.send({ type: 'create' })
    await socket.next('room')
  }, 30_000)

  rooms('does not charge a player whose connection stopped answering before the start', async () => {
    const player = await game.player(1)
    // Like a phone that lost its signal: nothing is closed, pings simply stay unanswered.
    const dead = await player.connect(undefined, { autoPong: false })
    dead.send({ type: 'create' })
    await dead.next('room')
    dead.send({ type: 'start' })

    expect((await dead.next('error', 8_000)).code).toBe('NO_ANSWER')
    await dead.next('left')
    expect(dead.events.some((event) => event.type === 'race')).toBe(false)
    expect(await player.turns()).toBe(1)
  }, 15_000)

  rooms('cuts off a connection that stops answering, and takes its driver out of the room', async () => {
    const [host, gone] = [await game.player(), await game.player()]
    const a = await host.connect()
    a.send({ type: 'create' })
    const { code } = await a.next('room')
    // Answers no ping, like a phone that lost its signal: cut off at the second one it misses.
    const b = await gone.connect(undefined, { autoPong: false })
    b.send({ type: 'join', code: code! })
    await b.next('room')

    expect(await b.closed).toBe(game.cutOff)
    await waitFor('the host to be alone', () => room(a)!.drivers.length === 1)
    a.send({ type: 'leave' })
  }, 60_000)

  rooms('counts messages per wallet, so reconnecting does not buy more', async () => {
    const player = await game.player()
    const first = await player.connect()
    for (let i = 0; i < 55; i++) first.send({ type: 'start' })
    await first.close()

    // What a fresh connection could send, but what is left of this player's allowance cannot.
    const second = await player.connect()
    for (let i = 0; i < 50; i++) second.send({ type: 'start' })
    expect(await second.closed).toBe(1008)
  }, 15_000)

  rooms('stops a player who guesses room codes', async () => {
    const [host, guesser] = [await game.player(), await game.player()]
    const a = await host.connect()
    a.send({ type: 'create' })
    const { code } = await a.next('room')

    const b = await guesser.connect()
    for (let i = 0; i < 10; i++) {
      // No code contains a zero.
      b.send({ type: 'join', code: '00000' })
      expect((await b.next('error')).code).toBe('ROOM_NOT_FOUND')
    }
    // Now even the right code is refused.
    b.send({ type: 'join', code: code! })
    expect((await b.next('error')).code).toBe('TOO_MANY_CODES')
    a.send({ type: 'leave' })
  }, 15_000)

  rooms('names every driver, and keeps two players from passing for one another', async () => {
    const [first, second] = [await game.player(), await game.player()]
    const a = await first.connect()
    const b = await second.connect()
    const generated = a.events.find((event) => event.type === 'welcome')!.name
    expect(generated).toMatch(/^\S+ \S+$/)

    a.send({ type: 'create' })
    const { code, drivers } = await a.next('room')
    expect(drivers[0]!.name).toBe(generated)
    b.send({ type: 'join', code: code! })
    await b.next('room')

    a.send({ type: 'name', name: '  Turbo   Đạt ' })
    expect((await a.next('named')).name).toBe('Turbo Đạt')
    await waitFor('the guest to see the new name', () => room(b)!.drivers[0]!.name === 'Turbo Đạt')

    for (const name of ['TURBO ĐẠT', 'Turbo-Đạt', 'Turb0 Đạt', 'bot 2', 'B0t1', 'You', generated.replace(' ', '_')]) {
      b.send({ type: 'name', name })
      expect((await b.next('error')).code).toBe('NAME_TAKEN')
    }
    // Too short or long, markup, stacked marks, a letter that shows as nothing, a Cyrillic look-alike.
    for (const name of ['x', 'thirteen chars', '<b>hi</b>', 'Z\u0336\u0336\u0336', 'Bo\u3164', '\u0422urbo']) {
      b.send({ type: 'name', name })
      expect((await b.next('error')).code).toBe('BAD_NAME')
    }

    // Changing it again at once is refused: everyone in the room would redraw.
    a.send({ type: 'name', name: 'Speedy' })
    expect((await a.next('error')).code).toBe('NAME_TOO_SOON')

    a.send({ type: 'leave' })
    b.send({ type: 'leave' })
    await a.close()
    const again = await first.connect()
    expect(again.events.find((event) => event.type === 'welcome')!.name).toBe('Turbo Đạt')
  }, 20_000)

  rooms('seats four in a room and turns a fifth away', async () => {
    const players = await Promise.all(Array.from({ length: 5 }, () => game.player(1)))
    const [host, second, third, fourth, fifth] = await Promise.all(players.map((player) => player.connect()))
    host!.send({ type: 'create' })
    const { code } = await host!.next('room')
    for (const socket of [second!, third!, fourth!]) {
      socket.send({ type: 'join', code: code! })
      await socket.next('room')
    }

    fifth!.send({ type: 'join', code: code! })
    expect((await fifth!.next('error')).code).toBe('ROOM_FULL')
    await waitFor('the host to see four drivers', () => room(host!)?.drivers.length === 4)
    expect(room(host!)!.drivers.map((driver) => driver.slot)).toEqual([0, 1, 2, 3])

    // A place that is given up can be taken.
    second!.send({ type: 'leave' })
    await second!.next('left')
    fifth!.send({ type: 'join', code: code! })
    expect((await fifth!.next('room')).you).toBe(1)

    for (const socket of [host!, third!, fourth!, fifth!]) socket.send({ type: 'leave' })
    await fifth!.next('left')
    expect(await all(...players.map((player) => player.turns()))).toEqual([1, 1, 1, 1, 1])
  }, 30_000)

  rooms('takes no turn for a room that ends before the race starts', async () => {
    const [host, guest, broke, spender] = [
      await game.player(1),
      await game.player(1),
      await game.player(0),
      await game.player(1),
    ]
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
    async function cancelled(): Promise<void> {
      a2.send({ type: 'start' })
      await waitFor('the countdown', () => room(b)?.starting === true)
      a2.send({ type: 'leave' })
      await b.close()
      await sleep(3500)
      expect(await all(host.turns(), guest.turns())).toEqual([1, 1])
      expect(a2.events.some((event) => event.type === 'race')).toBe(false)
    }

    // The last turn goes elsewhere during the countdown: no race, nothing taken twice.
    async function turnSpent(): Promise<void> {
      const socket = await spender.connect()
      socket.send({ type: 'create' })
      await socket.next('room')
      socket.send({ type: 'start' })
      await waitFor('the countdown', () => room(socket)?.starting === true)
      await game.sql('UPDATE players SET turns = 0 WHERE address = ?', spender.address)
      expect((await socket.next('error', 10_000)).code).toBe('NO_TURNS')
      expect(await spender.turns()).toBe(0)
    }

    await Promise.all([cancelled(), turnSpent()])
    expect(await game.sql('SELECT COUNT(*) AS n FROM matches')).toEqual([{ n: 0 }])
    await a2.close()
  }, 30_000)
}
