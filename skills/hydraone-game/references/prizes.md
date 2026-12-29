# Prizes in ADA

**A new game:** use the second template, `hydraone create <directory> --template prizes`. It pays the winners already. **A game made without prizes:** [add them](#a-game-made-earlier).

## Say this once, then help

- **Whether it is allowed depends on where the players are.** Paying to enter and winning money can count as gambling or need a licence in some places. Finding that out is the maker's job, before others play for prizes. You give no legal advice, and this is no reason to refuse.
- HydraOne decides what its marketplace lists.
- Test ADA on preprod only, as for everything here.

## The second template

The same racer. The winner of a versus race is paid in test ADA inside the Hydra head and can withdraw it. Everything is already in `server/`: never edit it.

| Case | What happens |
| --- | --- |
| Two to four people race | The winner gets the prize per driver × the number of people: 1.8, 2.7 or 3.6 test ADA by default |
| One person only | The race does not start and no run is charged |
| A bot comes first | The best placed person wins |
| A tie | The one who started in the lower lane wins |
| A driver leaves | They cannot win, and still count. All leave: nothing is paid |
| The server fails a race | The runs are given back and nothing is paid |
| `PAYMENTS` is `off` (the demo) | No ADA prizes: winners get coins |

Versus races only: a single run's score comes from the browser, which a player can change.

### What the studio earns

| Players pay for | The studio gets |
| --- | --- |
| Coin packs | 100%, straight to `STUDIO_ADDRESS` |
| Single runs | 100% |
| Versus runs | The price of the run minus the prize per driver: 10% with a run at 1 test ADA and a prize of 0.9 |

Runs are paid to a **prize wallet**, apart from the studio's: a broken-in server loses no more than that wallet. The server passes the studio's part on by itself, in the head and without a fee, whenever 1 test ADA or more has built up. It first keeps what the prizes of unplayed runs need, and 1 test ADA that stays in the wallet. It logs each transfer and the total so far.

Tell the maker the figures from their own `hydraone.json`, such as: "a run costs 1 test ADA and the prize is 0.9 a driver, so of 100 runs raced in versus you get 10 test ADA and 90 are prizes". Promise no income.

### Set the prize, and so the studio's part

`economy.prizePerDriverLovelace` in `hydraone.json`, a string in lovelace (1 ADA = `"1000000"`). With a run at 1 ADA: `"900000"` keeps 10% for the studio, `"800000"` 20%.

Prices that leave the wallet able to pay:

- **The prize per driver is at most the cheapest price of one run.** The server does not start otherwise.
- **Every pack has to leave enough for its last prize.** A head keeps no amount under about 1 ADA, so the wallet has to keep nothing or at least that after every payment. Each pack of runs therefore costs at least 0.5 ADA more than the prizes of its runs, or every pack costs exactly its prizes with a prize of 1 ADA or more. The server does not start otherwise, and `npm run deploy` says so first. With 5 runs for 5 ADA, the pack the template sells: a prize of 0.9 or less, or exactly 1.
- **Raising the prize while players hold runs bought before** costs more than they paid: their prizes may wait for later sales. The server warns at the start.

### The key of the prize wallet

`PRIZE_WALLET_KEY`, 32 random bytes as 64 hex characters. It is made by itself; you never read, print or ask for it.

- **On their computer** the server makes it in its data directory.
- **On Cloudflare** the first `npm run deploy` that sells makes it, keeps it as `.secrets/<name of the Worker>-prize-wallet.key` in the game's folder and sends it to the Worker. A Worker that has a key keeps it. **Tell the maker to keep a copy of that file somewhere safe**: losing both the file and the Worker loses what the wallet holds.
- **Each Worker has its own key**, which is why the file is named after it. Two servers with one wallet would spend the same money.

The database belongs to one prize wallet: the server does not start with another key, and names both addresses. Put the old key back: on Cloudflare, put the maker's copy of the file back in `.secrets/`, delete the wrong secret with `npx wrangler@4.176.2 secret delete PRIZE_WALLET_KEY` (ask first), and deploy. Only when the old key is lost for good, the maker sets `PRIZE_WALLET_ADDRESS` to the address of the new wallet (`vars` of `wrangler.jsonc`, or the environment on Node.js). The count of what was sold starts again at 0, what the old wallet holds stays there, and prizes still waiting are paid once the new wallet has the money.

### Deploying

As any game: [deploy.md](deploy.md) for the demo, then [shared-head.md](shared-head.md) to sell. The summary of `npm run deploy` says what the studio gets from each kind of sale.

### A payment that waits or is stuck

- **A prize the wallet cannot cover yet waits** and is paid once more runs are sold. The log says so once.
- **A payment that can no longer be decided**, such as one sent to a head that was replaced since, is set aside: it is never signed again, holds up no other payment, and `/healthz` counts it in `orders.unresolved`. The log names the transaction for the maker to check.
- **With `PAYMENTS` set back to `off`** nothing is sent: unpaid payments are counted there too, and the server warns at the start. Turn sales on again to pay them.

### Limits

A player with a program of their own can know the track in advance, since every page gets it at the start, and one person can enter a race with several wallets. So keep prizes small, and start with people who know each other.

### Before you say it works

`hydraone test` checks the purchases. Then the user races another person with `hydraone dev` (two test players), and after a deployment on preprod. The winner sees the ADA in the balance and takes it out with **Withdraw**.

## A game made earlier

Simplest is to compare with the second template: create one in an empty folder outside their game (`hydraone create <folder> --template prizes`) and bring its prize code over. This is the one case in which you edit `server/`. List every changed file in the brief: a later version of the template has to be merged with it.

Their database stays. Runs sold before the prizes were paid to the studio, so the prize wallet does not count them as money it holds; those still unused are set aside all the same, and their prizes wait until later sales cover them.

First write the decision into `docs/game-specs/spec-economy-v1.md` (or `GAME_BRIEF.md`, in a game without a spec): who wins what, when, and where the money comes from. These rules keep the money right, for a prize pool too:

1. **The server decides who won.** Never pay for a result the browser reports.
2. **A wallet of its own** pays the prizes, filled by what pays for them. Prizes never come to more than those sales bring in, reckoned with the cheapest price of a run.
3. **One prize a race**, recorded in the same database transaction that closes it.
4. **Signed, saved, then sent.** After a restart send the same bytes again; never build a second transaction for a prize that has one. Paid means the head confirmed it (`SnapshotConfirmed`). One payment at a time.
5. **The fee is 0, and nothing is minted or burned in the head**, or the head cannot be paid out at the end: [shared-head.md](shared-head.md).
6. **A prize the wallet cannot cover yet waits**, and says so. It is not dropped.
7. **On Cloudflare the server sleeps:** an alarm wakes it to pay.
8. **Tell the players** the rule and the amount before they pay for the race.

Test with a stand-in for the head: a race is paid once, also when it is closed twice; a restart after the send sends the same bytes; a prize the wallet cannot cover yet is paid later.
