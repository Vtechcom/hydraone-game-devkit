# Changelog

## Unreleased

**A game server in production, such as one built from the template's Dockerfile, now needs `PUBLIC_ORIGIN`:** the game's own `https://` address, which the sign-in message shows to the player. `hydraone dev` and `hydraone test` need nothing new.

- The game template also runs on Cloudflare Workers, from the same source: one Durable Object with SQLite, and the UI on Workers Static Assets (`wrangler.jsonc`). There is no versus play there yet, and no deploy command
- `CLIENT_IP_HEADER` names the header a proxy writes the player's address in, for the sign-in limit
- On Cloudflare, the game connects to the head only while somebody plays, and an alarm settles an order that is still undecided, so that the Durable Object can sleep while nobody plays. Node.js keeps its connection

A game keeps the copy of the template it was created from. If you copy the new `server/` into a game whose server you changed, your code may use names that changed:

- `openDb` moved from `server/db.ts` to `server/db-node.ts`
- `Db` is now the server's own type, with `prepare`, `transaction`, `flush` and `withBusyTimeout`: it has no `pragma`, `exec` or `close`
- `loadCatalog(path)` became `parseCatalog(manifest)`, which takes the content of `hydraone.json`
- The services are built by `createGame` in `server/game.ts`, no longer in `server/index.ts`
- `createApp` no longer takes `webRoot`, as `index.ts` serves the built UI; it takes `versus` and `remoteAddress`
- `loadConfig` no longer returns `dataDir`, `port` and `host`: `index.ts` reads `DATA_DIR`, `PORT` and `HOST`

## 0.1.1

Follows Hexcore 2.1.0.

- `hydraone head up` installs Hexcore 2.1.0. A project whose head was made with 0.1.0 keeps it: the first `head up`, `dev` or `test` updates the devkit's own Hexcore, with its heads, keys and tokens
- The hints of `hydraone head connect` name "Connect your app"
- `hydraone doctor` says how to upgrade your own Hexcore 2.0.0, which still works

## 0.1.0

First release. Cardano preprod and test ADA only.

- `hydraone create` copies the game template: Neon Racer Arena, a night racer that sells turns and coins, with a coin shop, bots, and versus races for 2 to 4 players
- `hydraone head connect` uses a Hydra Head you opened in your own Hexcore; `hydraone head up` runs one by itself, for CI
- `hydraone dev` starts the game and a local page that stands in for HydraOne, with test wallets and test ADA
- `hydraone test` plays the purchase flow on the head and checks every amount
- `hydraone doctor` and `hydraone wallet`

Not in this release: deposits and withdrawals on preprod, collecting revenue, deployment checks and publishing to HydraOne.
