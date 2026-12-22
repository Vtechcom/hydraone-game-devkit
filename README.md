# HydraOne Game Devkit

[Tiếng Việt](README.vi.md)

Ask a coding agent for a game and play it on your own computer, where players pay for turns in test ADA through a Cardano Hydra Head. The devkit is an agent skill, the `hydraone` CLI and a game template.

## First: you need a coding agent on your own computer

The devkit runs a Hydra Head in Docker on your machine, so the agent has to run terminal commands and write files **on your computer**: Claude Code, Codex, OpenCode or Antigravity, for example. So far the devkit has been tried with Claude Code only; Codex, OpenCode and Antigravity should work, but have not been tried.

A chat website such as ChatGPT or claude.ai cannot do that, and neither can a cloud session. Do not ask one to write the game in the conversation, and do not just paste this link into a chat. Install one of the agents above, open it in an empty folder made for your project, and follow the steps below.

**Status: early development, not published yet.** The CLI is not on npm: you, or your agent, build it from this repository. Only Cardano preprod and test ADA are supported. A game made today runs on your computer; it cannot be released for players yet.

## Make a game with your agent

1. Create a folder for the project. If the game should live in an existing git repository, add a worktree of it instead.
2. Install [Node.js](https://nodejs.org/en/download) 22.20 or newer (or 24) and [Docker](https://docs.docker.com/get-started/get-docker/). The agent checks both and asks before it installs anything.
3. In that folder, add the skill:

   ```sh
   npx skills add Vtechcom/hydraone-game-devkit --skill hydraone-game
   ```

4. Start your agent in the folder and say what you want, for example: "Make a snake game where 5 lives cost 2 ADA." This **main session** checks your machine, creates the game in that folder from the template, tests it, writes `GAME_BRIEF.md` and gives you a prompt. It does not write the gameplay. A folder that already holds something else, such as a repository, gets the game in a sub-folder.
5. Open a **new session** in the same folder and paste that prompt. This **build session** makes the game in small steps, runs `hydraone test`, and gives you a page to play it on with test ADA. For the next big change, open another new session the same way.

Splitting the work keeps each conversation short. Go back to the main session for questions and status; small changes, such as a price or a colour, it makes itself. The skill is in [`skills/hydraone-game/`](skills/hydraone-game/SKILL.md).

## Try it without an agent

You need Node.js 22.14 or newer (or 24), Docker, and pnpm to build the CLI. In a clone of this repository:

```sh
pnpm install --frozen-lockfile
cd packages/cli
npm pack                      # writes hydraone-sdk-cli-0.0.0.tgz
npm install --global ./hydraone-sdk-cli-0.0.0.tgz
```

Then, in a directory outside the repository:

```sh
hydraone doctor
hydraone create neon-racer    # copies the game template and installs its dependencies with npm
cd neon-racer
hydraone dev                  # prints the URL to open
```

On the opened page, press "Fund test ADA", buy a pack in the game and play. `hydraone test` plays that flow by itself and checks every amount. Remove the CLI again with `npm uninstall --global @hydraone-sdk/cli`.

The template is a top-down racer, Neon Racer Arena, that sells turns and coins for test ADA and has versus races for 2 to 4 players. The gameplay is in `src/game/`; prices and the shop are in `hydraone.json`; the payment code in `server/payments/` is not meant to be edited.

## What works now

| Command | What it does |
| --- | --- |
| `hydraone create <directory> [--name <slug>]` | Copies the game template into a new directory, or into one that holds only files of git and of coding agents, which stay as they are, then installs it. A `.gitignore` of yours keeps its lines and gets the missing ones above them. `--name` names the game when the folder is called something else, as in `hydraone create . --name my-game` |
| `hydraone doctor` | Checks Node.js, Docker, ports and memory, and says how to fix each problem |
| `hydraone head up\|status\|reset\|down` | Runs an offline Hydra Head for the project in the current directory |
| `hydraone wallet new\|address\|balance` | Creates the test wallets (two players and the revenue wallet) and reads their balances |
| `hydraone dev [--auto-approve]` | Starts the head, the game and a local page that stands in for HydraOne, and prints its URL |
| `hydraone test` | Plays the purchase flow on the project's head with throwaway wallets and an empty temporary database |

Every command accepts `--json`.

Not built yet: `demeter` mode (deposits and withdrawals on preprod), `wallet faucet`, `secret set`, `revenue`, `check`, `publish`, `status`, portal API keys and a shared head.

The devkit keeps its own Hexcore in `~/.hydraone`, and the keys and tokens of a project in its `.hydraone/` directory, which is ignored by git.

### Running a game with `hydraone dev`

The directory needs a `hydraone.json` and a `package.json` with a `dev` script. `dev` runs `npm run dev` with these variables: `HYDRA_NODE_URL`, `HYDRA_NODE_TOKEN`, `STUDIO_ADDRESS`, `HOST_ORIGINS`, `SESSION_SECRET`, `PORT` and `HOST`. The script has to serve the whole game on `PORT` and answer `GET /healthz` with 200. During `hydraone dev` and `hydraone test` the game listens on `127.0.0.1` only. Without `HOST` the server listens on every interface, as a container needs.

`hydraone test` does the same with the `start` script, which only has to run the server.

To embed the game in another local page besides the dev host, name its origin in `HOST_ORIGINS` when you run `hydraone dev`, for example `HOST_ORIGINS=http://localhost:5173 hydraone dev`. Only `http://localhost:<port>` and `http://127.0.0.1:<port>` are accepted; separate several with commas.

Open the printed URL to play with a test wallet, send test ADA to it and see the requests between the game and the host. `Ctrl+C` stops the game and the page; the head keeps running until `hydraone head down`.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | 3000 | Port of the game |
| `HYDRAONE_DEV_HOST_PORT` | 4400 | Port of the page that stands in for HydraOne |
| `HYDRAONE_HEXCORE_PORT` | 4310 | Port of the devkit's Hexcore |
| `HYDRAONE_PORT_BASE` | 24000 | First port of the hydra-node containers |
| `HYDRAONE_HOME` | `~/.hydraone` | Where the devkit keeps its Hexcore |
| `DOCKER_SOCKET` | `/var/run/docker.sock` | Docker socket, if yours is elsewhere (colima, rootless Docker) |

Tried on macOS. Linux runs in CI only. Windows has not been tried.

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

The integration tests start their own offline head in a temporary directory; some of them install packages from the npm registry. Before the first run, install the browser they use: `pnpm --filter @hydraone-sdk/cli exec playwright install chromium`. To run one suite, name its directory, for example `pnpm test:integration tests/payment`. To run the payment tests against a head of your own, set `HYDRA_NODE_URL`, `HYDRA_NODE_TOKEN` and `NODE_CARDANO_SK` (path to the node's signing key).

## Security

How to report a vulnerability, and what the devkit does and does not protect: [SECURITY.md](SECURITY.md).

## License

[Apache-2.0](LICENSE)
