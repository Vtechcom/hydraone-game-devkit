// Rooms, quick match and the races themselves. The server owns the clock and runs the race
// from the seed and the inputs it accepted; nothing else a browser says is used.
import { randomInt } from 'node:crypto'

import { TICK_RATE } from '../../src/game/sim.ts'
import {
  allDone,
  CARS,
  createVersus,
  driversDone,
  standingsOf,
  stepVersus,
  type CarInput,
  type VersusState,
} from '../../src/game/versus.ts'
import {
  AHEAD_TICKS,
  CLOSE_REPLACED,
  LATE_TICKS,
  MAX_NAME_LENGTH,
  type Command,
  type ServerEvent,
} from '../../src/match/protocol.ts'
import type { Grants } from '../economy/grants.ts'
import type { Shop } from '../economy/shop.ts'
import { cleanName } from './names.ts'
import type { MatchStore } from './store.ts'

const QUICK_WAIT_MS = 10_000
const COUNTDOWN_MS = 3_000
const LOOP_MS = 50
/** How often a refund the database did not take is tried again. */
const REFUND_RETRY_MS = 5_000
const CODE_LENGTH = 5
/** Wrong room codes a player may try within a minute, so that codes cannot be searched for. */
const MAX_WRONG_CODES = 10
const WRONG_CODE_WINDOW_MS = 60_000
/** A new name redraws the screen of everyone in the room, so it cannot be changed again at once. */
const RENAME_PAUSE_MS = 2_000
/** No characters that look alike. */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export interface Connection {
  send(event: ServerEvent): void
  close(code: number, reason: string): void
  /** Pings the browser. The returned function tells whether that ping has been answered. */
  probe(): () => boolean
}

interface Member {
  address: string
  slot: number
  name: string
  skin: string | null
}

interface Race {
  matchId: string
  seed: number
  startedAt: number
  state: VersusState
  inputs: Map<number, Map<number, CarInput>>
  /** Tick of the last accepted input of each slot. */
  lastTick: Map<number, number>
  timer: NodeJS.Timeout
}

interface Room {
  code: string | null
  /** In the order they joined: the first one is the host. */
  members: Member[]
  starting: boolean
  /** The ping sent to each member when the countdown began. */
  probes: Map<string, { connection: Connection; answered: () => boolean }>
  startsAt: number | null
  timer: NodeJS.Timeout | undefined
  race: Race | null
}

type ErrorCode =
  | 'ALREADY_IN_ROOM'
  | 'NO_TURNS'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ROOM_STARTED'
  | 'NOT_HOST'
  | 'TOO_MANY_CODES'
  | 'NO_ANSWER'
  | 'BAD_NAME'
  | 'NAME_TAKEN'
  | 'NAME_TOO_SOON'
  | 'NEED_DRIVERS'

const MESSAGES: Record<ErrorCode, string> = {
  ALREADY_IN_ROOM: 'You are already in a room.',
  NO_TURNS: 'You have no turns left.',
  ROOM_NOT_FOUND: 'There is no room with this code.',
  ROOM_FULL: 'This room is full.',
  ROOM_STARTED: 'This race has already started.',
  NOT_HOST: 'Only the host of the room can start it.',
  TOO_MANY_CODES: 'Too many wrong room codes. Wait a minute and try again.',
  NO_ANSWER: 'Your connection did not answer before the start. You left the room and were not charged.',
  BAD_NAME: `A name has 2 to ${MAX_NAME_LENGTH} Latin letters or digits. Spaces, dots, dashes and underscores are fine.`,
  NAME_TAKEN: 'That name is taken.',
  NAME_TOO_SOON: 'Wait a moment before changing your name again.',
  NEED_DRIVERS: 'This race needs one more driver. Wait for somebody to join.',
}

/** How long the race has run, in ticks and parts of one. */
const elapsed = (race: Race) => ((performance.now() - race.startedAt) * TICK_RATE) / 1000
const elapsedTicks = (race: Race) => Math.floor(elapsed(race))

