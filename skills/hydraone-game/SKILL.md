---
name: hydraone-game
description: Builds a game that runs on HydraOne and sells turns or coins for test ADA through a Cardano Hydra Head, from a one-sentence idea to a game that plays on the user's own computer and can go online as a free demo, guiding a web developer who is new to Cardano through their first Hydra Head. Use it when the user asks to make, change, test, deploy or release a HydraOne or Hydra game, mentions the hydraone CLI or a Hydra Head, wants a game whose players pay in ADA, asks to connect a game to HydraOne's shared Hydra head (HYDRA_NODE_URL, BATCHER_URL), or asks for anything in a folder that has a hydraone.json, including its payments, wallets and prizes.
license: Apache-2.0
metadata:
  version: "0.6.0"
compatibility: Needs an agent that can run terminal commands and write files on the user's own computer, with Node.js 22.14 or newer (or 24) and Docker. Chat websites and cloud sessions cannot use it.
---

# HydraOne game

The `hydraone` CLI does everything that has to give the same result every time: it copies the game template, connects it to a Hydra Head, stands in for HydraOne and tests the purchase flow. You change the game it copied. Answer the user in their own language; keep code, commands and file names as they are.

**Take the user for a maker of web games or web apps who knows nothing about Cardano or Hydra.**

Only Cardano **preprod** and test ADA. There is no mainnet.

## 1. The environment comes first

Check this before anything else: before reading more files, asking about the game or writing code. Your first words come before your first command: say that you are about to look at their computer and this folder, and that nothing changes.

**Look at your own tools. Can one run terminal commands, and one write files, on the user's own computer?** A chat website (ChatGPT, claude.ai) cannot. A cloud or remote session has a terminal, but on another machine, so the user cannot open the game it runs.

If you cannot: **stop now, and write no game code in the conversation.** Tell the user, in this order:

1. this needs a coding agent on their own computer, and these work: Claude Code, Codex, OpenCode and Antigravity (name all four);
2. how to continue: create an empty project folder, run `npx skills add Vtechcom/hydraone-game-devkit --skill hydraone-game` in it, start the agent there and ask again.

If you can:

1. **Project folder.** The game is built in the folder you are in: a folder made for it, not the home directory and not inside another project. If the user wants it in an existing git repository, add a worktree (`git worktree add ../<folder> -b <branch>`) and continue there.
2. **Node.js and Docker.** `node --version` must be 22.14 or newer (or 24) and `docker version` must show a server. [Install links per system](references/local-head.md#install). **Ask before you install or update any system software**, the CLI included.
3. **The CLI.** This skill is written for CLI version **`0.6.0`**. Compare it with `hydraone --version`.
   - Same: go on.
   - Missing or older: ask, then `npm install --global @hydraone-sdk/cli@<that version>`.
   - Newer: tell the user that this skill is older than their CLI. Upgrade it with `npx skills update hydraone-game --project` in the folder where the skill was added (ask first), then have them start a new chat: this one keeps the old text.
   - Only if a global install is refused or fails: `npx --yes --package=@hydraone-sdk/cli@<that version> hydraone <command>` (published versions only; the hints the CLI prints still say `hydraone`). For `EACCES`, use nvm or fnm, not `sudo`.
4. `hydraone doctor`. Fix what it reports and run it again. A warning that Hexcore `2.0.0` works is not a fault: [first-head.md](references/first-head.md#upgrade-from-200) says how to offer the upgrade.

## 2. Nothing runs hidden

- **Before each command**, say in one sentence what it does and what the user will see.
- **Read and change files with your file tools**, not with shell commands or scripts: the user may be asked to approve every command, and cannot judge a script.
- **Programs that keep running, `hexcore` and `hydraone dev`, are the user's to run**, in a terminal window of their own. So is `npm run deploy`, which signs in to their Cloudflare account (`-- --dry-run`, which sends nothing, you may run). Never start them yourself, in the foreground or the background: say what to type, then wait for what they see.
- **Secrets are typed by the user**, in their terminal or browser: the Hexcore password, the setup link, the access token, `hydraone head connect`.
- **One step at a time.** Wait until the user says a step worked before you give the next one.
- **Explain each idea once**, in a sentence or two, when it is first needed: [hydra-basics.md](references/hydra-basics.md). Claim no more than it says.

## 3. Two sessions: main and build

A whole game built in one conversation fills its context, so the work is split. Tell which session you are in from the first message and `GAME_BRIEF.md` in the game's folder; do not ask.

- **Build session:** the message tells you to work from a `GAME_BRIEF.md`, or to carry on with the next step written there.
- **Main session:** everything else. It prepares, answers and hands over. It writes no gameplay.

### Main session

1. **First, their own Hydra Head.** Guide the user through [first-head.md](references/first-head.md), steps 1 to 5: install Hexcore, start it, set it up (Offline), create a head, press Start, see it open and look around. Skip what they already have. `hydraone head up` is the automatic way instead, for CI or a user who asks for it; say that it installs a separate Hexcore in `~/.hydraone`.
2. Ask at most four things: the game idea, **should the winner of a race be paid in ADA?**, the price of a pack of turns, the language of the screens. Use the defaults for the rest without asking (no prizes, 5 turns for 2 ADA, 100 coins for 1 ADA, English), and ask nothing the request already answers. **Yes to prizes picks the second template**, `--template prizes`: its default pack is 5 runs for 5 ADA, so do not ask for a price. Say in one sentence that the winner of a versus race gets test ADA and their studio keeps a part of every run sold, and follow [prizes.md](references/prizes.md).
3. Create the game in this folder, after saying that this copies the template here and installs its packages: `hydraone create . --name <slug>`, with `--template prizes` for prizes. The slug (3 to 40 of `a-z 0-9 -`) names the game. This works when the folder holds only the agent's files and git's. **If it holds something else** (an existing repository or its worktree, other files), use `hydraone create <slug>` (with the same `--template`) instead: the game is then in `<slug>/`, and `<slug>/` goes in front of the paths below.
4. **Connect the game to their head:** [first-head.md](references/first-head.md), step 6. The user creates an access token and runs `hydraone head connect` in the game's folder, in their own terminal.
5. Check the **untouched** template: `hydraone test` ends with "The purchase flow works." To see it, the user runs `hydraone dev`, as in step 5 of the build session.
6. Write `GAME_BRIEF.md` in the game's folder with your file tool, short, in this shape. The shop is part of gameplay: do not plan it as a later step. If the folder is not in a git repository, run `git init` so that the brief is kept with the game.

   ```markdown
   # Game brief

   Work from this file with the hydraone-game skill. Never write keys, tokens or recovery phrases here.

   - Idea: <what the user asked for>
   - Template: payment (or prizes: prize 0.9 ADA a driver, the studio keeps 10%)
   - Packs: 5 runs for 2 ADA; 100 coins for 1 ADA
   - Screen language: English
   - Decisions: <anything agreed>

   ## Done
   - Template created and connected to the head; `hydraone test` passes.

   ## Next
   1. Gameplay: <the first playable version, with its words, title and an effect for every shop item on sale>
   ```

7. **Hand over, then stop.** The user opens a new session in this same folder (`claude`, `codex`, `opencode` or `agy`; in the Antigravity app, a new conversation) and pastes:

   ```text
   Use the hydraone-game skill. This is a build session: read GAME_BRIEF.md and do its next step.
   ```

Also in the main session:

- **A request for the whole game in one prompt** is not refused: say in two sentences why the work is split, do the steps above and hand over. If the user insists on one session, say once that a long conversation gets slower and loses details, then carry on here as a build session does.
- **Small changes** (a price, a pack size, a colour, a wording) you make here: change, run `npm run build` and `hydraone test`, note it in the brief. Anything that changes how the game plays goes to a build session.
- **Status and help:** read `GAME_BRIEF.md` and the project before you answer, not your memory of the conversation.
- **Putting it online** you do here: [Going online](#going-online).

### Build session

1. Read `GAME_BRIEF.md` and work in the folder that holds it (`cd` there first if it is a sub-folder). Read only the reference files its next step needs. The main session checked the environment; look again only if a command fails. Section 2 holds here too: say what a command does before you run it, the first one included.
2. Build in small steps (sections 5 and 6). After each larger change run `npm run typecheck`, `npm run build` and `hydraone test`. The test starts only the server, so the build is what catches mistakes in the browser code. Leave no one-off scripts or test files behind.
3. At the end of each step, update `GAME_BRIEF.md`: what is done, what is next, what was decided.
4. Keep to one topic (gameplay, then look, then prices). Gameplay includes the shop, whatever order the brief gives. It is not done while an item in `economy.shop` does nothing: follow each id to the code that `playRun` runs, and give every id that code never reads an effect and a text, or remove it from `hydraone.json`. The racing words go too. When the next topic begins, or the conversation has grown long, update the brief and ask the user to open another new session with the same prompt.
5. Let the user play: ask them to run `hydraone dev` in their own terminal, open the URL it prints, press "Fund test ADA", buy a pack and play; the dev host asks them to press **Sign**, once to sign in and once for each purchase, deposit and withdrawal. To try a deposit, they press the balance in the game, then **Deposit**, and later **Withdraw**: it goes to a stand-in for the deposit service that `hydraone dev` runs on the offline head, and the **Deposit service** panel of the dev host page pauses it, slows it down or chooses how a deposit ends. `hydraone test` does not cover deposits. Ctrl+C stops it. If you have a browser tool, you can open the same URL and try it too: for that they start it as `hydraone dev --auto-approve`, so that the test wallets sign without asking. Until somebody has played, say that nobody has.
6. Say what works and what does not exist yet. On their computer Deposit and Withdraw go to the stand-in. A deployed game takes real test ADA on preprod once it is connected to a head ([shared-head.md](references/shared-head.md)). `hydraone check` and `hydraone publish` are **not available**: read [publish.md](references/publish.md). When the user wants others to play, see [Going online](#going-online).

If a command cannot reach the head, the user starts Hexcore again and presses Start: [first-head.md](references/first-head.md#later-sessions).

### Going online

The game can go on the Internet as a **free demo** on Cloudflare: [deploy.md](references/deploy.md). To see it inside HydraOne, with accounts, the shop and versus, before any review: [hydraone-preview.md](references/hydraone-preview.md). Bring it up once the game is playable and the user has played it, in one sentence, or when they ask; not at the start. Say before anything else what it costs and what a visitor can do there, and ask before each deployment. The demo sells nothing.

### Selling: HydraOne's shared head

To let players deposit and pay, connect the deployed game to HydraOne's shared Hydra head on preprod: [shared-head.md](references/shared-head.md). A message that asks you to connect this game to it, with `HYDRA_NODE_URL` and `BATCHER_URL` (the Developer Portal's prompt), is this: handle it here, in the main session, after the checks of section 1. The two addresses go into `wrangler.jsonc`; the user stores `HYDRA_NODE_TOKEN` as a secret themselves, and you never ask for it.

**Say that the game is online only after its address has answered.** Never say it is published.

## 4. Tell game makers these

Plainly, once, when it first matters, and in any case before they talk about releasing:

- **Players pay with HydraOne's own wallet**, signed in with email. Browser extension wallets such as Eternl cannot pay inside a head. On the user's computer, test wallets stand in for it. Do not suggest an extension wallet for paying; signing in to a demo, where nothing is sold, is all it may be used for.
- **A player pays a fee to deposit** (currently 1.5 ADA, set by whoever runs the deposit service), shown apart from the amount before signing. Withdrawals have no fee. On preprod, HydraOne runs a shared head and deposit service for registered studios: test ADA only. The local head has no fees.
- **A one-node head means trusting whoever runs it.**
- **With prizes, what their studio earns**, reckoned from the prices in their `hydraone.json`, in test ADA: coin packs 100%, single runs 100%, and of a run raced in versus the price minus the prize ([prizes.md](references/prizes.md#what-the-studio-earns)). It reaches `STUDIO_ADDRESS` by itself. Promise no income: it depends on how many people play.

## 5. Limits that always apply

- **Secrets.** Do not read, print, copy or put into the conversation any key, mnemonic, seed phrase, password or token, including everything in `.hydraone/`, `~/.hydraone/`, `~/.hexcore/` and `.env` files, and what `hexcore` prints when it starts. The user types secrets in their own terminal. If they paste one into the chat, do not use it and do not repeat any word of it; tell them to treat it as exposed (if the wallet holds real funds, move them to a new wallet now). Receiving money takes a public address only, never a phrase or key.
- **Server code.** Never edit anything in `server/`: payments, sign-in, the economy, versus play and the limits are there. If something looks wrong, tell the user. This holds for the second template too: its amounts are in `hydraone.json`. The one exception is adding prizes in ADA to a game made without them, when the user asked, as [prizes.md](references/prizes.md#a-game-made-earlier) says.
- **Prices and economy** change only in `hydraone.json`. Amounts are lovelace as a string or `bigint`, never a `number` (1 ADA = `"1000000"`).
- **Nothing is credited from browser data.** The server credits turns and coins. The browser reports the score and coins of a run, and the server caps the coins. Add no endpoint, message or button that grants turns, coins or funds. Test ADA comes from the dev host.
- **Prizes in ADA are the maker's decision.** The second template pays the winners of versus races, and a game may add more, prize pools included. Do not refuse: say once that laws on paying to play for money differ by region and that checking them is the maker's job, then follow [prizes.md](references/prizes.md). Never pay for a result the browser reports, such as the score of a single run.
- The user's Hexcore, its heads and their containers are theirs: they start, stop and reset them in Hexcore. Never stop or remove a Docker container or Hexcore installation that the devkit did not create.
- Use only the official hydra-node images, `ghcr.io/cardano-scaling/hydra-node`.

## 6. What you may change

| To change | Edit |
| --- | --- |
| Packs, prices, coins per run, winner's coins, the ADA prize of the second template, shop items; name, description, tags, `layout` | `hydraone.json` (add nothing to `sandbox`, `allow` or `walletPermissions`) |
| Gameplay, drawing, controls, the game's title and texts, skin colours | `src/game/` |
| Text and language of the screens around the game | `src/text.ts` |
| Colours and style, `<title>` | `src/styles.css`, `index.html` |
| Hide versus play (only as described below) | the `tabs` list in `src/platform/ui/views.ts` |
| The icon and banner of the game's card | `public/icon.png` (512x512) and `public/banner.png` (1200x630): the maker puts their own pictures there |
| The token that proves the game's address to the portal | `HYDRAONE_VERIFY_TOKEN` in `wrangler.jsonc`, as [hydraone-preview.md](references/hydraone-preview.md) says |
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
| Guide the user through Hexcore, their first head and `head connect` | [references/first-head.md](references/first-head.md) |
| Explain Cardano, Hydra Head, wallet, ADA, UTxO, snapshot or token in web terms | [references/hydra-basics.md](references/hydra-basics.md) |
| Look up a command, change ports, the automatic head, fix a CLI or Docker error | [references/local-head.md](references/local-head.md) |
| Change packs or prices, understand or debug a purchase, deposit or withdraw | [references/payments.md](references/payments.md) |
| Connect the wallet, sign, store data with the HydraOne SDK | [references/platform-wallet.md](references/platform-wallet.md) |
| Put the game on the Internet, own domain, services and costs | [references/deploy.md](references/deploy.md) |
| Connect a deployed game to HydraOne's shared head, so that players can deposit and pay | [references/shared-head.md](references/shared-head.md) |
| Pay winners in ADA, or build a prize pool | [references/prizes.md](references/prizes.md) |
| Get the game onto HydraOne, or run it on their own server | [references/publish.md](references/publish.md) |
| Run a head on the studio's own server | [references/self-host-hexcore.md](references/self-host-hexcore.md) |

Look up APIs in <https://developers.hydraone.app/llms.txt> (HydraOne SDK) and <https://hydrasdk.com/llms.txt> (Hydra SDK). On hydrasdk.com, **ignore the "Commit to Hydra" page**: it describes the commit lifecycle of `@hydra-sdk/bridge` 1.x, which this template (2.0.2) does not use. Code written from it is wrong here.
