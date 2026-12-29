---
name: hydraone-game
description: Builds a game that runs on HydraOne and sells turns or coins for test ADA through a Cardano Hydra Head, from exploring an idea and writing the game's spec to a game that plays on the user's own computer and can go online as a free demo, guiding a web developer who is new to Cardano through their first Hydra Head. Use it when the user has an idea for such a game or wants one, asks to make, change, test, deploy or release a HydraOne or Hydra game, mentions the hydraone CLI or a Hydra Head, wants a game whose players pay in ADA, asks whether their idea needs a smart contract, asks to connect a game to HydraOne's shared Hydra head (HYDRA_NODE_URL, BATCHER_URL), asks to submit a release or a new version in the HydraOne Developer Portal, or asks for anything in a folder that has a hydraone.json, including its payments, wallets and prizes.
license: Apache-2.0
metadata:
  version: "0.6.0"
compatibility: Needs an agent that can run terminal commands and write files on the user's own computer, with Node.js 22.14 or newer (or 24) and Docker. Chat websites and cloud sessions cannot use it.
---

# HydraOne game

The `hydraone` CLI does everything that has to give the same result every time: it copies the game template, connects it to a Hydra Head, stands in for HydraOne and tests the purchase flow. You change the game it copied. Answer the user in their own language; keep code, commands and file names as they are.

**Take the user for a maker of web games or web apps who knows nothing about Cardano or Hydra.**

Only Cardano **preprod** and test ADA. There is no mainnet.

## 1. The idea comes first, the setup last

A new game goes in this order. **Do not turn it round, and do not mention installing anything before the third step:** a list of things to install is where people give up.

