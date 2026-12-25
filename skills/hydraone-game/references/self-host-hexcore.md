# Running a head on your own server

Only for a studio that wants a head of its own. Local play needs none of this, and a deployed game can use HydraOne's shared head with no server at all ([shared-head.md](shared-head.md)). A head of your own takes deposits once you also run a deposit service for it, [hydraone-deposit-batcher](https://github.com/Vtechcom/hydraone-deposit-batcher).

This is server administration, not game making. Say so to the user, and let them decide.

## Trust

A head with one node has one signer. Whoever holds that node's Hydra key can sign a snapshot of their own and close the head with it, so **players have to trust the operator**. That is acceptable for test ADA on preprod and for nothing else.

## What it takes

- A server that stays on, with Docker and Node.js 22.14 or newer. Plan for about 500 MB of memory per hydra-node.
- A view of preprod for the node, one of:
  - a synced `cardano-node` on the server (its socket);
  - a Blockfrost-compatible provider such as Demeter. No released hydra-node can use one yet: it takes a build with `--blockfrost-url`, which the official `unstable` tag has. blockfrost.io itself stops serving preprod on 2026-12-30.
- The official hydra-node images only, `ghcr.io/cardano-scaling/hydra-node`.
- A domain and a reverse proxy with HTTPS that passes WebSocket upgrades.
- Test ADA for the node's address, for L1 fees: <https://docs.cardano.org/cardano-testnets/tools/faucet>.
- **A head that asks for no fee:** `txFeeFixed`, `txFeePerByte`, `executionUnitPrices` and `minFeeRefScriptCostPerByte` all 0, or after a fee is paid in it the head can no longer be paid out. Hexcore 2.2.1 or newer does this by default; 2.2.0 and earlier kept L1's script prices, and such a head takes the new values when you Stop and Start it. `hydraone doctor` warns about fees when `HYDRA_NODE_URL` and `HYDRA_NODE_TOKEN` are set.
- Backups of `~/.hexcore`: the keys exist only there.

## Steps with Hexcore

Hexcore is the manager of Hydra Heads that the user also runs locally. On the server, install your own copy. Its documentation is the README of the package: <https://www.npmjs.com/package/@vtechcom/hexcore>.

```sh
npm install --global @vtechcom/hexcore@2.2.2
hexcore init                 # network preprod, chain backend and its credential, admin login
hexcore doctor               # Docker, chain access, permissions
hexcore start --detach --host 127.0.0.1     # does not survive a reboot
hexcore status
```

The user types the passwords and keys into `hexcore init` themselves. Without `--host`, Hexcore listens on every interface (port 4000); bind it to `127.0.0.1` and let the reverse proxy be the way in. To run it as a service that survives a reboot, see "Running on a server" in the README; set `HOST=127.0.0.1` in the environment you install the service from, so that the service keeps that binding. For the reverse proxy, "Behind HTTPS" (a token in a query string ends up in access logs).

Then, in the web UI or through its HTTP API (`POST /api/auth/login`, `POST /api/heads`, `POST /api/heads/:id/start`, `POST /api/heads/:id/tokens`):

1. Create a head with one node: **New Head**, then under **Purpose** choose **Connect to the Cardano network**.
2. Send test ADA to the node's address, start the head, press **Open Console with Init** on its page, press **Send**, and wait until the head is Open.
3. Create an access token for the head: **Connect your app**, set **What the token can do** to **Dapp**, then **Create token**. It is shown once.

Give the game server:

```sh
HYDRA_NODE_URL=wss://<your hexcore>/api/heads/<id>/nodes/0/socket
HYDRA_NODE_TOKEN=hxn_...
```

A **Dapp** token reads the head and sends transactions in it, which is all the game needs; a **Full access** token can also close it. Either way it belongs in the server's secret settings, never in the game's files, the browser or the chat.

Check: `GET /healthz` on the game shows the node connected, the head `Open` and `offline: false`.

## Keeping it running

Watch the node's test ADA and the disk; `hexcore status` and `hexcore logs -f` show what happens; `hexcore update --check` tells whether a newer version exists. `hexcore stop` stops Hexcore and leaves the head's containers running.
