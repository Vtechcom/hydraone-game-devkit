# HydraOne Game Devkit

[Tiếng Việt](README.vi.md)

Shape a game idea with a coding agent, then let it build the game and play it on your own computer, where players pay for turns in test ADA through a Cardano Hydra Head. Then [put it online](#put-your-game-online) as a free demo. The devkit is an agent skill, the `hydraone` CLI and a game template.

## First: you need a coding agent on your own computer

The devkit uses a Hydra Head that runs in Docker on your machine, so the agent has to run terminal commands and write files **on your computer**: Claude Code, Codex, OpenCode or Antigravity, for example. So far the devkit has been tried with Claude Code only; Codex, OpenCode and Antigravity should work, but have not been tried.

A chat website such as ChatGPT or claude.ai cannot do that, and neither can a cloud session. Do not ask one to write the game in the conversation, and do not just paste this link into a chat. Install one of the agents above, open it in an empty folder made for your project, and follow the steps below.

**Status: early development.** Only Cardano preprod and test ADA are supported, and none of it is audited. A game made today runs on your computer, goes online as a demo, and can then [sell for test ADA](#let-players-pay) through HydraOne's shared Hydra head. Going live in the marketplace needs HydraOne's approval.

## Make a game with your agent

1. Create a folder for the project. If the game should live in an existing git repository, add a worktree of it instead.
2. Install [Node.js](https://nodejs.org/en/download) 22.20 or newer (or 24). That is all you need for now: Docker and Hydra come after your game is worked out, and the agent helps with them.
3. In that folder, add the skill:

   ```sh
   npx skills add Vtechcom/hydraone-game-devkit --skill hydraone-game
   ```

   New to Hydra? Add [`learn-hydra`](skills/learn-hydra/SKILL.md) too, a five-minute tour in pictures, in a session of its own: ask "what is a Hydra Head?". The agent offers it as well. This command adds both skills:

   ```sh
   npx skills add Vtechcom/hydraone-game-devkit --skill hydraone-game --skill learn-hydra
   ```

4. **Shape the idea.** Start your agent in the folder and tell it about your game, for example: "I want a snake game I can play with my friends. Help me shape it." No idea yet? Pick up to three mechanics in the [Gameplay Atlas](https://game-devkit.hydraone.app/gameplay-atlas/) and paste them to the agent. It asks one easy question at a time, brings ideas of its own, and shows what Hydra adds: what players pay for, what winners get, what your studio earns.
5. **Approve the spec.** The agent writes it into `docs/game-specs/`: gameplay, economy with Hydra, screens, and a plan of what is built first, with a `README.md` that lists what was decided. Read it and change what you like. Up to here nothing is set up and no code is written.
6. **Get your computer ready.** Only now the agent checks [Docker](https://docs.docker.com/get-started/get-docker/), sets up [your own Hydra Head](#your-own-hydra-head) with you, creates the game in that folder from the template, connects it and tests it. It writes `GAME_BRIEF.md`, which says how far the work is, and gives you a prompt. A folder that already holds something else, such as a repository, gets the game in a sub-folder.
7. **Build and play.** Open a **new session** in the same folder and paste that prompt. This **build session** makes the game from the spec in small steps, runs `hydraone test`, and gives you a page to play it on with test ADA. For the next big change, open another new session the same way.

You do not need to know the terminal: the agent runs the commands in the background and says what each one does. It asks before it installs anything, puts anything online or sends anything to HydraOne. What stays with you: signing in, pressing Allow and signing with your wallet.

**It can use your Chrome, if you let it.** The agent asks once. With a yes it opens Hexcore, creates your Hydra Head and fills in the forms of the HydraOne portal for you. It can then see every window open in that Chrome, so close what is private; you switch it on, and off again, at `chrome://inspect/#remote-debugging` (Chrome 144 or newer). With a no you follow the steps below in your own browser.

**Tokens and passwords stay out of the chat.** They are kept in `.secrets/` in the game's folder, which git ignores. Keep a copy somewhere safe if your game pays prizes: the key of its prize wallet is there.

Splitting the work keeps each conversation short. Go back to the first session, the **main session**, for questions and status; small changes, such as a price or a colour, it makes itself. The skill is in [`skills/hydraone-game/`](skills/hydraone-game/SKILL.md).

## Upgrade

Already have the skill? Paste this to your agent:

```text
In the folder where I added the HydraOne game skill, run: npx skills update hydraone-game --project. Then tell me which version of the skill is installed now (metadata.version in its SKILL.md), and help me bring the hydraone CLI to the same version.
```

Or run it yourself in a terminal, in the folder where you added the skill:

```sh
npx skills update hydraone-game --project
```

Then start a new chat: a session that has already loaded the skill keeps the old text. The new skill comes from the `main` branch of this repository. The command does not upgrade the CLI; your agent offers to do that. To see whether there is an update without installing it, run `npx skills check hydraone-game`. A game you already created keeps its own copy of the template and is not changed. What changed in each version is in the [changelog](packages/cli/CHANGELOG.md).

## Your own Hydra Head

A Hydra Head is a fast, temporary ledger beside Cardano. The one you make here runs on your computer only (**Offline**), starts with 20,000 test ADA and costs nothing. [Hexcore](https://www.npmjs.com/package/@vtechcom/hexcore) is the control panel that runs it in your browser. Your agent does all of this with you; by hand it goes like this:

1. Install it and start it; it runs in the background until `hexcore stop`:

   ```sh
   npm install --global @vtechcom/hexcore@2.2.2
   hexcore start --detach --host 127.0.0.1
   ```

   Already on an older version? 2.0.0 works, and its steps are a little longer. To upgrade, stop Hexcore and run the first command above: your heads, keys and tokens are kept, and running containers are not touched.

2. Open the setup link it prints (`http://localhost:4000/setup?token=…`); on the first run the plain address only says "Setup link required". Keep **Offline**, press **Finish setup** and sign in. A password you left blank is shown once.
3. Press **New Head**, type a name and press **Create head**: **Try it on this machine** is chosen already. Then press **Start**. The first start downloads the official hydra-node image.
4. Look around: open the head. Its page says what to do next, and shows the 20,000 test ADA in the snapshot.
5. On the head's page press **Connect your app**, press **Create token** and copy the **WebSocket URL** with the token. Then run `hydraone head connect --clipboard` in the game's folder. The token and the password never go into a chat.

For CI, or if you would rather not click, `hydraone head up` does it by itself with a separate Hexcore that it installs in `~/.hydraone`.

## Two templates, and what your studio earns

Both are Neon Racer Arena, with the same play and pictures. The one difference: should the winner of a race be paid in ADA? The agent asks, or you name the template yourself.

| Template | The game | Create it with |
| --- | --- | --- |
| `payment` (default) | Sells turns and coins. Winners of a race get coins | `hydraone create my-game` |
| `prizes` | The winner of a versus race is paid in test ADA, inside the Hydra head, and can withdraw it | `hydraone create my-game --template prizes` |

With `payment`, every sale is your studio's. With `prizes`, your studio earns from every run sold:

| Players pay for | Your studio gets | For example |
| --- | --- | --- |
| Coin packs | **100%** | A pack for 1 test ADA: 1 test ADA |
| Single runs | **100%** | 10 runs at 1 test ADA: 10 test ADA |
| Versus runs | **10%**, and you set it | 100 runs at 1 test ADA: 10 test ADA, 90 paid as prizes |

- **It arrives by itself.** Coins are paid straight to your studio's wallet. Runs are paid to a prize wallet, and the server passes your part on to `STUDIO_ADDRESS` whenever 1 test ADA or more has built up, inside the head, with no fee. It first keeps what the prizes of unplayed runs need, and 1 test ADA that stays in the prize wallet.
- **You set the rate** with `economy.prizePerDriverLovelace` in `hydraone.json`: the winner gets that much for each person in the race. With a run at 1 test ADA, `"900000"` leaves you 10% and `"800000"` 20%.
- A versus race needs at least two people. Bots win nothing.
- Laws on prize money differ by region, and checking them is up to you.

## Roadmap

Most games need only the first two stages. You do not have to know whether yours needs a smart contract: tell the agent your idea, and it advises you.

| Stage | What you can make | |
| --- | --- | --- |
| 1. Take payments | Sell turns, coins and items | Template `payment` |
| 2. Pay out | Deposits, withdrawals, prizes for winners | Template `prizes` |
| 3. Tokens and NFTs | Items that players own and trade | Coming soon, [0.9.0](https://github.com/Vtechcom/hydraone-game-devkit/milestone/5) |
| 4. The first smart contract | Two players lock test ADA, the rules pay the winner | Coming soon, [0.7.0](https://github.com/Vtechcom/hydraone-game-devkit/milestone/3) |
| 5. Games whose rules run on-chain | Rules and draws that anybody can check | Coming soon, [0.9.0](https://github.com/Vtechcom/hydraone-game-devkit/milestone/5) |
| 6. Data anybody can check | Certificates, tickets, tracing a product to its origin | Coming soon, [0.8.0](https://github.com/Vtechcom/hydraone-game-devkit/milestone/4) |
| 7. Running for real | Operations, contracts on the shared head, audits | Coming soon, [0.10.0](https://github.com/Vtechcom/hydraone-game-devkit/milestone/6) |

## Before you plan your game

- **Players pay with HydraOne's embedded wallet**, signed in with email. Browser extension wallets such as Eternl refuse to sign a payment from funds inside a head.
- **Players deposit test ADA to pay.** On preprod, HydraOne runs a shared Hydra head and a deposit service for registered studios. A player pays a deposit fee (currently 1.5 ADA), shown apart from the amount before signing; withdrawals have no fee. On your computer, `hydraone dev` stands in for the service, and the local head has no fees.
- **Only official hydra-node images**, from `ghcr.io/cardano-scaling/hydra-node`.

## Try it without an agent

You need Node.js 22.14 or newer (or 24) and Docker. Install the CLI:

```sh
npm install --global @hydraone-sdk/cli
```

Then make [your own Hydra Head](#your-own-hydra-head) (steps 1 to 4) and, in a directory for your games:

```sh
hydraone doctor
hydraone create neon-racer    # copies a game template (--template prizes for the second) and installs with npm
cd neon-racer
hydraone head connect --clipboard   # takes the URL you copied (step 5)
hydraone dev                  # prints the URL to open
```

On the opened page, press "Fund test ADA", buy a pack in the game and play; the balance in the game also opens Deposit and Withdraw, against a stand-in. `hydraone test` plays the purchase flow by itself and checks every amount. Remove the CLI again with `npm uninstall --global @hydraone-sdk/cli`.

The default template is a top-down racer, Neon Racer Arena, that sells turns and coins for test ADA and has versus races for 2 to 4 players. The gameplay is in `src/game/`; prices and the shop are in `hydraone.json`; the payment code in `server/payments/` is not meant to be edited.

## Put your game online

When the game plays well on your computer, you can give it a web address on Cloudflare's free plan. You need one free [Cloudflare account](https://dash.cloudflare.com/sign-up) and no server. Ask your agent to put the game online, or run this in the game's folder, with Node.js 22.19 or newer:

```sh
npm run deploy
```

It signs you in to Cloudflare in the browser, lets you choose the account, shows the address before anything goes online and waits until the game answers. Run it again to update the game; the players' data stays.

- **It is a demo.** No Hydra Head runs and nothing is sold. Someone who opens the address can try one round alone in the browser, and the result is not kept. Accounts, saved coins, the shop, versus and the 10 free runs a day need HydraOne's page around the game, which it has once HydraOne [approves it](#release-it-on-hydraone).
- **Selling** is the next step, below.
- **Cost:** 0 USD a month within the [free plan's amounts](skills/hydraone-game/references/deploy.md#what-the-free-plan-carries), such as 100,000 requests a day. A domain of your own is optional and paid for by the year. The paid Cloudflare plan starts at 5 USD a month.

The steps, your own domain, how to take the game offline, Cloudflare's terms and other services with their prices are in [the deploy guide](skills/hydraone-game/references/deploy.md). A game created with CLI 0.1.1 or older has no `deploy` script; the guide says what to do. If you have a server of your own, the template also has a [Dockerfile](skills/hydraone-game/references/publish.md#a-server-of-your-own).

## Release it on HydraOne

Players find a game on HydraOne after HydraOne has approved a release of it. There is no preview before that. Ask your agent to release the game, or do it yourself in the [Developer Portal](https://developers-portal-beta.hydraone.app), with a studio that HydraOne has approved:

1. Create the app, and verify the game's address under **Origins**.
2. **Releases**, **New release**: fill in the form and press **Create release**. That is a draft.
3. Press **Submit for review**. HydraOne approves it and puts the first release live, at `https://beta.hydraone.app/games/<your game>`.

A change of the game itself needs only `npm run deploy`. For new texts, pictures or permissions, raise `version` in `hydraone.json`, press **New release from the live one**, change what is different, submit it, and press **Set live** once it is approved. Every field is in [the guide](skills/hydraone-game/references/release.md).

## Let players pay

Once the demo is online and HydraOne has approved your studio:

1. In the [Developer Portal](https://developers-portal-beta.hydraone.app), open your studio's page **Hydra head** and press **Use HydraOne's Hydra head**. It shows `HYDRA_NODE_URL`, `BATCHER_URL` and `HYDRA_NODE_TOKEN` (shown once; it can be replaced).
2. Switch **Allow deposits and withdrawals** on for your game, which needs a verified origin and a [release](#release-it-on-hydraone). Players can deposit once the release is live.
3. In the game's `wrangler.jsonc`, set `HYDRA_NODE_URL`, `BATCHER_URL`, `STUDIO_ADDRESS` (your preprod address, where sales go) and `"PAYMENTS": ""`. Copy the token and run `hydraone secret save HYDRA_NODE_TOKEN --clipboard`: the deployment sends it as a secret.
4. Run `npm run deploy`. It says `Selling:  ON` and `Deposits: through …`.

Or paste to your agent the prompt the portal shows: the skill takes you through it ([the guide](skills/hydraone-game/references/shared-head.md)). The head is shared: other studios see its transactions, and HydraOne operates it. Its policy today is to keep the head open for good; if HydraOne ever closed it, balances would go back to their owners' addresses on Cardano. A studio can also run its own head and [its own deposit service](https://github.com/Vtechcom/hydraone-deposit-batcher).

To pay winners in test ADA, start from the [`prizes` template](#two-templates-and-what-your-studio-earns). A game made earlier can have prizes added: ask your agent, and the skill has [a guide](skills/hydraone-game/references/prizes.md).

## What works now

| Command | What it does |
| --- | --- |
| `hydraone create <directory> [--template <name>] [--name <slug>]` | Copies a game template (`payment`, the default, or `prizes`) into a new directory, or into one that holds only `docs/` and files of git and of coding agents, which stay as they are, then installs it. A `.gitignore` of yours keeps its lines and gets the missing ones above them. `--name` names the game when the folder is called something else, as in `hydraone create . --name my-game` |
| `hydraone doctor` | Checks Node.js, Docker, ports and memory, and says how to fix each problem. With `BATCHER_URL` set, also checks that the deposit service serves the game's head; with the head's address and token set, warns when the head charges a fee |
| `hydraone head connect [--clipboard]` | Connects the project in the current directory to the head you opened in Hexcore |
| `hydraone secret save <NAME> [--clipboard]` | Keeps a token or password in `.secrets/`, without showing it. `secret list` shows the names, `secret copy <NAME>` puts one on the clipboard |
| `hydraone head status` | Shows the project's head |
| `hydraone head up\|reset\|down` | Runs an offline Hydra Head for the project by itself, for CI |
| `hydraone wallet new\|address\|balance` | Creates the test wallets (two players and the revenue wallet) and reads their balances |
| `hydraone dev [--auto-approve]` | Starts the game, a local page that stands in for HydraOne and a stand-in deposit service, on the project's head, and prints the URL |
| `hydraone test` | Plays the purchase flow on the project's head with throwaway wallets and an empty temporary database |

Every command accepts `--json`.

Not built yet: `demeter` mode, `wallet faucet`, `revenue`, `check`, `publish`, `status` and portal API keys.

`head up` keeps the devkit's own Hexcore in `~/.hydraone`. The CLI keeps the keys and tokens of a project in its `.hydraone/` directory, which is ignored by git.

### Running a game with `hydraone dev`

The directory needs a `hydraone.json` and a `package.json` with a `dev` script. `dev` runs `npm run dev` with these variables: `HYDRA_NODE_URL`, `HYDRA_NODE_TOKEN`, `STUDIO_ADDRESS`, `HOST_ORIGINS`, `SESSION_SECRET`, `BATCHER_URL`, `PORT` and `HOST`. The script has to serve the whole game on `PORT` and answer `GET /healthz` with 200. During `hydraone dev` and `hydraone test` the game listens on `127.0.0.1` only. Without `HOST` the server listens on every interface, as a container needs.

`hydraone test` does the same with the `start` script, which only has to run the server.

To embed the game in another local page besides the dev host, name its origin in `HOST_ORIGINS` when you run `hydraone dev`, for example `HOST_ORIGINS=http://localhost:5173 hydraone dev`. Only `http://localhost:<port>` and `http://127.0.0.1:<port>` are accepted; separate several with commas.

Open the printed URL to play with a test wallet, send test ADA to it and see the requests between the game and the host. The test wallets stand in for HydraOne's embedded wallet; the page connects no browser extension wallet. `Ctrl+C` stops the game and the page; the head keeps running until you press **Stop** in Hexcore, or, for a head made with `head up`, run `hydraone head down`.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | 3000 | Port of the game |
| `HYDRAONE_DEV_HOST_PORT` | 4400 | Port of the page that stands in for HydraOne |
| `HYDRAONE_HEXCORE_PORT` | 4310 | `head up` only: port of the devkit's Hexcore |
| `HYDRAONE_PORT_BASE` | 24000 | `head up` only: first port of the hydra-node containers |
| `HYDRAONE_HOME` | `~/.hydraone` | `head up` only: where the devkit keeps its Hexcore |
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

To release: change the version in `packages/cli/package.json` and `skills/hydraone-game/SKILL.md` (both `metadata.version` and the CLI version in section 1), add an entry to `packages/cli/CHANGELOG.md`, merge, then push the tag `v<version>`; the Release workflow publishes it to npm.

## Security

How to report a vulnerability, and what the devkit does and does not protect: [SECURITY.md](SECURITY.md).

## License

[Apache-2.0](LICENSE)