1. **Explore the idea** with the user, then join it with Hydra: what players pay for, what winners get, what the studio earns. They cannot know whether they need a smart contract: you advise them ([advisor.md](references/advisor.md)).
2. **Write the spec** into `docs/game-specs/` and have the user approve it. Both steps are in [game-spec.md](references/game-spec.md). No code, no command that installs or starts anything.
3. **Get the computer ready**: [the environment](#the-environment-once-the-spec-is-approved), then their own Hydra Head.
4. **Build** the game from the spec, in a new session.

Begin with the game: your first message is about their idea, not about their computer. Skip what is done: a folder with an approved spec starts at step 3; a folder with a `hydraone.json` is a game already, so do what was asked (one made without a spec needs none for a small change). A user who asks to skip the talk gets a short spec with your choices to approve, not none.

### Can you work here at all

Look at this first, silently, without a command. **Can one of your tools run terminal commands, and one write files, on the user's own computer?** A chat website (ChatGPT, claude.ai) cannot. A cloud or remote session has a terminal, but on another machine, so the user cannot open the game it runs.

If you cannot: **stop now, and write no game code in the conversation.** Tell the user, in this order:

1. this needs a coding agent on their own computer, and these work: Claude Code, Codex, OpenCode and Antigravity (name all four);
2. how to continue: create an empty project folder, run `npx skills add Vtechcom/hydraone-game-devkit --skill hydraone-game` in it, start the agent there and ask again.

The game is made in the folder you are in: a folder made for it, not the home directory and not inside another project. If the user wants it in an existing git repository, add a worktree (`git worktree add ../<folder> -b <branch>`) and continue there.

### The environment, once the spec is approved

Say in one sentence what you are about to look at, and that looking changes nothing. Then, one after the other:

1. **Node.js and Docker.** `node --version` must be 22.14 or newer (or 24) and `docker version` must show a server. [Install links per system](references/local-head.md#install). **Ask before you install or update any system software**, the CLI included.
2. **The CLI.** This skill is written for CLI version **`0.6.0`**. Compare it with `hydraone --version`.
   - Same: go on.
   - Missing or older: ask, then `npm install --global @hydraone-sdk/cli@<that version>`.
   - Newer: tell the user that this skill is older than their CLI. Upgrade it with `npx skills update hydraone-game --project` in the folder where the skill was added (ask first), then have them start a new chat: this one keeps the old text.
   - Only if a global install is refused or fails: `npx --yes --package=@hydraone-sdk/cli@<that version> hydraone <command>` (published versions only; the hints the CLI prints still say `hydraone`). For `EACCES`, use nvm or fnm, not `sudo`.
3. `hydraone doctor`. Fix what it reports and run it again. A warning that Hexcore `2.0.0` works is not a fault: [first-head.md](references/first-head.md#upgrade-from-200) says how to offer the upgrade.
4. **Their browser**, asked once per project unless `GAME_BRIEF.md` has the answer: may you use their Chrome, to create the Hydra Head in Hexcore and to fill in forms for them? What to say, and how to set it up after a yes: [browser.md](references/browser.md).

## 2. You do the work, and say what you do

The user may never have used a terminal. Leave them only what needs them: decisions, signing in, pressing **Allow**, signing with their wallet.

- **Before each command**, say in one sentence what it does and what the user will see.
- **Run commands in the background**, with your own tool for that, and open no terminal window. Programs that keep running are yours to start, watch and stop: `hexcore start --detach --host 127.0.0.1`, `hydraone dev`. Look first whether one runs already (`hexcore status`; `hydraone doctor` for the ports). Read the output yourself and tell the user the one line that matters, such as the address to open. Say what still runs when you finish, and stop `hydraone dev` when nobody plays any more.
- **You start `npm run deploy` too**, only after a yes to what it shows: [deploy.md](references/deploy.md).
- **Only if your tools cannot keep a program running**, or the user wants to do it themselves, give them the command to type.
- **Read and change files with your file tools**, not with shell commands or scripts: the user may be asked to approve every command, and cannot judge a script.
- **Secrets go into `.secrets/` by themselves**, without passing through the conversation: [section 5](#5-limits-that-always-apply).
- **One step at a time.** When a step is the user's, wait until they say it worked before you give the next one.
- **Explain each idea once**, in a sentence or two, when it is first needed: [hydra-basics.md](references/hydra-basics.md). Claim no more than it says.

## 3. Two sessions: main and build

A whole game built in one conversation fills its context, so the work is split. Tell which session you are in from the first message and `GAME_BRIEF.md` in the game's folder; do not ask.

- **Build session:** the message tells you to work from a `GAME_BRIEF.md`, or to carry on with the next step written there.
- **Main session:** everything else. It shapes the idea, writes the spec, prepares, answers and hands over. It writes no gameplay.

### Main session

1. **The spec**, with [game-spec.md](references/game-spec.md), until the user has approved it. All questions about the game are asked there, none later. If the conversation has grown long by then, the user may open a new session for the rest: the files hold everything ("Use the hydraone-game skill: the spec in docs/game-specs is approved, get my computer ready").
2. **[The environment](#the-environment-once-the-spec-is-approved), then their own Hydra Head.** Follow [first-head.md](references/first-head.md), steps 1 to 5: install Hexcore, start it, set it up (Offline), create a head, start it, and show the user what is there. You do it in their browser if they allowed that; otherwise you run the commands and guide them through the pages. Skip what they already have. `hydraone head up` is the automatic way instead, for CI or a user who asks for it; say that it installs a separate Hexcore in `~/.hydraone`.
3. Create the game in this folder, after saying that this copies the template here and installs its packages: `hydraone create . --name <slug>`, with `--template prizes` when the economy spec says so ([prizes.md](references/prizes.md)). The slug (3 to 40 of `a-z 0-9 -`) names the game. This works when the folder holds only `docs/`, the agent's files and git's. **If it holds something else** (an existing repository or its worktree, other files), use `hydraone create <slug>` (with the same `--template`) instead: the game is then in `<slug>/`, and `<slug>/` goes in front of the paths below. Move `docs/game-specs/` into it.
4. **Connect the game to their head:** [first-head.md](references/first-head.md), step 6: an access token, then `hydraone head connect --clipboard` in the game's folder.
5. Check the **untouched** template: `hydraone test` ends with "The purchase flow works." To let the user see it, run `hydraone dev`, as in step 5 of the build session.
6. Put the packs, prices, shop items and prize of the economy spec into `hydraone.json`, except an item whose effect does not exist yet: the build session adds those. Then write `GAME_BRIEF.md` in the game's folder with your file tool. It is the page that says how far the work is; the game itself is described in the spec, so do not copy it. If the folder is not in a git repository, run `git init` so that the spec and the brief are kept with the game.

   ```markdown
   # Game brief

   Work from this file with the hydraone-game skill. Never write keys, tokens or recovery phrases here.

   - Spec, approved: docs/game-specs/README.md, version 1
   - Template: payment (or prizes)
   - Browser: <the agent may use the user's Chrome, or not>
   - Decisions: <anything agreed>

   ## Done
   - Template created and connected to the head; `hydraone test` passes.

   ## Next
   1. The first playable version, step 1 of plan-build-v1.md
   ```

7. **Hand over, then stop.** The user opens a new session in this same folder (`claude`, `codex`, `opencode` or `agy`; in the Antigravity app, a new conversation) and pastes:

   ```text
   Use the hydraone-game skill. This is a build session: read GAME_BRIEF.md and do its next step.
   ```

Also in the main session:

- **A request for the whole game in one prompt** is not refused: write the spec from it with your own choices, have it approved in one go, do the steps above and hand over. If the user insists on one session, say once that a long conversation gets slower and loses details, then carry on here as a build session does.
- **Small changes** (a price, a pack size, a colour, a wording) you make here: change the spec and the game, run `npm run build` and `hydraone test`, note it in the brief. Anything that changes how the game plays goes to a build session.
- **Status and help:** read `GAME_BRIEF.md` and the project before you answer, not your memory of the conversation.
- **Putting it online** you do here: [Going online](#going-online).

### Build session

1. Read `GAME_BRIEF.md`, then the spec it names, and work in the folder that holds them (`cd` there first if it is a sub-folder). **Build what the spec says.** Where it is silent, choose, and write the choice into it; where it cannot be built, say so and change it with the user first. Read only the reference files its next step needs. The main session checked the environment; look again only if a command fails. Section 2 holds here too: say what a command does before you run it, the first one included.
2. Build in small steps (sections 5 and 6). After each larger change run `npm run typecheck`, `npm run build` and `hydraone test`. The test starts only the server, so the build is what catches mistakes in the browser code. Leave no one-off scripts or test files behind.
3. At the end of each step, update `GAME_BRIEF.md`: what is done, what is next, what was decided.
4. Keep to one topic (gameplay, then look, then prices). Gameplay includes the shop, whatever order the brief gives. It is not done while an item in `economy.shop` does nothing: follow each id to the code that `playRun` runs, and give every id that code never reads an effect and a text, or remove it from `hydraone.json`. The racing words go too. When the next topic begins, or the conversation has grown long, update the brief and ask the user to open another new session with the same prompt.
5. Let the user play: run `hydraone dev` in the background and give them the URL it prints. They open it, press "Fund test ADA", buy a pack and play; the dev host asks them to press **Sign**, once to sign in and once for each purchase, deposit and withdrawal. To try a deposit, they press the balance in the game, then **Deposit**, and later **Withdraw**: it goes to a stand-in for the deposit service that `hydraone dev` runs on the offline head, and the **Deposit service** panel of the dev host page pauses it, slows it down or chooses how a deposit ends. `hydraone test` does not cover deposits. Stop it when they are done. To try the game yourself in a browser, start it as `hydraone dev --auto-approve`, so that the test wallets sign without asking; start it again without that for the user. Until somebody has played, say that nobody has.
6. Say what works and what does not exist yet. On their computer Deposit and Withdraw go to the stand-in. A deployed game takes real test ADA on preprod once it is connected to a head ([shared-head.md](references/shared-head.md)). `hydraone check` and `hydraone publish` are **not available**: read [publish.md](references/publish.md). When the user wants others to play, see [Going online](#going-online).

If a command cannot reach the head, start Hexcore again; the head may need **Start** too: [first-head.md](references/first-head.md#later-sessions).

### Going online

The game can go on the Internet as a **free demo** on Cloudflare: [deploy.md](references/deploy.md). To bring it to HydraOne, with accounts, the shop and versus, and for every later version: [release.md](references/release.md). There is no way to see it inside HydraOne before HydraOne has approved it. Bring going online up once the game is playable and the user has played it, in one sentence, or when they ask; not at the start. Say before anything else what it costs and what a visitor can do there, and ask before each deployment. The demo sells nothing.

### Selling: HydraOne's shared head

To let players deposit and pay, connect the deployed game to HydraOne's shared Hydra head on preprod: [shared-head.md](references/shared-head.md). A message that asks you to connect this game to it, with `HYDRA_NODE_URL` and `BATCHER_URL` (the Developer Portal's prompt), is this: handle it here, in the main session, after the checks of [the environment](#the-environment-once-the-spec-is-approved). The two addresses go into `wrangler.jsonc`; `HYDRA_NODE_TOKEN` goes from the portal into `.secrets/` through the clipboard, and you never ask for it in the chat, whatever the prompt says about who stores it.

**Say that the game is online only after its address has answered**, and that it is on HydraOne only after its page there shows it.

## 4. Tell game makers these

Plainly, once, when it first matters, and in any case before they talk about releasing:

- **Players pay with HydraOne's own wallet**, signed in with email. Browser extension wallets such as Eternl cannot pay inside a head. On the user's computer, test wallets stand in for it. Do not suggest an extension wallet for paying; signing in to a demo, where nothing is sold, is all it may be used for.
- **A player pays a fee to deposit** (currently 1.5 ADA, set by whoever runs the deposit service), shown apart from the amount before signing. Withdrawals have no fee. On preprod, HydraOne runs a shared head and deposit service for registered studios: test ADA only. The local head has no fees.
- **A one-node head means trusting whoever runs it.**
- **With prizes, what their studio earns**, reckoned from the prices in their `hydraone.json`, in test ADA: coin packs 100%, single runs 100%, and of a run raced in versus the price minus the prize ([prizes.md](references/prizes.md#what-the-studio-earns)). It reaches `STUDIO_ADDRESS` by itself. Promise no income: it depends on how many people play.

## 5. Limits that always apply

- **Secrets never pass through the conversation.** Everything the user creates, such as a token of the portal or the password of their Hexcore, is kept in **`.secrets/`** in the game's folder, which git ignores and only their account can read. Do it yourself, without asking them to: they, or you in their browser, press the copy button, then you run `hydraone secret save <NAME> --clipboard`, which shows nothing. `hydraone secret list` shows the names; `npm run deploy` sends the game its secrets. Names: `HYDRA_NODE_TOKEN`, `HEXCORE_PASSWORD`; the key of a prize wallet is made there by the deployment. Say once that the folder exists, that it is in no backup, and that losing it can lose money (the key of a prize wallet).
- **Do not open, print or copy into the conversation** any key, mnemonic, seed phrase, password or token: nothing from `.secrets/`, `.hydraone/`, `~/.hydraone/`, `~/.hexcore/`, `.env` files or `hexcore logs`. If the user pastes one into the chat, do not use it and do not repeat any word of it; tell them to treat it as exposed (if the wallet holds real funds, move them to a new wallet now). **Never save a recovery phrase or the key of the user's own wallet**, `.secrets/` included. Receiving money takes a public address only.
- **Server code.** Never edit anything in `server/`: payments, sign-in, the economy, versus play and the limits are there. If something looks wrong, tell the user. This holds for the second template too: its amounts are in `hydraone.json`. The one exception is adding prizes in ADA to a game made without them, when the user asked, as [prizes.md](references/prizes.md#a-game-made-earlier) says.
- **Prices and economy** change only in `hydraone.json`. Amounts are lovelace as a string or `bigint`, never a `number` (1 ADA = `"1000000"`).
- **Nothing is credited from browser data.** The server credits turns and coins. The browser reports the score and coins of a run, and the server caps the coins. Add no endpoint, message or button that grants turns, coins or funds. Test ADA comes from the dev host.
- **Prizes in ADA are the maker's decision.** The second template pays the winners of versus races, and a game may add more, prize pools included. Do not refuse: say once that laws on paying to play for money differ by region and that checking them is the maker's job, then follow [prizes.md](references/prizes.md). Never pay for a result the browser reports, such as the score of a single run.
- The user's Hexcore, its heads and their containers are theirs: they start, stop and reset them in Hexcore. Never stop or remove a Docker container or Hexcore installation that the devkit did not create.
- Use only the official hydra-node images, `ghcr.io/cardano-scaling/hydra-node`.

## 6. What you may change

| To change | Edit |
| --- | --- |
| Packs, prices, coins per run, winner's coins, the ADA prize of the second template, shop items; name, description, tags, `layout`, `version` | `hydraone.json` (add nothing to `sandbox`, `allow` or `walletPermissions`) |
| Gameplay, drawing, controls, the game's title and texts, skin colours | `src/game/` |
| Text and language of the screens around the game | `src/text.ts` |
| Colours and style, `<title>` | `src/styles.css`, `index.html` |
| Hide versus play (only as described below) | the `tabs` list in `src/platform/ui/views.ts` |
| The icon and banner of the game's card | `public/icon.png` (512x512) and `public/banner.png` (1200x630): the maker puts their own pictures there |
| The token that proves the game's address to the portal | `HYDRAONE_VERIFY_TOKEN` in `wrangler.jsonc`, as [release.md](references/release.md#3-verify-the-address) says |
| Own domain of a game on the Internet | `routes` and `PUBLIC_ORIGIN` in `wrangler.jsonc`, as [deploy.md](references/deploy.md) says |
| Selling on preprod | `PAYMENTS`, `HYDRA_NODE_URL`, `BATCHER_URL` and `STUDIO_ADDRESS` in `wrangler.jsonc`, as [shared-head.md](references/shared-head.md) says |

Leave the rest as it is, including the rest of `src/platform/`, all of `src/match/` and `server/` (adding prizes to an old game excepted: [prizes.md](references/prizes.md#a-game-made-earlier)). Never edit `src/platform/money/`: it checks what a player signs.

### The contract of `src/game/`

Read `src/game/README.md` in the project. It lists what `index.ts` exports, but that is **not everything**: `src/match/` and `server/match/` import these too, so they keep their names and meaning:

| File | Used outside `src/game/` |
| --- | --- |
| `sim.ts` | `TICK_RATE`, `MAX_TICKS`, `CAR_LENGTH`, `Direction` |
| `versus.ts` | `CARS`, `createVersus`, `stepVersus`, `standingsOf`, `allDone`, `driversDone`, `CarInput`, `VersusState`, `Standing`, `Pickup`, `ITEM_WAIT_TICKS`, `holds`, `itemsOf`, `cruiseAt`, `VERSUS_TOP_SPEED` |
| `render.ts` | `draw`, `Scene`, `BoardRow` |
| `art.ts` | `FONT`, `pixelRatio` |
| `sound.ts` | `soundButton` |
| `input.ts` | `listen` |
| `skins.ts` | `raceColors` |
| `text.ts` | `gameText`, with all its keys |

`sim.ts` and `versus.ts` also run on the server: no DOM, no `Math.random`, `Date` or `Math.sin` and the like, no `enum` or `namespace`, and import paths end in `.ts`.

Sell nothing that does nothing: every shop item in `hydraone.json` needs an effect in the game, a text in `src/game/text.ts` and a picture from `itemArt`; otherwise remove the item. `lobbyScene`, `soundButton` and the font of the racer stay on the screens around the game: replace the scene and the pictures when the game is no racer.

### Versus play

The server decides a versus race with `versus.ts`: up to four players, one step left or right and one "use" action per tick, places by who finishes first. Cars are solid and crash into each other, an item goes to the first car to reach it, and the race gets faster all the way.

- The new game has that shape (a race or chase in lanes): change `sim.ts`, `versus.ts` and `render.ts` together and keep the exports above.
- It does not: write the new single-player game in new files in `src/game/`, point `playRun` in `index.ts` at them, keep the racing files so that the server still compiles, remove `'versus'` from the `tabs` list, rewrite the racing words in `src/text.ts`, and **tell the user that their game has no versus mode**.
- Never change who wins or when a turn is charged or returned in `server/match/` and `src/match/`. Adding prizes in ADA to an old game adds to them: [prizes.md](references/prizes.md#a-game-made-earlier).

## 7. Which file to read

| You want to | Read |
| --- | --- |
| Explore an idea and write the game's spec | [references/game-spec.md](references/game-spec.md) |
| Advise whether an idea needs a smart contract, and what works today | [references/advisor.md](references/advisor.md) |
| Plan data that many people can check: a public leaderboard, points, certificates | [references/data-on-hydra.md](references/data-on-hydra.md) |
| Set up Hexcore, the first head and `head connect` | [references/first-head.md](references/first-head.md) |
| Use the user's Chrome, and copy a token without showing it | [references/browser.md](references/browser.md) |
| Explain Cardano, Hydra Head, wallet, ADA, UTxO, snapshot or token in web terms | [references/hydra-basics.md](references/hydra-basics.md) |
| Look up a command, change ports, the automatic head, fix a CLI or Docker error | [references/local-head.md](references/local-head.md) |
| Change packs or prices, understand or debug a purchase, deposit or withdraw | [references/payments.md](references/payments.md) |
| Connect the wallet, sign, store data with the HydraOne SDK | [references/platform-wallet.md](references/platform-wallet.md) |
| Put the game on the Internet, own domain, services and costs | [references/deploy.md](references/deploy.md) |
| Connect a deployed game to HydraOne's shared head, so that players can deposit and pay | [references/shared-head.md](references/shared-head.md) |
| Pay winners in ADA, or build a prize pool | [references/prizes.md](references/prizes.md) |
| Submit a release to HydraOne, raise the version, set it live | [references/release.md](references/release.md) |
| See what works today, or run the game on their own server | [references/publish.md](references/publish.md) |
| Run a head on the studio's own server | [references/self-host-hexcore.md](references/self-host-hexcore.md) |

Look up APIs in <https://developers.hydraone.app/llms.txt> (HydraOne SDK) and <https://hydrasdk.com/llms.txt> (Hydra SDK). On hydrasdk.com, **ignore the "Commit to Hydra" page**: it describes the commit lifecycle of `@hydra-sdk/bridge` 1.x, which this template (2.0.2) does not use. Code written from it is wrong here.
