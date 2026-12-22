# HydraOne Game Devkit

Tools for building games that run on HydraOne: a CLI, a game template and an agent skill.

**Status: early development, not published yet.** There is no npm package, game template or agent skill to install. Only Cardano preprod and test ADA are supported.

## What works now

You need Node.js 22.14 or newer (or 24) and Docker.

| Command | What it does |
| --- | --- |
| `hydraone doctor` | Checks Node.js, Docker, ports and memory, and says how to fix each problem |
| `hydraone head up\|status\|reset\|down` | Runs an offline Hydra Head for the project in the current directory |
| `hydraone wallet new\|address\|balance` | Creates the test wallets (two players and the revenue wallet) and reads their balances |
| `hydraone dev [--auto-approve]` | Starts the head, the game and a local page that stands in for HydraOne, and prints its URL |

Every command accepts `--json`. The other commands listed by `hydraone --help` are not supported yet.

The devkit keeps its own Hexcore in `~/.hydraone`, and the keys and tokens of a project in its `.hydraone/` directory, which is ignored by git.

### Running a game with `hydraone dev`

The directory needs a `hydraone.json` and a `package.json` with a `dev` script. `dev` runs `npm run dev` with these variables: `HYDRA_NODE_URL`, `HYDRA_NODE_TOKEN`, `STUDIO_ADDRESS`, `HOST_ORIGINS`, `SESSION_SECRET` and `PORT`. The script has to serve the whole game on `PORT` and answer `GET /healthz` with 200.

Open the printed URL to play with a test wallet, send test ADA to it and see the requests between the game and the host. `Ctrl+C` stops the game and the page; the head keeps running until `hydraone head down`.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | 3000 | Port of the game |
| `HYDRAONE_DEV_HOST_PORT` | 4400 | Port of the page that stands in for HydraOne |
| `HYDRAONE_HEXCORE_PORT` | 4310 | Port of the devkit's Hexcore |
| `HYDRAONE_PORT_BASE` | 24000 | First port of the hydra-node containers |
| `HYDRAONE_HOME` | `~/.hydraone` | Where the devkit keeps its Hexcore |
| `DOCKER_SOCKET` | `/var/run/docker.sock` | Docker socket, if yours is elsewhere (colima, rootless Docker) |

Tried on macOS. Linux and Windows have not been tried.

## Development

Requires Node.js 22.14 or newer (24 recommended) and pnpm, at the version pinned in `packageManager`.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:integration # needs Docker
node packages/cli/dist/bin.js --help
```

The integration tests start their own offline head in a temporary directory. Before the first run, install the browser they use: `pnpm --filter @hydraone-sdk/cli exec playwright install chromium`. To run the payment tests against a head of your own, set `HYDRA_NODE_URL`, `HYDRA_NODE_TOKEN` and `NODE_CARDANO_SK` (path to the node's signing key).

## License

[Apache-2.0](LICENSE)
