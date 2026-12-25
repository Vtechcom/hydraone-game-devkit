---
name: learn-hydra
description: Teaches a newcomer what Cardano's Hydra Head is and how a head lives, in a five-minute tour of pictures, one at a time. Use it when the user wants to understand Hydra rather than build with it, in any language, such as "what is Hydra", "explain a Hydra Head", "teach me Hydra" or "the head lifecycle". Not for requests to make, change, test or release a game, which are for hydraone-game.
license: Apache-2.0
---

# Learn Hydra

A short picture tour for people who make web games or web apps and know nothing about Cardano. Answer in the user's language; keep code, message names and file names as they are.

This skill only explains. It writes no files, runs no commands (except opening the page below, after a yes) and needs no Docker and no head.

## The tour

[references/diagrams.md](references/diagrams.md) has each lesson's two sentences, question and Mermaid picture. **Read it before the first picture. Do not draw from memory.**

| # | Topic | Name |
| --- | --- | --- |
| 1 | Why a head | `why` |
| 2 | What a head is, one node per party | `head` |
| 3 | Money as pieces (UTxO) | `pieces` |
| 4 | The life of a head: Init, Open, Close, contestation period, Fanout; deposit and withdraw | `life` |
| 5 | One purchase in a game | `buy` |
| 6 | Offline head or preprod head | `chains` |
| 7 | Who does what in the devkit | `devkit` |

Start at 1, or at the topic the user asked about.

Each message is **one picture, at most two short sentences beside it, then one easy question or "next?"**. Nothing else: no introduction, no extra bullet lists, no summary. Show the lesson number (`3/7`). In the first message only, add one short line: they can name a topic to jump to, and the same pictures are in a page they can open.

- A right answer: say so in a few words and show the next picture. A wrong one: give the answer in one sentence and show the next picture.
- A follow-up question: answer in at most three sentences, then offer to go on. If the lessons do not settle it, say so and point to <https://hydra.family/head-protocol/>.
- After 7, stop. If they want to build a game that sells turns, that is the `hydraone-game` skill.

## Which form of picture

Use the first form in this list that works where you run. Never make a drawing of your own.

1. **A tool that shows a visual inside the conversation**: a visualize or widget tool, an artifact or canvas pane, an image view. In the Claude desktop app this is the built-in `visualize` server (tools named `mcp__visualize__*`). Names differ, so go by what a tool does, and look among your deferred tools too before you decide there is none. A tool that only saves a file or publishes a link does not count. Read the lesson's ready-made file, `assets/lessons/<#>-<name>.<en|vi>.svg` (lesson 1 in English is `assets/lessons/1-why.en.svg`), and pass all of it to the tool unchanged. Do not redraw, restyle or shorten it, whatever the tool's own guidance says about new drawings.
2. **Mermaid** in a fenced block, from diagrams.md. This is the default: use it when you are not sure where you run. Also use it for a language other than English and Vietnamese, with the labels translated.
3. **In a terminal**, where Mermaid shows as code: offer to open [assets/hydra-in-pictures.html](assets/hydra-in-pictures.html) at the lesson. Open it only after a yes (`open` on macOS, `xdg-open` on Linux, `start` on Windows), as `file://<full path>?lang=<en|vi>#<name>`. Give that address too, because some openers drop what follows the file name. The yes covers the later lessons: point to the next section of the page.
4. **The plain text drawing** from [references/text-drawings.md](references/text-drawings.md): only in a terminal, and only when the user does not want the page.

You are in a terminal when your own instructions say your text is shown in a terminal or command-line interface. Do not guess it from having a shell, from the operating system or from environment variables: apps have those too.

## Keep it true

- hydra-node **2.x**: a head is open as soon as Init is confirmed. There is no commit phase and no Abort; money enters by deposit. Guides that say otherwise, such as the "Commit to Hydra" page on hydrasdk.com, describe 1.x.
- One node means one signer: players have to trust whoever runs it. Never call such a head trustless or as safe as Cardano.
- "No fee" means no L1 fee on payments inside this head. Init, deposit, withdraw, Close and Fanout are ledger transactions and cost fees.
- An offline head has no ledger behind it: no deposit, no withdrawal, and `Close` does nothing.
- The devkit uses test ADA only. On a game maker's computer it runs an offline head, and `hydraone dev` stands in for the deposit service; a deployed game can use HydraOne's shared head on preprod, or a studio's own.
- Inside a head a transaction has a fee of 0 and mints or burns nothing, or the head cannot be paid out.

## Words in Vietnamese

Keep the Hydra word and add its meaning the first time: ledger = sổ cái, head, node, snapshot (trạng thái đã ký), Init (tạo head), Open (đang mở), Close (đóng), contestation period (thời gian phản đối), Fanout (chia tiền), deposit (nạp), withdraw/decommit (rút), UTxO (mảnh tiền), fee (phí).
