# The local head

The game uses a one-node Hydra Head in Docker on the user's computer. It has no chain behind it (mode `offline`) and holds 20,000 test ADA at the node's address. The node is always an official image, `ghcr.io/cardano-scaling/hydra-node`. A second mode, `demeter`, which would run the head on preprod, is **not available yet**: `--chain demeter` answers "Demeter mode is not supported yet".

## Two ways to have a head

| | The user's own head (the default) | Automatic head |
| --- | --- | --- |
| For | A person at the keyboard | CI, or a user who asks for it |
| How | Hexcore, a head made in its UI, then `hydraone head connect --clipboard`: [first-head.md](first-head.md) | `hydraone head up` |
| Where it lives | Their Hexcore (`~/.hexcore` unless they chose another folder) | A separate Hexcore that the devkit installs in `~/.hydraone`, which never touches theirs |
| Stop and reset | In Hexcore: **Stop**; to start over, **Stop**, **Reset**, **Start**. `head up`, `down` and `reset` change nothing here | `hydraone head down`, `head reset` |

## Commands

Run them in the game's folder, except `doctor` and `create`. Every command accepts `--json`.

| Command | What it does |
| --- | --- |
| `hydraone doctor` | Checks Node.js, Docker, the ports and the memory; with `BATCHER_URL` set, also that the deposit service serves the game's head; with `HYDRA_NODE_URL` and `HYDRA_NODE_TOKEN` set, warns when that head charges a fee |
| `hydraone create . --name <slug>` | Copies the game template into this folder, which may hold only the agent's files and git's, and installs it |
| `hydraone create <directory>` | The same into a new or empty sub-folder, when this folder holds something else |
| `hydraone dev [--auto-approve]` | Head, game, a local stand-in for HydraOne and one for the deposit service; runs until Ctrl+C |
| `hydraone test` | Plays the purchase flow with new wallets and an empty temporary database, and checks every amount. It can run while `dev` runs |
| `hydraone head connect --clipboard [--hexcore-home <folder>]` | Connects the game to a head in the user's Hexcore, with the WebSocket URL and token that were just copied there. Without `--clipboard` it asks for them in the terminal, hidden |
| `hydraone secret save <NAME> --clipboard` | Saves what was just copied in `.secrets/<NAME>`, without showing it. Without `--clipboard` it asks for it, hidden, or takes one line from a pipe |
| `hydraone secret list`, `secret copy <NAME>` | Shows the names; puts one on the clipboard |
| `hydraone head status` | Shows the head and changes nothing |
| `hydraone head up` | Automatic head only: creates and starts it and waits until it holds funds. After a CLI update it first updates the devkit's own Hexcore, keeping its heads |
| `hydraone head reset` | Automatic head only: returns it to its starting funds. The game's accounts in `data/` stay |
| `hydraone head down` | Automatic head only: stops it, and the devkit's Hexcore when no other head runs |
| `hydraone wallet new` | Creates the test wallets `player`, `player2` and `revenue`; keys stay in `.hydraone/` |
| `hydraone wallet address`, `wallet balance` | Shows their addresses and their balances in the head |

Not available yet: `wallet faucet`, `revenue`, `check`, `publish`, `status`.

`dev` and `test` use the head the project has; they never install Hexcore or create a head. Without one they stop and print the steps. `dev` also creates the test wallets.

Before each command, tell the user what it does and what they will see. `dev` keeps running: start it in the background.

## Playing in the dev host

`hydraone dev` prints a URL for the user to open, by default <http://localhost:4400>. The page holds the game in a frame, with a panel beside it:

- choose `player` or `player2` (two tabs can race each other in versus play);
- "Fund test ADA" sends 10 ADA from the node to the chosen wallet;
- "Deposit service" controls the stand-in behind the game's Deposit and Withdraw ([payments.md](payments.md#deposit-and-withdraw));
- the panel lists the requests between the game and the host, and warns when the game uses a permission that `hydraone.json` does not declare.

The test wallets stand in for HydraOne's own wallet, which is what players use; the dev host connects no browser extension wallet. Each signature asks first, unless `dev` was started with `--auto-approve` (test wallets and test ADA only). Ctrl+C stops the game and the page; the head keeps running. A change under `src/` or `server/` is rebuilt by itself: reload the page.