export function createLobby({
  store,
  grants,
  shop,
  minDrivers = 1,
}: {
  store: MatchStore
  grants: Grants
  shop: Shop
  /** A race starts only with this many drivers who pay a turn. With fewer, they keep waiting. */
  minDrivers?: number
}) {
  const connections = new Map<string, Connection>()
  /** Connections that were already sent their race again for a "leave" meant for the room. */
  const reminded = new WeakSet<Connection>()
  /** The one room or running race of each player. */
  const roomOf = new Map<string, Room>()
  const codes = new Map<string, Room>()
  let quickRoom: Room | null = null
  /** Failed races whose turns are still to be given back, with the drivers to tell. */
  const unrefunded = new Map<string, string[]>()
  let refundTimer: NodeJS.Timeout | undefined
  /** Players who have just changed their name. */
  const renamed = new Set<string>()
  /** When each player tried a wrong room code in the last minute. */
  const wrongCodes = new Map<string, number[]>()

  function recentWrongCodes(address: string): number[] {
    const since = performance.now() - WRONG_CODE_WINDOW_MS
    const recent = (wrongCodes.get(address) ?? []).filter((at) => at > since)
    if (recent.length) wrongCodes.set(address, recent)
    else wrongCodes.delete(address)
    return recent
  }

  const send = (address: string, event: ServerEvent) => connections.get(address)?.send(event)
  const fail = (address: string, code: ErrorCode) => send(address, { type: 'error', code, message: MESSAGES[code] })
  /** The members who have not left. */
  const present = (room: Room) => room.members.filter((member) => roomOf.get(member.address) === room)

  function sendRoom(room: Room, only?: string): void {
    const drivers = room.members.map(({ slot, name, skin }, i) => ({ slot, name, skin, host: i === 0 }))
    const startsInMs = room.startsAt === null ? null : Math.max(0, Math.round(room.startsAt - performance.now()))
    for (const member of room.members) {
      if (only !== undefined && member.address !== only) continue
      send(member.address, {
        type: 'room',
        code: room.code,
        drivers,
        you: member.slot,
        starting: room.starting,
        startsInMs,
      })
    }
  }

  function sendRace(room: Room, member: Member): void {
    const race = room.race!
    const inputs = [...race.inputs].flatMap(([slot, ticks]) =>
      [...ticks]
        .filter(([, input]) => !input.leave)
        .map(([tick, input]): [number, number, CarInput['direction'], boolean] => [
          slot,
          tick,
          input.direction,
          input.use === true,
        ]),
    )
    const left = [...race.inputs].flatMap(([slot, ticks]) =>
      [...ticks].filter(([, input]) => input.leave).map(([tick]): [number, number] => [slot, tick]),
    )
    send(member.address, {
      type: 'race',
      matchId: race.matchId,
      seed: race.seed,
      tick: elapsedTicks(race),
      you: member.slot,
      cars: race.state.cars.map((car, slot) => {
        const driver = room.members.find((candidate) => candidate.slot === slot)
        return { slot, name: driver?.name ?? null, skin: driver?.skin ?? null, bot: car.bot }
      }),
      inputs,
      left,
    })
  }

  function dispose(room: Room): void {
    clearTimeout(room.timer)
    clearInterval(room.race?.timer)
    for (const member of present(room)) roomOf.delete(member.address)
    if (room.code !== null) codes.delete(room.code)
    if (quickRoom === room) quickRoom = null
    room.race = null
  }

  /** Leaving a room that has not started costs nothing. A count that now lacks a driver stops. */
  function removeMember(room: Room, address: string): void {
    roomOf.delete(address)
    room.members = room.members.filter((member) => member.address !== address)
    if (room.members.length === 0) dispose(room)
    else if (room.members.length < minDrivers && room.startsAt !== null) waitAgain(room)
    else sendRoom(room)
  }

  /** A quick room counts down from when it holds enough drivers, and at once when it is full. */
  function arrange(room: Room): void {
    if (room.members.length === CARS) return countdown(room)
    if (room.members.length >= minDrivers && room.startsAt === null) {
      room.startsAt = performance.now() + QUICK_WAIT_MS + COUNTDOWN_MS
      room.timer = setTimeout(() => countdown(room), QUICK_WAIT_MS)
    }
    sendRoom(room)
  }

  /** Stops the count of a room that is short of drivers: they keep waiting, and have paid nothing. */
  function waitAgain(room: Room): void {
    clearTimeout(room.timer)
    room.starting = false
    room.startsAt = null
    room.probes.clear()
    if (room.code !== null) return sendRoom(room)
    // Another quick room may have opened meanwhile: the two become one.
    const other = quickRoom
    if (other && other !== room) {
      for (const { address } of room.members) addMember(other, address)
      return arrange(other)
    }
    quickRoom = room
    arrange(room)
  }

  function addMember(room: Room, address: string): void {
    let slot = 0
    while (room.members.some((member) => member.slot === slot)) slot++
    room.members.push({ address, slot, name: nameIn(room, address), skin: shop.equippedSkinOf(address) })
    roomOf.set(address, room)
  }

  const newRoom = (code: string | null): Room => ({
    code,
    members: [],
    starting: false,
    probes: new Map(),
    startsAt: null,
    timer: undefined,
    race: null,
  })

  function newCode(): string {
    for (;;) {
      const code = Array.from({ length: CODE_LENGTH }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('')
      if (!codes.has(code)) return code
    }
  }

  function countdown(room: Room): void {
    clearTimeout(room.timer)
    if (quickRoom === room) quickRoom = null
    room.starting = true
    room.startsAt = performance.now() + COUNTDOWN_MS
    room.timer = setTimeout(() => go(room), COUNTDOWN_MS)
    // A connection can be dead for a long time before anything notices. Ask now, and charge
    // only those who have answered when the countdown is over.
    for (const { address } of room.members) {
      const connection = connections.get(address)
      if (connection) room.probes.set(address, { connection, answered: connection.probe() })
    }
    sendRoom(room)
  }

  /** A newer connection than the one that was asked has just signed in, so it is alive. */
  function answers(room: Room, address: string): boolean {
    const connection = connections.get(address)
    const probe = room.probes.get(address)
    return connection !== undefined && (probe?.connection !== connection || probe.answered())
  }

  /** Takes members out of a room that is about to start, saying why. */
  function drop(room: Room, members: Member[], reason: ErrorCode): void {
    for (const member of members) {
      roomOf.delete(member.address)
      fail(member.address, reason)
      send(member.address, { type: 'left' })
    }
    room.members = room.members.filter((member) => !members.includes(member))
  }

  /** The race starts: this is when the turns are taken. */
  function go(room: Room): void {
    drop(
      room,
      room.members.filter((member) => !answers(room, member.address)),
      'NO_ANSWER',
    )
    if (room.members.length === 0) return dispose(room)
    // Too few who can pay: nobody is charged, and only those without a turn have to go.
    if (minDrivers > 1) {
      const broke = room.members.filter((member) => grants.turnsOf(member.address) < 1)
      if (room.members.length - broke.length < minDrivers) {
        drop(room, broke, 'NO_TURNS')
        return room.members.length === 0 ? dispose(room) : waitAgain(room)
      }
    }
    const seed = randomInt(2 ** 32)
    let started: ReturnType<MatchStore['start']>
    try {
      started = store.start(seed, room.members)
    } catch (error) {
      console.error('A race could not be started.', error)
      for (const member of room.members) send(member.address, { type: 'left' })
      return dispose(room)
    }
    // Someone may have used up their last turn since joining.
    const charged = new Set(started?.charged.map((entrant) => entrant.address))
    drop(
      room,
      room.members.filter((member) => !charged.has(member.address)),
      'NO_TURNS',
    )
    if (!started) return dispose(room)

    const slots = room.members.map((member) => member.slot)
    room.race = {
      matchId: started.matchId,
      seed,
      startedAt: performance.now(),
      state: createVersus(seed, slots),
      inputs: new Map(slots.map((slot) => [slot, new Map<number, CarInput>()])),
      lastTick: new Map(),
      timer: setInterval(() => guard(room, () => advance(room)), LOOP_MS),
    }
    for (const member of room.members) sendRace(room, member)
  }

  /** A fault of the server during a race gives the turns back. */
  function guard(room: Room, work: () => void): void {
    try {
      work()
    } catch (error) {
      console.error('A race failed.', error)
      const matchId = room.race?.matchId
      if (matchId === undefined) return
      const members = present(room)
      dispose(room)
      const drivers = members.map((member) => member.address)
      const refunded = tryRefund(matchId)
      if (!refunded) {
        // Should the process stop first, the next start of the server gives the turns back.
        unrefunded.set(matchId, drivers)
        // The database is blocked. Waiting for it again for every other race would add up.
        store.waitForLocks(false)
        refundTimer ??= setInterval(retryRefunds, REFUND_RETRY_MS)
      }
      for (const address of drivers) send(address, { type: 'aborted', matchId, refunded })
    }
  }

  /** Aborting is safe to repeat: only the call that closes the race gives turns back. */
  function tryRefund(matchId: string): boolean {
    try {
      store.abort(matchId)
      return true
    } catch (error) {
      console.error('The turns of a failed race could not be given back yet.', error)
      return false
    }
  }

  function retryRefunds(): void {
    for (const [matchId, drivers] of unrefunded) {
      // One failed attempt is enough: the database is the same for all of them.
      if (!tryRefund(matchId)) return
      unrefunded.delete(matchId)
      for (const address of drivers) send(address, { type: 'aborted', matchId, refunded: true })
    }
    clearInterval(refundTimer)
    refundTimer = undefined
    store.waitForLocks(true)
  }

  const step = (race: Race) => stepVersus(race.state, (slot, tick) => race.inputs.get(slot)?.get(tick))

  function advance(room: Room): void {
    const race = room.race
    if (!race) return
    const target = elapsedTicks(race) - LATE_TICKS
    while (race.state.tick < target && !driversDone(race.state)) step(race)
    if (driversDone(race.state)) finish(room, race)
  }

  function finish(room: Room, race: Race): void {
    // Only the bots can still be on the road, and nothing anyone sends changes them now.
    while (!allDone(race.state)) step(race)
    const results = store.finish(race.matchId, standingsOf(race.state))
    const members = present(room)
    dispose(room)
    for (const member of members) {
      const result = results?.get(member.address)
      if (result) send(member.address, { type: 'result', ...result })
    }
  }

  function input(address: string, command: Extract<Command, { type: 'input' }>): void {
    const ignore = () => send(address, { type: 'ack', seq: command.seq, tick: null })
    const room = roomOf.get(address)
    if (!room?.race) return ignore()
    guard(room, () => {
      advance(room)
      const race = room.race
      if (!race) return ignore()
      const slot = room.members.find((member) => member.address === address)!.slot
      if (race.state.cars[slot]!.finishTick !== null) return ignore()

      // Too late moves to the first open tick, too early to the latest one allowed.
      const last = race.lastTick.get(slot) ?? 0
      const earliest = Math.max(race.state.tick, last) + 1
      const tick = Math.min(Math.max(command.tick, earliest), elapsedTicks(race) + AHEAD_TICKS)
      if (tick < earliest) return ignore()
      race.inputs.get(slot)!.set(tick, { direction: command.direction, use: command.use })
      race.lastTick.set(slot, tick)

      send(address, { type: 'ack', seq: command.seq, tick })
      for (const member of present(room)) {
        if (member.address === address) continue
        send(member.address, { type: 'input', slot, tick, direction: command.direction, use: command.use })
      }
    })
  }

  /** Outside a race there is no time to tell, and nothing is answered. */
  function time(address: string, id: number): void {
    const race = roomOf.get(address)?.race
    if (race) send(address, { type: 'time', id, tick: elapsed(race) })
  }

  /** `matchId` is what tells giving up a race from leaving a room. */
  function leave(address: string, matchId: string | undefined): void {
    const room = roomOf.get(address)
    const member = room?.members.find((candidate) => candidate.address === address)
    // Meant for something else than where the player is now: show them where that is.
    if (room && matchId !== room.race?.matchId) {
      if (!room.race) return sendRoom(room, address)
      // Once is enough, and repeating a whole race on request would cost far more than the request.
      const connection = connections.get(address)!
      if (!reminded.has(connection)) {
        reminded.add(connection)
        sendRace(room, member!)
      }
      return
    }
    if (room && !room.race) removeMember(room, address)
    else if (room) {
      guard(room, () => {
        advance(room)
        const race = room.race
        if (!race) return
        const slot = room.members.find((member) => member.address === address)!.slot
        // A car that has finished stays in the results.
        const forfeit = race.state.cars[slot]!.finishTick === null
        if (forfeit) store.leave(race.matchId, address)
        roomOf.delete(address)
        if (!forfeit) return
        const tick = race.state.tick + 1
        race.inputs.get(slot)!.set(tick, { direction: 0, leave: true })
        for (const member of present(room)) send(member.address, { type: 'gone', slot, tick })
      })
    }
    send(address, { type: 'left' })
  }

  /** Create, join and quick: each needs a turn and no other room. */
  function mayEnter(address: string): boolean {
    if (roomOf.has(address)) fail(address, 'ALREADY_IN_ROOM')
    else if (grants.turnsOf(address) < 1) fail(address, 'NO_TURNS')
    else return true
    return false
  }

  /** The player's name, with a number when another driver of the room already goes by it. */
  function nameIn(room: Room, address: string): string {
    const own = store.nameOf(address)
    const used = (name: string) => room.members.some((member) => member.address !== address && member.name === name)
    let name = own
    for (let number = 2; used(name); number++) name = `${own} ${number}`
    return name
  }

  /** A race that is running keeps the name it started with. */
  function rename(address: string, name: string): void {
    const current = store.nameOf(address)
    if (cleanName(name) === current) return send(address, { type: 'named', name: current })
    if (renamed.has(address)) return fail(address, 'NAME_TOO_SOON')
    const saved = store.setName(address, name)
    if (saved !== 'ok') return fail(address, saved)
    renamed.add(address)
    setTimeout(() => renamed.delete(address), RENAME_PAUSE_MS).unref()
    send(address, { type: 'named', name: store.nameOf(address) })
    const room = roomOf.get(address)
    if (!room || room.race) return
    room.members.find((member) => member.address === address)!.name = nameIn(room, address)
    sendRoom(room)
  }

  return {
    /** A new connection of a player replaces the older one, and picks up where it was. */
    connect(address: string, connection: Connection, matchId?: string): void {
      const previous = connections.get(address)
      connections.set(address, connection)
      previous?.close(CLOSE_REPLACED, 'replaced')
      connection.send({ type: 'welcome', rating: store.rating(address), name: store.nameOf(address) })

      const before = roomOf.get(address)
      if (before?.race) guard(before, () => advance(before))
      const room = roomOf.get(address)
      if (room) {
        if (!room.race) return sendRoom(room, address)
        return sendRace(room, room.members.find((member) => member.address === address)!)
      }
      if (matchId !== undefined && unrefunded.get(matchId)?.includes(address)) {
        return connection.send({ type: 'aborted', matchId, refunded: false })
      }
      const outcome = matchId === undefined ? null : store.outcome(matchId, address)
      if (outcome?.type === 'result') connection.send({ type: 'result', ...outcome.result })
      else if (outcome) connection.send({ type: 'aborted', matchId: matchId!, refunded: true })
      else connection.send({ type: 'left' })
    },

    /** A dropped connection leaves a room, but not a race: the car drives on. */
    disconnect(address: string, connection: Connection): void {
      if (connections.get(address) !== connection) return
      connections.delete(address)
      const room = roomOf.get(address)
      if (room && !room.race) removeMember(room, address)
    },

    handle(address: string, command: Exclude<Command, { type: 'hello' }>): void {
      switch (command.type) {
        case 'create': {
          if (!mayEnter(address)) return
          const room = newRoom(newCode())
          codes.set(room.code!, room)
          addMember(room, address)
          return sendRoom(room)
        }
        case 'join': {
          if (!mayEnter(address)) return
          const misses = recentWrongCodes(address)
          if (misses.length >= MAX_WRONG_CODES) return fail(address, 'TOO_MANY_CODES')
          const room = codes.get(command.code.toUpperCase())
          if (!room) {
            wrongCodes.set(address, [...misses, performance.now()])
            return fail(address, 'ROOM_NOT_FOUND')
          }
          if (room.starting || room.race) return fail(address, 'ROOM_STARTED')
          if (room.members.length >= CARS) return fail(address, 'ROOM_FULL')
          addMember(room, address)
          return sendRoom(room)
        }
        case 'quick': {
          if (!mayEnter(address)) return
          const room = (quickRoom ??= newRoom(null))
          addMember(room, address)
          return arrange(room)
        }
        case 'start': {
          const room = roomOf.get(address)
          if (!room || room.starting || room.race) return
          if (room.code === null || room.members[0]!.address !== address) return fail(address, 'NOT_HOST')
          if (room.members.length < minDrivers) return fail(address, 'NEED_DRIVERS')
          return countdown(room)
        }
        case 'name':
          return rename(address, command.name)
        case 'input':
          return input(address, command)
        case 'time':
          return time(address, command.id)
        case 'leave':
          return leave(address, command.matchId)
      }
    },

    /** The prize of a race has reached this player's balance. */
    paid(address: string, matchId: string): void {
      send(address, { type: 'paid', matchId })
    },

    /** Where a player is, which decides how long a quiet connection of theirs is kept. */
    placeOf(address: string): 'race' | 'room' | null {
      const room = roomOf.get(address)
      if (!room) return null
      return room.race ? 'race' : 'room'
    },

    /** Stops the clocks. Running races are settled by the next start of the server. */
    close(): void {
      clearInterval(refundTimer)
      for (const room of new Set(roomOf.values())) {
        clearTimeout(room.timer)
        clearInterval(room.race?.timer)
      }
    },
  }
}

export type Lobby = ReturnType<typeof createLobby>
