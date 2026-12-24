// Versus play: rooms of 2 to 4 over a WebSocket of the game server. The sockets are in
// socket-node.ts and socket-cloudflare.ts; everything else is the same on both.
import type { Sessions } from '../auth/session.ts'
import type { Db } from '../db.ts'
import type { Catalog } from '../economy/catalog.ts'
import type { Grants } from '../economy/grants.ts'
import type { Shop } from '../economy/shop.ts'
import { createLobby } from './lobby.ts'
import { createSocketRules, type IdleLimits } from './socket.ts'
import { createMatchStore } from './store.ts'

export interface MatchServices {
  db: Db
  grants: Grants
  shop: Shop
  sessions: Sessions
  catalog: Catalog
}

/**
 * Also gives back the turns of races that never ended. Call it only where no other server can be
 * running them: on Node.js once the port is held, on Cloudflare when the one object of the game is
 * made.
 */
export function createMatches({ db, grants, shop, sessions, catalog }: MatchServices, idle?: IdleLimits) {
  const store = createMatchStore(db, grants, {
    maxCoinsPerRun: catalog.maxCoinsPerRun,
    winnerCoins: catalog.pvpWinnerCoins,
  })
  const recovered = store.recover()
  if (recovered > 0) console.log(`Gave back the turns of ${recovered} unfinished race(s).`)

  const lobby = createLobby({ store, grants, shop })
  const rules = createSocketRules(lobby, sessions, idle)
  return {
    rules,
    close(): void {
      lobby.close()
      rules.close()
    },
  }
}
