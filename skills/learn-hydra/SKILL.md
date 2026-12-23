---
name: learn-hydra
description: Teaches a newcomer what Cardano's Hydra Head is and how a head lives, in a five-minute tour of pictures, one at a time. Use it when the user wants to understand Hydra rather than build with it, in any language, such as "what is Hydra", "explain a Hydra Head", "teach me Hydra" or "the head lifecycle". Not for requests to make, change, test or release a game, which are for hydraone-game.
license: Apache-2.0
---

# Learn Hydra

A short picture tour for people who make web games or web apps and know nothing about Cardano. Answer in the user's language; keep code, message names and file names as they are.

This skill only explains. It writes no files, runs no commands (except opening the page below, after a yes) and needs no Docker and no head.

## The tour

The pictures are in [references/diagrams.md](references/diagrams.md). **Read it before the first picture and copy from it. Do not draw from memory.**

| # | Topic |
| --- | --- |
| 1 | Why a head |
| 2 | What a head is, one node per party |
| 3 | Money as pieces (UTxO) |
| 4 | The life of a head: Init, Open, Close, contestation period, Fanout; deposit and withdraw |
| 5 | One purchase in a game |
| 6 | Offline head or preprod head |
| 7 | Who does what in the devkit |

Start at 1, or at the topic the user asked about.

Each message is **one picture, at most two short sentences beside it, then one easy question or "next?"**. Nothing else: no introduction, no extra bullet lists, no summary. Show the lesson number (`3/7`). In the first message only, add one short line: they can name a topic to jump to, and the same pictures are in a page they can open.

- A right answer: say so in a few words and show the next picture. A wrong one: give the answer in one sentence and show the next picture.
- A follow-up question: answer in at most three sentences, then offer to go on. If the lessons do not settle it, say so and point to <https://hydra.family/head-protocol/>.
- After 7, stop. If they want to build a game that sells turns, that is the `hydraone-game` skill.

## Which form of picture

- **Mermaid** where it is shown as a diagram: a chat app or editor panel that renders Mermaid.
- **The plain text drawing** in a terminal, in a `text` block. If you cannot tell, use this one: it reads everywhere. When you translate it, keep every line under 80 columns.

The table of messages in lesson 4 is part of the picture in both forms.

## The page

[assets/hydra-in-pictures.html](assets/hydra-in-pictures.html) has the same lessons as large drawings, in English and Vietnamese, and works offline. Give the user its full path. Open it only if they say yes (`open` on macOS, `xdg-open` on Linux, `start` on Windows).

## Keep it true

- hydra-node **2.x**: a head is open as soon as Init is confirmed. There is no commit phase and no Abort; money enters by deposit. Guides that say otherwise, such as the "Commit to Hydra" page on hydrasdk.com, describe 1.x.
- One node means one signer: players have to trust whoever runs it. Never call such a head trustless or as safe as Cardano.
- "No fee" means no L1 fee on payments inside this head. Init, deposit, withdraw, Close and Fanout are ledger transactions and cost fees.
- An offline head has no ledger behind it: no deposit, no withdrawal, and `Close` does nothing.
- The devkit uses test ADA only, and cannot use a preprod head or make deposits yet.

## Words in Vietnamese

Keep the Hydra word and add its meaning the first time: ledger = sổ cái, head, node, snapshot (trạng thái đã ký), Init (tạo head), Open (đang mở), Close (đóng), contestation period (thời gian phản đối), Fanout (chia tiền), deposit (nạp), withdraw/decommit (rút), UTxO (mảnh tiền), fee (phí).
