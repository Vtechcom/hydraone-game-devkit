---
name: hydraone-game
description: Builds a game that runs on HydraOne and sells turns or coins for test ADA through a Cardano Hydra Head, from a one-sentence idea to a game that plays on the user's own computer. Use it when the user asks to make, change, test or release a HydraOne or Hydra game, mentions the hydraone CLI or a Hydra Head, wants a game whose players pay in ADA, or asks for anything in a folder that has a hydraone.json, including its payments, wallets and prizes.
license: Apache-2.0
compatibility: Needs an agent that can run terminal commands and write files on the user's own computer, with Node.js 22.14 or newer (or 24) and Docker. Chat websites and cloud sessions cannot use it.
---

# HydraOne game

The `hydraone` CLI does everything that has to give the same result every time: it copies the game template, runs a Hydra Head, stands in for HydraOne and tests the purchase flow. You change the game it copied. Answer the user in their own language; keep code, commands and file names as they are.

Only Cardano **preprod** and test ADA. There is no mainnet.

## 1. The environment comes first

Check this before anything else: before reading more files, asking about the game or writing code.

**Look at your own tools. Can one run terminal commands, and one write files, on the user's own computer?** A chat website (ChatGPT, claude.ai) cannot. A cloud or remote session has a terminal, but on another machine, so the user cannot open the game it runs.

If you cannot: **stop now, and write no game code in the conversation.** Tell the user, in this order:

1. this needs a coding agent on their own computer, and these work: Claude Code, Codex, OpenCode and Antigravity (name all four);
2. how to continue: create an empty project folder, run `npx skills add Vtechcom/hydraone-game-devkit --skill hydraone-game` in it, start the agent there and ask again.

If you can:

1. **Project folder.** The game is built in the folder you are in: a folder made for it, not the home directory and not inside another project. If the user wants it in an existing git repository, add a worktree (`git worktree add ../<folder> -b <branch>`) and continue there.
2. **Node.js and Docker.** `node --version` must be 22.14 or newer (or 24) and `docker version` must show a server. [Install links per system](references/local-head.md#install). **Ask before you install or update any system software**, the CLI included.
3. **The CLI.** This skill is written for CLI version **`0.0.0`**. Compare it with `hydraone --version`.
   - Same: go on.
   - Missing or older: ask, then `npm install --global @hydraone-sdk/cli@<that version>`. If npm answers 404, the CLI is not published yet: [build it from the repository](references/local-head.md#install).
   - Newer: tell the user that this skill is older than their CLI, and install the skill again.
   - Only if a global install is refused or fails: `npx --yes --package=@hydraone-sdk/cli@<that version> hydraone <command>` (published versions only; the hints the CLI prints still say `hydraone`). For `EACCES`, use nvm or fnm, not `sudo`.
4. `hydraone doctor`. Fix what it reports and run it again.

## 2. Two sessions: main and build

A whole game built in one conversation fills its context, so the work is split. Tell which session you are in from the first message and `GAME_BRIEF.md` in the game's folder; do not ask.

- **Build session:** the message tells you to work from a `GAME_BRIEF.md`, or to carry on with the next step written there.
- **Main session:** everything else. It prepares, answers and hands over. It writes no gameplay.

### Main session

1. Ask at most three things: the game idea, the price of a pack of turns, the language of the screens. Use the defaults for the rest without asking (5 turns for 2 ADA, 100 coins for 1 ADA, English), and ask nothing the request already answers.
2. Create the game in this folder: `hydraone create . --name <slug>`. The slug (3 to 40 of `a-z 0-9 -`) names the game. This works when the folder holds only the agent's files and git's. **If it holds something else** (an existing repository or its worktree, other files), use `hydraone create <slug>` instead: the game is then in `<slug>/`, and `<slug>/` goes in front of the paths below.
3. Get the **untouched** template running: `hydraone test` ends with "The purchase flow works." The user can look at it with `hydraone dev`; if you start that yourself, stop it before you hand over.
4. Write `GAME_BRIEF.md` in the game's folder with your file tool, short, in this shape. The shop is part of gameplay: do not plan it as a later step. If the folder is not in a git repository, run `git init` so that the brief is kept with the game.

   ```markdown
   # Game brief

   Work from this file with the hydraone-game skill. Never write keys, tokens or recovery phrases here.

   - Idea: <what the user asked for>
   - Packs: 5 runs for 2 ADA; 100 coins for 1 ADA
   - Screen language: English
   - Decisions: <anything agreed>

   ## Done
   - Template created; `hydraone test` passes.

   ## Next
   1. Gameplay: <the first playable version, with its words, title and an effect for every shop item on sale>
   ```

5. **Hand over, then stop.** The user opens a new session in this same folder (`claude`, `codex`, `opencode` or `agy`; in the Antigravity app, a new conversation) and pastes:

   ```text
   Use the hydraone-game skill. This is a build session: read GAME_BRIEF.md and do its next step.
   ```

Also in the main session:

- **A request for the whole game in one prompt** is not refused: say in two sentences why the work is split, do the steps above and hand over. If the user insists on one session, say once that a long conversation gets slower and loses details, then carry on here as a build session does.
- **Small changes** (a price, a pack size, a colour, a wording) you make here: change, run `npm run build` and `hydraone test`, note it in the brief. Anything that changes how the game plays goes to a build session.
- **Status and help:** read `GAME_BRIEF.md` and the project before you answer, not your memory of the conversation.

### Build session

1. Read `GAME_BRIEF.md` and work in the folder that holds it (`cd` there first if it is a sub-folder). Read only the reference files its next step needs. The main session checked the environment; look again only if a command fails.
2. Build in small steps (sections 3 and 4). After each larger change run `npm run typecheck`, `npm run build` and `hydraone test`. The test starts only the server, so the build is what catches mistakes in the browser code. Leave no one-off scripts or test files behind.
3. At the end of each step, update `GAME_BRIEF.md`: what is done, what is next, what was decided.
4. Keep to one topic (gameplay, then look, then prices). Gameplay includes the shop, whatever order the brief gives. It is not done while an item in `economy.shop` does nothing: follow each id to the code that `playRun` runs, and give every id that code never reads an effect and a text, or remove it from `hydraone.json`. The racing words go too. When the next topic begins, or the conversation has grown long, update the brief and ask the user to open another new session with the same prompt.
5. Let the user play: `hydraone dev`, open the URL it prints, "Fund test ADA", buy a pack, play. `dev` runs until Ctrl+C: start it in the background, or ask the user to run it in their own terminal. If you have a browser tool, play it yourself first with `hydraone dev --auto-approve`; if you have none, say that nobody has played it yet.
6. Say what works and what does not exist yet. Preprod deposits, deployment checks and publishing are **not available**: read [publish.md](references/publish.md). Never say the game is online or published.

## 3. Limits that always apply

- **Secrets.** Do not read, print, copy or put into the conversation any key, mnemonic, seed phrase or token, including everything in `.hydraone/`, `~/.hydraone/` and `.env` files. The user types secrets in their own terminal. If they paste one into the chat, do not use it and do not repeat any word of it; tell them to treat it as exposed (if the wallet holds real funds, move them to a new wallet now). Receiving money takes a public address only, never a phrase or key.
- **Server code.** Never edit anything in `server/`: payments, sign-in, the economy, versus play and the limits are there. If something looks wrong, tell the user.
- **Prices and economy** change only in `hydraone.json`. Amounts are lovelace as a string or `bigint`, never a `number` (1 ADA = `"1000000"`).
- **Nothing is credited from browser data.** The server credits turns and coins. The browser reports the score and coins of a run, and the server caps the coins. Add no endpoint, message or button that grants turns, coins or funds. Test ADA comes from the dev host.
- **No winnings paid out.** No ADA or token prizes, bets, stakes, pots, or cashing out of coins or items. Refuse, say that this template does not support it, and offer what it has: coins, skins, upgrades, rating.
- Do not stop or remove Docker containers or Hexcore installations that the devkit did not create.

## 4. What you may change

| To change | Edit |
| --- | --- |
| Packs, prices, coins per run, winner's coins, shop items; name, description, tags, `layout` | `hydraone.json` (add nothing to `sandbox`, `allow` or `walletPermissions`) |
| Gameplay, drawing, controls, the game's title and texts, skin colours | `src/game/` |
| Text and language of the screens around the game | `src/text.ts` |
| Colours and style, `<title>` | `src/styles.css`, `index.html` |
| Hide versus play (only as described below) | the `tabs` list in `src/platform/ui/views.ts` |

Leave the rest as it is, including the rest of `src/platform/`, all of `src/match/` and `server/`.

### The contract of `src/game/`

Read `src/game/README.md` in the project. It lists what `index.ts` exports, but that is **not everything**: `src/match/` and `server/match/` import these too, so they keep their names and meaning:

| File | Used outside `src/game/` |
| --- | --- |
| `sim.ts` | `TICK_RATE`, `MAX_TICKS`, `Direction` |
| `versus.ts` | `CARS`, `createVersus`, `stepVersus`, `standingsOf`, `allDone`, `driversDone`, `CarInput`, `VersusState`, `Standing` |
| `render.ts` | `draw`, `Scene` |
| `input.ts` | `listen` |
| `skins.ts` | `skinColor` |
| `text.ts` | `gameText`, with all its keys |

`sim.ts` and `versus.ts` also run on the server: no DOM, no `Math.random`, `Date` or `Math.sin` and the like, no `enum` or `namespace`, and import paths end in `.ts`.

Sell nothing that does nothing: every shop item in `hydraone.json` needs an effect in the game and a text in `src/game/text.ts`; otherwise remove the item.

### Versus play

The server decides a versus race with `versus.ts`: up to four players, one step left or right and one "use" action per tick, places by who finishes first.

- The new game has that shape (a race or chase in lanes): change `sim.ts`, `versus.ts` and `render.ts` together and keep the exports above.
- It does not: write the new single-player game in new files in `src/game/`, point `playRun` in `index.ts` at them, keep the racing files so that the server still compiles, remove `'versus'` from the `tabs` list, rewrite the racing words in `src/text.ts`, and **tell the user that their game has no versus mode**.
- Never change `server/match/` or `src/match/`: they decide who wins and when a turn is charged or returned.

## 5. Which file to read

| You want to | Read |
| --- | --- |
| Install, run or reset the head, change ports, fix a CLI or Docker error | [references/local-head.md](references/local-head.md) |
| Change packs or prices, understand or debug a purchase | [references/payments.md](references/payments.md) |
| Connect the wallet, sign, store data with the HydraOne SDK | [references/platform-wallet.md](references/platform-wallet.md) |
| Get the game onto HydraOne | [references/publish.md](references/publish.md) |
| Run a head on the studio's own server | [references/self-host-hexcore.md](references/self-host-hexcore.md) |

Look up APIs in <https://developers.hydraone.app/llms.txt> (HydraOne SDK) and <https://hydrasdk.com/llms.txt> (Hydra SDK). On hydrasdk.com, **ignore the "Commit to Hydra" page**: it describes the commit lifecycle of `@hydra-sdk/bridge` 1.x, which this template (2.0.2) does not use. Code written from it is wrong here.
