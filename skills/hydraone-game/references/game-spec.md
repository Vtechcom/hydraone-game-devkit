# From an idea to a finished game spec

The first part of every new game. It is a conversation about the game and ends with a spec the user approved. **Nothing is installed, started or coded in it**: no check of Docker, no Hydra Head, no account. You need only this chat and your file tools.

## How to talk about it

- **Start with their idea**, in one or two sentences of your own that show you got it, and one question. No list of requirements, no list of what they will have to install.
- **One question a message**, easy to answer, with two or three choices and the one you would take. "You decide" is always an answer: decide, say what you chose, go on.
- **Bring ideas.** When theirs is thin ("a racing game", "I have no idea"), offer three short concepts that differ in how they play, not in their colours. When it is rich, look for what is missing: why would someone play a second round?
- **Say early what does not fit** ([below](#what-can-be-built)) and offer the nearest thing that does.
- About **five to ten questions** are enough. Someone in a hurry gets the defaults and a short spec, still approved before the setup.
- Speak their language, without words of blockchains until the part about Hydra.

## What to find out

| Topic | Until you can say |
| --- | --- |
| **The game** | In one sentence, what the player does and why it is fun |
| **A round** | How it starts, what happens in its first ten seconds, what makes it harder, how it ends, how long it takes |
| **Controls** | Keyboard and touch: people play on phones too |
| **Winning** | The score, and what the player keeps after a round |
| **Coming back** | What makes a second round and a second day worth it: records, skins, upgrades, friends |
| **Alone or together** | Single player, or also versus for 2 to 4 |
| **Look and sound** | A mood, two or three colours, a reference they like |
| **Players** | Who they are, and the language of the screens |

## Then join it with Hydra

When the game itself is clear, explain in plain words what Hydra adds, with their own game as the example ([hydra-basics.md](hydra-basics.md)): a **Hydra Head** is a fast ledger beside the Cardano blockchain, in which a payment is confirmed almost at once and costs no fee. So a player can buy five more lives in the middle of an evening, and a winner can be paid right after the race.

This is the moment to offer the tour: would they like five minutes of Hydra in pictures? It runs in **another session**, so that this one stays on the game. After a yes, ask for leave to run `npx skills add Vtechcom/hydraone-game-devkit --skill learn-hydra` in this folder, run it (not if the skill is there already), and tell them to open a new session here and write "Teach me Hydra with the learn-hydra skill". Do not give the tour yourself, and do not wait for it.

Decide with them, one at a time:

1. **What players pay for.** A **turn** (a life, a run, a ticket) starts a round. **Coins** buy things in the shop. What each is called in this game?
2. **The prices**, in test ADA. Default: 5 turns for 2 ADA, 100 coins for 1 ADA.
3. **The shop.** Three to six items, each with an effect that can be seen or felt in the game.
4. **Should the winner of a versus race be paid in ADA?** Only for a game with versus. A yes picks the template `prizes`: 5 turns for 5 ADA and a prize of 0.9 ADA for each driver. Say once what [prizes.md](prizes.md#say-this-once-then-help) says about the law.
5. **What the studio earns**, reckoned from these prices, with an example of 100 turns sold. Promise no income.

Tell them now, since it shapes the game: test ADA on preprod only; players pay with HydraOne's own wallet, signed in with email; a deposit has a fee; HydraOne approves what its marketplace lists.

## What can be built

The game starts from a template that already has accounts, payments, the shop, versus and deposits. What you change is the game itself.

| Fits | Does not |
| --- | --- |
| A game drawn in the browser, for one player: arcade, puzzle, runner, snake, cards against the computer | A native app, a game that needs an installed program |
| Turns and coins at fixed prices, items bought with coins | Card payments, a token or NFT of its own, coins changed back into ADA |
| Versus as a race or chase in lanes, 2 to 4 players, one step left or right and one action | Other kinds of play against people: such a game is built **without** versus. Say so plainly |
| Prizes in ADA for versus, which the server decides | ADA for a score the browser reports: anyone could fake it |
| A first version in a few build sessions | Open worlds, large 3D scenes, chat, a level editor: put them under "Later" |

Unsure whether something fits? Read [section 6 of the skill](../SKILL.md#6-what-you-may-change) before you promise it.

## Write it down

In `docs/master-specs/` of the project folder, with your file tools, in the user's language. Write each file as soon as its part is settled, so that nothing is lost when the conversation ends. If the user has files there already, read them first and build on them.

| File | Holds |
| --- | --- |
| `game.md` | The game in one sentence. Players. A round from start to end. Rules with their numbers (speeds, times, scores). Controls for keyboard and touch. What gets harder. Look and sound. Every screen and its texts. Versus, or why there is none |
| `economy.md` | What players pay for and what it is called here, packs and prices, coins a round, every shop item with price and effect, prizes, what the studio earns with an example, what Hydra does in it, in plain words. The template: `payment` or `prizes` |
| `build-plan.md` | The first playable version, then the steps after it, in order. Each step has a "Done when" that somebody can check by playing. Under "Later", what was left out |

Rules for the text:

- **Whole, not long.** Someone who was not in the conversation can build the game from these files. A page or two each.
- **Numbers, not adjectives:** "the road speeds up by 5% every 10 seconds", not "it gets faster".
- **Nothing open.** No "to be decided": ask, or choose and mark it as your choice.
- **The shop belongs to the first playable version**, not to a later step: an item that does nothing is not sold.
- No keys, tokens, passwords or real names.

## Approve it

1. Check the files against each other and against the table above: the same names and prices everywhere, every shop item has an effect, the prices keep the rules of [prizes.md](prizes.md#set-the-prize-and-so-the-studios-part) when there are prizes.
2. Tell the user in at most ten lines what the game is, what is sold and what comes first, with the paths of the files, and ask: "Is this the game you want, or shall we change something?"
3. Change it until they say yes. Then write `Status: approved on <date>` at the top of each file.
4. **Only now** say what comes next: "The spec is done. Next I get your computer ready, about <n> steps, and most of it I do myself." Then [the environment](../SKILL.md#the-environment-once-the-spec-is-approved).

**Later changes** go into the spec first, then into the game. A change of a price or a colour is a line in the file, not a new round of questions.