## Ports and folders

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | 3000 | Port of the game |
| `HOST` | set to `127.0.0.1` by `dev` and `test` | Address the game server listens on; unset, every interface. If a tool of yours exports `HOST` and the server started by hand cannot open its port, unset it |
| `HOST_ORIGINS` | none | Other pages on this machine that may frame the game under `dev`, besides the dev host: `http://localhost:<port>` or `http://127.0.0.1:<port>`, comma separated |
| `HYDRAONE_DEV_HOST_PORT` | 4400 | Port of the dev host |
| `HYDRAONE_HEXCORE_PORT` | 4310 | Automatic head: port of the devkit's Hexcore |
| `HYDRAONE_PORT_BASE` | 24000 | Automatic head: first port of the hydra-node containers |
| `HYDRAONE_HOME` | `~/.hydraone` | Automatic head: where the devkit keeps its Hexcore |
| `DOCKER_SOCKET` | `/var/run/docker.sock` | Docker socket, if it is elsewhere (colima, rootless Docker) |

`.hydraone/` in the game's folder holds the keys and the node token. `.secrets/` holds what the user created: passwords and tokens. Git ignores both. Do not open them.

## Agents that run commands in a sandbox

Codex does so by default: network access is off and writes are limited to the workspace, and it asks for approval to go beyond that ([Codex documentation](https://learn.chatgpt.com/docs/agent-approvals-security)). `hydraone` needs the Docker socket, ports on this machine, and folders outside the workspace: `~/.hexcore` for a connected head, `~/.hydraone` for an automatic one; `create` and the first `head up` also download packages. So the user may have to approve these commands. Do not ask them to switch the sandbox off altogether.

## Problems

With the user's own head:

| What happens | What to do |
| --- | --- |
| A command cannot reach the head | Start Hexcore (`hexcore start --detach --host 127.0.0.1`), then **Start** on the head: [later sessions](first-head.md#later-sessions) |
| The token is refused | On the head's page they press **Connect your app**, then **Create token** and the copy button, and you run `hydraone head connect --clipboard` again |
| `head connect` refuses the head | It takes an open, **offline** head on this computer only. They check the head in Hexcore |
| They want the automatic head in a project that is connected | `head up` says so: they delete `.hydraone/head.json` themselves first |

With any head, and the automatic one:

| Message | What to do |
| --- | --- |
| `Docker is not installed.` / `Docker is not running or cannot be reached.` / `Docker is not available.` | Install or start Docker, then run the command again |
| `The Docker socket ... does not exist.` | Set `DOCKER_SOCKET` to the path that `docker context inspect --format '{{.Endpoints.docker.Host}}'` shows, without `unix://` |
| `Port ... is already in use.` | Stop the program using it, or set the variable above. `doctor` reports the game and dev host ports as busy while your own `dev` runs: that is expected |
| `Head N did not start: ...` | Fix what it names, then `hydraone head up` |
| `Head N is running but its snapshot is still empty.` | `hydraone head reset`; the container logs are in `docker logs` |
| `Container hexcore-hN-n0 belongs to another installation ...` | `hydraone head reset`. Leave that container alone |
| `This project has no Hydra Head yet, so nothing was started.` / `This project has no head.` | Connect their head ([first-head.md](first-head.md)), or `hydraone head up` if they asked for the automatic way |
| `There is no hydraone.json here.` | Go into the game's folder |
| `... is not empty. In the way: ...` (from `create`) | The folder holds more than the files of git and of agents: `hydraone create <slug>` puts the game in a sub-folder |
| `The game exited with code 1.` | Read the lines above it, and run `npm run typecheck` |

## Install

Ask the user before installing anything.

- **Node.js** 22.14 or newer, or 24: <https://nodejs.org/en/download>. The `npx skills` installer needs 22.20 or newer. On Linux, nvm or fnm avoids `sudo` for global npm installs.
- **Hexcore**: [first-head.md](first-head.md).
- **Docker**: [macOS](https://docs.docker.com/desktop/setup/install/mac-install/), [Windows](https://docs.docker.com/desktop/setup/install/windows-install/), [Linux](https://docs.docker.com/engine/install/). On Linux also run `sudo usermod -aG docker $USER`, then sign out and in.

The devkit has been tried on macOS. Linux runs in CI only, and Windows has not been tried.

**The CLI.** `npm install --global @hydraone-sdk/cli@<version>`, with the version named in SKILL.md. To try a change that is not released, build it from a clone outside the game's folder (needs pnpm):

```sh
git clone https://github.com/Vtechcom/hydraone-game-devkit
cd hydraone-game-devkit
pnpm install --frozen-lockfile
cd packages/cli
npm pack                                            # writes hydraone-sdk-cli-<version>.tgz
npm install --global ./hydraone-sdk-cli-<version>.tgz
```

To remove it: `npm uninstall --global @hydraone-sdk/cli`.
