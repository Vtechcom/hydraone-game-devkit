# From an idea to a finished game spec

The first part of every new game. It is a conversation about the game and ends with a spec the user approved. **Nothing is installed, started or coded in it**: no check of Docker, no Hydra Head, no account. You need only this chat and your file tools.

## How to talk about it

- **Start with their idea**, in one or two sentences of your own that show you got it, and one question. No list of requirements, no list of what they will have to install.
- **One question a message**, easy to answer, with two or three choices and the one you would take. "You decide" is always an answer: decide, say what you chose, go on.
- **Bring ideas.** When theirs is thin ("a racing game", "I have no idea"), offer three short concepts that differ in how they play, not in their colours, and show them the [Gameplay Atlas](https://game-devkit.hydraone.app/gameplay-atlas/) ([below](#the-gameplay-atlas)). When it is rich, look for what is missing: why would someone play a second round?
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

## The Gameplay Atlas

<https://game-devkit.hydraone.app/gameplay-atlas/> is a catalogue of game mechanics for small browser games, in English and Vietnamese (`/vi/gameplay-atlas/`): how each one is played, why it is fun, what players would pay for in it, and which stage of the roadmap it needs. Offer it when the user has no idea yet, or knows the theme but not what the player does.

1. Give them the address and say what to do there: look around, pick **up to three**, press the copy button and paste the text here.
2. You can read all of it at <https://game-devkit.hydraone.app/gameplay-atlas/mechanics.json>. Suggest three that suit what they told you, first those that work today, each in one sentence with its link (`/gameplay-atlas/#<id>`), and say why. If the address does not answer, suggest from what you know.
3. **One mechanic carries the game**, the others serve it. Ask which one the player should do most of the time. Three equal ones make three small games.
4. A mechanic marked **Coming soon** cannot be built with this kit yet. If they picked one, say what of it works today and what waits.
5. Turn it into their own game: their theme, their numbers. Note the ids in the gameplay spec.

## Then join it with Hydra

When the game itself is clear, explain in plain words what Hydra adds, with their own game as the example ([hydra-basics.md](hydra-basics.md)): a **Hydra Head** is a fast ledger beside the Cardano blockchain, in which a payment is confirmed almost at once and costs no fee. So a player can buy five more lives in the middle of an evening, and a winner can be paid right after the race.

**Then advise them how far to go.** Some ideas need no more than payments, others would need a smart contract, and the user cannot know which. Follow [advisor.md](advisor.md): a few plain questions, one recommendation, what works today and what comes later. Do not ask "do you want a smart contract?".

This is the moment to offer the tour: would they like five minutes of Hydra in pictures? It runs in **another session**, so that this one stays on the game. After a yes, ask for leave to run `npx skills add Vtechcom/hydraone-game-devkit --skill learn-hydra` in this folder, run it (not if the skill is there already), and tell them to open a new session here and write "Teach me Hydra with the learn-hydra skill". Do not give the tour yourself, and do not wait for it.

Decide with them, one at a time:

1. **What players pay for.** A **turn** (a life, a run, a ticket) starts a round. **Coins** buy things in the shop. What each is called in this game?
2. **The prices**, in test ADA. Default: 5 turns for 2 ADA, 100 coins for 1 ADA.
3. **The shop.** Three to six items, each with an effect that can be seen or felt in the game.
4. **Should the winner of a versus race be paid in ADA?** Only for a game with versus. A yes picks the template `prizes`: 5 turns for 5 ADA and a prize of 0.9 ADA for each driver. Say once what [prizes.md](prizes.md#say-this-once-then-help) says about the law.
5. **Who holds the money and who decides the result**, as advised above: today the studio's server does both.
6. **What the studio earns**, reckoned from these prices, with an example of 100 turns sold. Promise no income.

Tell them now, since it shapes the game: test ADA on preprod only; players pay with HydraOne's own wallet, signed in with email; a deposit has a fee; HydraOne approves what its marketplace lists.

## What can be built

**Today**, with the two templates. The game starts from one that already has accounts, payments, the shop, versus and deposits, and what you change is the game itself. What needs more is on the [roadmap](https://game-devkit.hydraone.app/#roadmap): say which stage, that it is coming, and what can be built now ([advisor.md](advisor.md)).

| Fits | Does not |
| --- | --- |
| A game drawn in the browser, for one player: arcade, puzzle, runner, snake, cards against the computer | A native app, a game that needs an installed program |
| Turns and coins at fixed prices, items bought with coins | Card payments, coins changed back into ADA. Tokens and NFTs that players own: coming |
| Versus as a race or chase in lanes, 2 to 4 players, one step left or right and one action | Other kinds of play against people: such a game is built **without** versus. Say so plainly |
| Prizes in ADA for versus, which the server decides | ADA for a score the browser reports: anyone could fake it. Stakes that the rules hold instead of the studio: coming |
| A first version in a few build sessions | Open worlds, large 3D scenes, chat, a level editor: put them under "Later" |

Unsure whether something fits? Read [section 6 of the skill](../SKILL.md#6-what-you-may-change) before you promise it.

## Write it down

The specs are in **`docs/game-specs/`** of the project folder, in the user's language. If the user has documents there or elsewhere already, read them first and build on them.

```text
docs/game-specs/
  README.md               the way in: the game in one sentence, reading order, what was decided
  spec-gameplay-v1.md     the rules of a round, with their numbers
  spec-economy-v1.md      what is sold, prizes, what the studio earns, what Hydra does
  spec-screens-v1.md      screens, controls, texts, look and sound
  plan-build-v1.md        what is built first, and when each step is done
```

Each starts from the template of the same name in [`assets/game-specs/`](../assets/game-specs/) of this skill: copy it, fill it in, translate its headings, and take out what the game does not need. An empty table is worse than none.

**When.** Make `README.md` with the first decision. Write each spec as soon as its part of the conversation is settled, and tell the user in one line that you did, so that nothing is lost when the conversation ends.

**A small game** may put gameplay and screens into one file. **A larger one** gets a file more for each part that somebody could build on its own: `spec-story-v1.md`, `spec-map-<name>-v1.md`, `spec-versus-v1.md`. Split when a file passes about 300 lines, not before. Every file is in the table of `README.md`.

**Names and versions.** `spec-<part>-v<n>.md` says what the game is, `plan-<part>-v<n>.md` in which order it is made. Lower case, words joined by `-`, no date in the name.

- **A small change** (a price, a number, a text) is made in the file, with a line under **Decided** in `README.md`.
- **A new design** of a part gets a new file, `v2`. The old one stays, with `Status: replaced by spec-<part>-v2.md` at the top, and leaves the reading order. Never change an approved spec so far that it no longer says what was built.

**How to write them**

- **Whole, not long.** Somebody who was not in the conversation can build the game from these files. One or two pages each.
- **Numbers with units, not adjectives:** "the road speeds up by 5% every 10 seconds, up to 200%", not "it gets faster".
- **The reason beside the rule**, in a few words, where another choice was possible: whoever changes it later knows what it was for.
- **What is not in it** is written down too, under Scope and Later.
- **Each fact once.** A price is in the economy spec, and the others link to it.
- **"Done when" can be checked by playing**, by somebody else.
- **Honest about what nobody knows:** a number nobody has played is a starting point, and the file says so.
- **Decided is not assumed.** What the user said goes under **Decided** with the date. What you chose goes under **Assumed**, until they confirm it.
- **The shop belongs to the first playable version**, not to a later step: an item that does nothing is not sold.
- No keys, tokens, passwords, or names of real people. No names, pictures or music of other games.

## Approve it

1. Check the files against each other and against [What can be built](#what-can-be-built): the same names and prices everywhere, every shop item has an effect, the prices keep the rules of [prizes.md](prizes.md#set-the-prize-and-so-the-studios-part) when there are prizes, no `<…>` of a template is left.
2. Tell the user in at most ten lines what the game is, what is sold and what comes first. Name the assumptions one by one. Give the path of `docs/game-specs/README.md`, and ask: "Is this the game you want, or shall we change something?"
3. Change it until they say yes. Then the assumptions move to **Decided**, and the status of every file is `approved on <date>`.
4. **Only now** say what comes next: "The specs are done. Next I get your computer ready, about <n> steps, and most of it I do myself." Then [the environment](../SKILL.md#the-environment-once-the-spec-is-approved).

**Later changes** go into the specs first, then into the game. A change of a price or a colour is a line in a file, not a new round of questions. When a step of the plan is built, its results and what playing showed go back into the files.
