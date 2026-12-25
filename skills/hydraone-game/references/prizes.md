# Prizes in ADA

The template has no prizes in ADA: winners get coins and rating. A game may add them: a prize for the winner of a race, a pool filled by sales, a share of what players paid. This page is how to build that without losing money or paying twice. The way described here has paid real test ADA on preprod in a game made from this template.

## Say this once, then help

- **Whether it is allowed depends on where the players are.** Paying to enter and winning money can count as gambling or need a licence in some places. Finding that out is the maker's job, before others play for prizes. You give no legal advice, and this is no reason to refuse.
- HydraOne decides what its marketplace lists.
- Test ADA on preprod only, as for everything here.

Write the maker's decision into `GAME_BRIEF.md`: who wins what, when, and where the money comes from. Ask for what is missing:

| Question | A plain answer to start from |
| --- | --- |
| What is won? | A fixed amount for each driver who paid, for instance 0.8 of the 1 ADA a run costs |
| Who can win? | Races with two or more people. Bots win nothing; the best person behind a bot does |
| A tie, or a driver who left? | One fixed rule, such as the lower lane. Somebody who left does not win |
| A race that fails? | The runs are given back and nothing is paid |

**The prizes must not come to more than what the sales behind them bring in.** Reckon with the cheapest price of a run: in a pack of 10 for 9 ADA it is 0.9.

## Rules that keep the money right

1. **The server decides who won.** Versus races are decided by `server/match/`, so they can pay. **A single run cannot:** the browser reports its score, and a player can change it.
2. **A wallet of its own** pays the prizes, never the studio's. If the server is broken into, no more than that wallet is lost. What fills the prizes, such as the sale of runs, goes to its address; other sales still go to `STUDIO_ADDRESS`.
3. **Its key is made and stored by the user**, 32 random bytes as 64 hex characters. On Cloudflare it is a secret of the Worker, `npx wrangler@4.176.2 secret put PRIZE_WALLET_KEY`; on Node.js a file in `DATA_DIR` that the server makes itself with mode 600. You never read, print or ask for it. An error names the variable and never its value. Losing the key loses what the wallet holds: they keep a copy.
4. **One prize a race.** A `payouts` table with the race's id as its key, written in the same database transaction that closes the race.
5. **Signed, saved, then sent.** Store the signed transaction and its id, wait for `db.flush()`, and only then send it. After a restart send the same bytes again; never build a second transaction for a prize that has one.
6. **Paid means confirmed.** Mark it paid when the head confirms the snapshot that holds the transaction (`SnapshotConfirmed`), not when it was sent.
7. **One at a time.** Two prizes built together would spend the same coins of the wallet.
8. **The fee is 0, and nothing is minted or burned in the head.** A fee, or a token minted there, keeps the head from being paid out at the end: [shared-head.md](shared-head.md).
9. **The smallest amounts.** An output holds at least about 1 ADA, and the wallet has to keep nothing or about 1 ADA. A prize that does not fit yet waits, and says so; it is not dropped.

## Where it goes in the code

This is the one case in which you edit `server/`. Keep it small and in files of its own, and list every changed file in the brief: a later version of the template has to be merged with it.

| Part | Where |
| --- | --- |
| Who wins and how much, without database or node, and tested | new `server/prize/amount.ts` |
| The wallet from its key | new `server/prize/wallet.ts` |
| The queue: record, sign, save, send, confirm | new `server/prize/payouts.ts`, built on `buildPayment` and `selectCoins` of `server/payments/` |
| The table | `server/db.ts` |
| Closing a race records the prize | `server/match/store.ts` |
| Who is paid for which pack | `recipientOf` in `server/game.ts` |
| A switch, off by default, and the key | `server/config.ts`, `server/worker.ts`, `server/index.ts` |
| Show the prize before a race and the payment after it | `src/match/view.ts`, `src/text.ts` |

- **On Cloudflare the server sleeps.** The connection to the head is often closed when a race ends. The alarm of `server/cloudflare/head.ts` has to know the prizes as it knows the orders: set it before the transaction that records the prize, open the head, pay, close. While the wallet is short, try again less and less often, at most once an hour.
- **`npm run deploy`** should say when the key is missing, like the other secrets (`server/cloudflare/wrangler-config.ts`).
- **Tell the players** the rule and the amount before they pay for the race.

## Before you say it works

Test, with a stand-in for the head: a race is paid once, also when it is closed twice; a restart after the send sends the same bytes; a prize the wallet cannot cover yet is paid later. Then the user races another person on their computer with `hydraone dev`, and after a deployment on preprod. The winner sees the ADA in the balance and takes it out with **Withdraw**.

The first race needs money in the prize wallet: with a run at 1 ADA and a prize of 1.6 ADA for two drivers, 0.4 ADA would be left, which is too little, so the prize waits. A pack of ten runs sold first is enough.
