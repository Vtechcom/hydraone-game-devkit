# Keeping data on Hydra

For ideas in which many people's data should be on-chain and change often: a leaderboard, loyalty points, stamps, a registry, the steps of a product. **No template does this yet** (roadmap stage 6, 0.8.0): use this file to advise, to write the spec, and to keep somebody who builds it now from the expensive mistakes. The game's own database stays the right place for everything that nobody else has to check.

## First: does it have to be on-chain?

| Who has to believe the data? | Keep it |
| --- | --- |
| Only the players of the game, and they trust the studio | In the game's database. Works today |
| Somebody who does not trust the studio, and later, for years | A fingerprint (hash) of it on Cardano itself, layer 1 |
| People who watch it change, many times a minute | In a Hydra head, and a fingerprint on layer 1 at intervals |

Never put on-chain: names, phone numbers, email addresses, places, secrets. What is written there is public and cannot be taken back. Publish a fingerprint; the data itself stays with whoever may see it.

## How data lies on Cardano

There is no table to write into. Data sits in a **datum**, a note attached to a piece of money (a UTxO). To change it, a transaction spends the old piece and makes a new one with the new note. Three things follow:

- **Every piece has to hold some ADA**, more for a longer note.
- **Only one transaction can change a piece at a time.** A second one that names the same piece is refused.
- **Anybody can send a piece with any note to an address.** The rules (the validator) are asked when it is spent, not when it is made.

## The scenario: a leaderboard for everybody

An arcade game wants the best score of every player on-chain, so that nobody can quietly remove or lower one. It has 10,000 players and may have 100,000.

**The obvious way fails: one piece for each player.** 10,000 pieces lock at least 10,000 ADA, about 1 ADA each, and a head keeps at most 4,095 outputs that can still be paid out ([Hydra documentation](https://hydra.family/head-protocol/docs/known-issues)).

**One piece for everybody fails too:** the note would be too long, and every score would wait for the one before it.

**Sharding:** a **fixed number** of pieces, say 20, called shards. Each player always belongs to the same one:

```text
shard = hash(player's key) mod 20

20 shards, each: { shard id, its players and their best scores, time of the last change }
1 summary:       { the top 100 of all shards, time }
```

A new best score changes one shard. The number of pieces, and so the ADA they hold, does not grow with the players.

### What goes into a shard

| | The scores themselves | Only a Merkle root |
| --- | --- | --- |
| The note holds | Up to about 200 players: a key hash and a score each, about 7.6 KB | 32 bytes, for any number of players |
| ADA held by a shard | About 34 | About 1.2 |
| 20 shards | 4,000 players, about 680 ADA | Any number, about 25 ADA |
| To read a score | Read the note | Ask for the entry and its proof, and check the proof against the root |
| Extra work | None | The full list lives off-chain, and somebody has to keep it and hand out proofs |

These are reckoned from today's price of 4,310 lovelace a byte, not measured. A **Merkle root** is one short code that stands for a whole list: change one entry and the code changes. For Aiken there is [Merkle Patricia Forestry](https://github.com/aiken-lang/merkle-patricia-forestry), whose rules can check an added or changed entry with a proof of less than 1 KB up to about ten million entries.

**Advice:** up to a few thousand players, keep the scores in the shards: simple, and anybody can read them. Beyond that, a root in each shard. Not more than about 150 entries a shard in the first case: a transaction in a head should stay under 10,250 bytes, with the note, the change and the signatures in it.

### Two scores at once

Two players of one shard who finish in the same moment name the same piece, and one is refused. With 20 shards and 5 scores inside one confirmation, that happens in about 42% of cases; with 50 shards, about 19%. More shards make it rarer, never impossible. So:

- **One queue for each shard:** the next change is built only when the head has confirmed the one before. Different shards go on side by side.
- **Several scores in one transaction** when a queue grows.
- **Only a new best score is written.** Most rounds change nothing.
- The game does not wait for it: the player sees the result at once, marked as "being recorded".

A second way, for later: each player makes a small order of their own, and whoever runs the queue takes the orders into the shards. Orders survive a crash of the server; each one holds ADA while it waits.

## The traps

| Trap | What happens | Do |
| --- | --- | --- |
| **A forged shard** | Somebody sends a piece with invented scores to the shard's address, and the server takes it for the real one | Mark each real shard with a token that only the studio can make, and accept no shard without it. Mint it on layer 1 beforehand for a head that will be closed one day. At the least, remember the exact piece from the last own transaction, and never pick one by its address |
| **All shards at one address** | They are easily taken for each other | The shard's number is part of its rules, so each has an address of its own, and the rules refuse another number |
| **A player in two shards, or twice in one** | Two best scores | The rules reckon the shard from the player's key, and refuse a second entry |
| **No limit on entries** | The note grows until no transaction can carry it, and the shard is stuck | The rules refuse an entry above the limit. Choose the number of shards before the start: changing it later moves every player |
| **Times that the server makes up** | A change can be dated back | The rules compare the time with the validity range of the transaction |
| **A summary that nobody checks** | The top 100 shows something else than the shards | The rules read the shards while they accept the summary, or the page adds the shards up itself |
| **One key signs everything** | Whoever has it writes any score, and losing it stops everything | Two of three keys, and a way to change them, from the start |

## Say honestly what it proves

- **It proves what was recorded**, and that by the rules a score only ever goes up and nobody disappears.
- **It does not prove that a score was earned.** The studio's server says so and signs it. A score from the browser can be faked, on-chain as well: check the round on the server first, by playing the recorded keys again. For more than that the rules themselves have to follow the game (roadmap stage 5).
- **The history of a head is not kept on layer 1.** The shards as they are now stay as long as the head is open; how they got there is only in the records of whoever kept them. For proof in later years, write the roots of all shards to layer 1 at intervals, say once a day, with a hash of the list. Keep the lists: a root without its list proves nothing.
- HydraOne's shared head stays open by today's policy ([shared-head.md](shared-head.md)), which does not make it an archive.

## Other things built the same way

| Idea | An entry | Shard by | On layer 1 |
| --- | --- | --- | --- |
| Loyalty points of a shop | Hash of the card, points | Card | The root, each night |
| Stamps, badges, course certificates | Hash of the certificate | Certificate | The root, with each batch |
| Steps of a product | Hash of the last step, number of steps | Batch of goods | The root, when a batch is handed over |
| Votes on what comes next | Hash of the voter, choice | Voter | The result with its root |

## For the spec

Write into `spec-economy-v1.md`, or a file `spec-data-v1.md` of its own: who has to believe the data and why; what one entry holds, in bytes; how many entries in a year, and changes a second at the busiest time; the number of shards and the ADA they hold; what is written to layer 1 and how often; who signs; what is kept off-chain and by whom; what is shown while an entry is being recorded.
