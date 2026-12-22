// Versus play: rooms of 2 to 4 over a WebSocket of the game server.
import type { Server } from 'node:http'

import type { ServerType } from '@hono/node-server'

import type { Sessions } from '../auth/session.ts'
import type { Db } from '../db.ts'
import type { Catalog } from '../economy/catalog.ts'
import type { Grants } from '../economy/grants.ts'
import type { Shop } from '../economy/shop.ts'
import { createLobby } from './lobby.ts'
import { attachSocket } from './socket.ts'
import { createMatchStore } from './store.ts'

export interface MatchServices {
  db: Db
  grants: Grants
  shop: Shop
  sessions: Sessions
  catalog: Catalog
}

export interface Matches {
  close(): void
}

/** Call once the server is listening, and before it has handled any connection. */
export function attachMatches(server: ServerType, { db, grants, shop, sessions, catalog }: MatchServices): Matches {
  const store = createMatchStore(db, grants, {
    maxCoinsPerRun: catalog.maxCoinsPerRun,
    winnerCoins: catalog.pvpWinnerCoins,
  })
  const recovered = store.recover()
  if (recovered > 0) console.log(`Gave back the turns of ${recovered} unfinished race(s).`)

  const lobby = createLobby({ store, grants, shop })
  const sockets = attachSocket(server as Server, lobby, sessions)
  return {
    close() {
      lobby.close()
      sockets.close()
    },
  }
}
