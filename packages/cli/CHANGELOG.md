# Changelog

## 0.6.0 (2026-12-29)

- **A second template, `prizes`.** `hydraone create <directory> --template prizes` makes the same racer, whose versus winners are paid in test ADA inside the Hydra head. The default, `payment`, plays and sells as in 0.5.0
- **The studio earns from every sale, and the money arrives by itself.** Coin packs and single runs: 100%. Versus runs: 10% with a run at 1 test ADA, changed with `economy.prizePerDriverLovelace` in `hydraone.json`. Coins are paid to `STUDIO_ADDRESS`; runs to a prize wallet, which passes the studio's part on in the head, without a fee
- With `prizes`, the only pack of runs is 5 for 5 test ADA, and a game on Cloudflare has a key for its prize wallet, one for each Worker: `npm run deploy` makes it, keeps it in `.secrets/` and sends it. Keep a copy of that file
- A game with `prizes` does not start with a pack of runs whose last prize the prize wallet could not pay, nor with another key than the one its database belongs to
- `hydraone test` checks a game with prizes: runs are paid to the prize wallet and coins to the studio
- The `hydraone-game` skill asks whether the winner of a race should be paid in ADA, and picks the template
- **A new game starts with the idea, not with the setup.** The skill explores the idea with the user, joins it with Hydra, and writes the specs for them to approve, from templates, into `docs/game-specs/`: gameplay, economy, screens and a plan. Docker, Hexcore and the code come after that. `hydraone create` accepts a folder that holds `docs/`
- **Gameplay Atlas**, <https://game-devkit.hydraone.app/gameplay-atlas/>: game mechanics to pick from, with what players would pay for in each. The skill suggests from it when somebody has no idea yet
- **Advice instead of jargon.** The skill finds out with a few plain questions whether an idea needs only payments, tokens or a smart contract, recommends one, and says what works today and what is coming. For data that many people can check, such as a public leaderboard, it has a plan of its own: a fixed number of outputs instead of one for each user. The [roadmap](https://game-devkit.hydraone.app/#roadmap) is on the landing page
- **The agent does more, and the user types less.** The skill runs Hexcore, `hydraone dev` and `npm run deploy` in the background, after saying what they do and asking before each deployment
- **The agent may use your Chrome, if you say yes.** It asks once, then creates the Hydra Head in Hexcore and fills in the release form of the HydraOne portal. You sign in, sign with your wallet, and decide what is submitted
- **Secrets are kept in `.secrets/`**, which git ignores. New: `hydraone secret save <NAME> [--clipboard]`, `secret copy` and `secret list`, which never show a value, and `hydraone head connect --clipboard`. `npm run deploy` sends the game its secrets, so `wrangler secret put` is not needed
- `npm run deploy` works without a terminal: it shows what it would do, and deploys with `--yes`. Its questions have options: `--account`, `--game-name` and `--account-name`
- **A new guide to releasing a game on HydraOne**, `references/release.md`: every field of the form, the review, and later versions. The steps for a preview inside HydraOne are gone, since the beta does not support it
- The skill offers the `learn-hydra` tour, in a session of its own

A game made earlier keeps its own `npm run deploy`, which asks its questions in a terminal and does not read `.secrets/`.

## 0.5.0 (2026-12-25)

Most of what changed is in the `hydraone-game` skill. The commands of the CLI are the same as in 0.4.0, and the game template has one small addition. A game made with 0.4.0 works as it is.

- **A game may pay prizes in ADA.** The `hydraone-game` skill no longer refuses prizes, prize pools and stakes. It says once that laws differ by region and that checking them is the maker's job, then builds them with a guide of its own, `references/prizes.md`: the server decides who won, a wallet of its own pays, and a race is paid once. The template itself still has no prizes in ADA
- **Nothing that `hexcore start` prints goes into the chat**, since it holds a setup token and a password. When a check fails, the agent asks only for its name and runs `hydraone doctor` itself
- **A game can show when a deposit or withdrawal happened.** `Transfer` in the template has `createdAt` and `updatedAt`, in ms; once the status is final, `updatedAt` is when it ended. The template itself shows nothing new. For a game made with 0.4.0, copy `src/platform/money/batcher.ts`

## 0.4.0 (2026-12-25)

A game can offer **Deposit** and **Withdraw**: test ADA moved from the player's Cardano wallet into the Hydra head and back. HydraOne runs a shared head on preprod and a deposit service for registered studios, so a deployed game can sell for test ADA without a server of your own.

To turn it on, with your studio approved by HydraOne:

1. In the [Developer Portal](https://developers-portal-beta.hydraone.app), on your studio's page **Hydra head**, press **Use HydraOne's Hydra head**: it shows `HYDRA_NODE_URL`, `BATCHER_URL` and `HYDRA_NODE_TOKEN`, the token once
2. Switch **Allow deposits and withdrawals** on for the game, which needs a verified origin and a release (a draft is enough)
3. Set `HYDRA_NODE_URL`, `BATCHER_URL`, `STUDIO_ADDRESS` and `"PAYMENTS": ""` in `wrangler.jsonc`, store the token with `npx wrangler@4.176.2 secret put HYDRA_NODE_TOKEN`, and run `npm run deploy`, which says `Selling: ON`

The `hydraone-game` skill takes you through it. What is in this version:

- A player pays a fee to deposit, currently 1.5 ADA, shown apart from the amount before signing. Withdrawals have no fee
- The page calls the deposit service directly and checks every transaction before the player signs it: the contract, the owner, the recipient, the head, the batcher, the amount, the fee and the change. A deposit that is not moved into the head in time can be taken back, fee included, and one that the head does not take is paid back by the service with its fee
- **With `BATCHER_URL` set, the page may connect only to its own server and to the origin of the deposit service** (`Content-Security-Policy: connect-src`). Anything else a studio added to the page, such as analytics, is blocked. Without the setting, and with `PAYMENTS` set to `off`, nothing changes
- `hydraone dev` runs a stand-in for the service on your computer, and the dev host page controls it: pause it, slow it down, choose how a deposit ends
- `hydraone doctor` and `npm run deploy` check that the service at `BATCHER_URL` answers, is on preprod and serves the head of the game
- `hydraone doctor` warns when the configured head charges a fee. A fee paid inside a head keeps it from being paid out
- The devkit installs Hexcore 2.2.2 for its own heads and recommends it for yours. Its heads and keys are kept by the update; a head made with 2.2.0 or earlier takes the new zero script prices when it is stopped and started

`npm run deploy` now says what the two names of a `workers.dev` address are before it asks for one, so that the name of a game is not given to the whole account.

- Before the question, it shows `https://<game>.<account>.workers.dev` with both parts named. The account's name is for you or your studio and is shared by all your games
- The first time a game is deployed, you can keep or change the game's part of the address. It is written to `wrangler.jsonc` when you confirm
- It asks again when the name for your account looks like the name of your game
- If you changed `name` in `wrangler.jsonc` after deploying, it says before you confirm that this makes a new game without the players of the old one, that the old one stays online, and how to delete it
- The `hydraone-game` skill says how to change an address you did not want

Versus races play better. Single runs have not changed.

- For players: rivals move smoothly instead of jumping, and every screen follows the server's clock. An item belongs to the first car that touches it: its slot spins for a moment before it opens, and you can have one of each kind. Cars are solid and crash into each other. Oil works half a second after it is dropped. The race speeds up from 30 to 70 m/s and shows the speed
- For makers: a game that copies the new template takes `src/match/`, `server/match/` and `src/game/versus.ts` together, since the server and the browser have to follow the same rules. The page shows the new parts with `src/game/render.ts`, `hud.ts`, `effects.ts` and `text.ts`: copy them as well, or bring the changes into yours

A game keeps the copy of the template it was created from. To bring these into a game created with CLI 0.2.0 or 0.3.0, take the following from the new template:

- Copy `server/`, `src/platform/` and `src/match/` as whole directories. If you removed a tab in `src/platform/ui/views.ts`, remove it again
- Copy `src/game/versus.ts` with them: the new `server/match/` follows its rules. `render.ts`, `hud.ts`, `effects.ts` and `text.ts` of `src/game/` show the new parts of a race; if you changed yours, bring the changes in
- Copy `src/text.ts` and `src/styles.css`. If you changed yours, bring the new entries and rules into them instead
- Add `"BATCHER_URL": ""` to the `vars` of `wrangler.jsonc`
- From 0.2.0, also add `"HYDRAONE_VERIFY_TOKEN": ""` there, and see 0.3.0 below for the pictures and for server code of your own

## 0.3.0 (2026-12-24)

A game from the template is ready for the HydraOne portal: it has its two pictures and a place for the verification token, and you can see a deployed demo inside HydraOne before any review.

- The game template ships an icon (`public/icon.png`, 512x512) and a banner (`public/banner.png`, 1200x630), drawn from its own art and named in `hydraone.json` (`listing.icon`, `listing.banner`). Replace them with your own
- On Cloudflare, the token that verifies your address is `HYDRAONE_VERIFY_TOKEN` in `wrangler.jsonc`; `npm run deploy` keeps it
- The game waits for a wallet that HydraOne restores late, instead of asking the player to try again. After 10 seconds it says that no wallet is connected, and still signs the player in once there is one. A host that announces the same account again no longer signs the player out
- A browser extension wallet can sign in to a demo. Paying in a head still needs HydraOne's own wallet. A signature by another key of the wallet, such as its stake key, is refused with a message that says so (`WRONG_SIGNING_KEY`)
- `hydraone dev` and `hydraone test` warn about what in `hydraone.json` the HydraOne portal would refuse, and say what it takes: names, descriptions, tags, `layout`, icon and banner. These are warnings, so that a game that ran before still runs. A `sandbox` without `allow-scripts` is now an error, as no game ran with it
- `http://localhost:4400/?wallet-after=8` gives the dev host its wallet 8 seconds after the game is loaded
- The template no longer asks for the `getUtxos` permission, which it never used
- The `hydraone-game` skill guides you through seeing a deployed demo inside HydraOne, as a draft release that only your studio can open

A game keeps the copy of the template it was created from. To bring these into an older game:

- Add `"HYDRAONE_VERIFY_TOKEN": ""` to the `vars` of `wrangler.jsonc`, and your pictures to `public/`
- If you copy the new `server/`: `verifySignedMessage` is now `checkSignedMessage`, which answers `ok`, `other-key` or `invalid`
- Copy `src/platform/` as a whole, with `src/text.ts`: `connectWallet` takes a third argument, and there are new screens and texts

## 0.2.0 (2026-12-24)

Your game can now go on the Internet: `npm run deploy` puts it on Cloudflare's free plan as a demo, where visitors try a round alone and nothing is sold.

**A game server in production, such as one built from the template's Dockerfile, now needs `PUBLIC_ORIGIN`:** the game's own `https://` address, which the sign-in message shows to the player. `hydraone dev` and `hydraone test` need nothing new.

- The game template also runs on Cloudflare Workers, from the same source: one Durable Object with SQLite, and the UI on Workers Static Assets (`wrangler.jsonc`). Versus play runs in the same object
- `npm run deploy` in a game puts it on Cloudflare's free plan. The first deployment is a demo (`PAYMENTS=off`) at a `workers.dev` address, or at a custom domain set in `wrangler.jsonc`; running it again puts the new version online and keeps the players' data. It shows the address and asks before anything goes online. It needs Node.js 22.19 or newer, and `npm run deploy -- --dry-run` checks the build without a Cloudflare account
- While no race runs, a versus socket that the server keeps refusing is retried after a wait that grows to a minute, instead of every 5 seconds. During a race the wait stays at most 5 seconds
- On Cloudflare, a versus connection that nobody plays on is closed after 2 minutes, or 10 in a room that has not started, and the player's next action opens another
- `CLIENT_IP_HEADER` names the header a proxy writes the player's address in, for the sign-in limit
- On Cloudflare, the game connects to the head only while somebody plays, and an alarm settles an order that is still undecided, so that the Durable Object can sleep while nobody plays. Node.js keeps its connection
- `PAYMENTS=off` runs a game without a head: nothing is sold, and each signed-in player gets `economy.demoTurnsPerDay` free runs a day (10 unless `hydraone.json` says otherwise), counted per UTC day
- Opened outside HydraOne, the game offers a race that runs in the browser and is not kept
- The game asks for the account every 20 seconds instead of 5 while no order is waiting, and says when the free visits of the day are used up on Cloudflare
- The `hydraone-game` skill guides you through putting a game online, with your own domain, what it costs and which other services have a free plan

A game keeps the copy of the template it was created from. If you copy the new `server/` into a game whose server you changed, your code may use names that changed:

- `openDb` moved from `server/db.ts` to `server/db-node.ts`
- `Db` is now the server's own type, with `prepare`, `transaction`, `flush` and `withBusyTimeout`: it has no `pragma`, `exec` or `close`
- `loadCatalog(path)` became `parseCatalog(manifest)`, which takes the content of `hydraone.json`
- The services are built by `createGame` in `server/game.ts`, no longer in `server/index.ts`
- `createApp` no longer takes `webRoot`, as `index.ts` serves the built UI; it takes `versus` and `remoteAddress`
- `attachMatches` moved from `server/match/index.ts` to `server/match/socket-node.ts`, and the checks of the versus socket are in `server/match/socket.ts`
- Copy `src/` along with `server/`: on Cloudflare the page has to answer the server's pings, or versus play drops it
- `loadConfig` no longer returns `dataDir`, `port` and `host`: `index.ts` reads `DATA_DIR`, `PORT` and `HOST`
- `Config.nodeUrl`, `nodeToken` and `studioAddress` are only there when `Config.payments` is `on`
- `/api/me` carries the state of the head, and the UI no longer asks `/healthz`: copy `src/` together with `server/`
- A turn of a versus race is given back with `grants.returnTurn`, so that a free one stays free
- `npm run deploy` in a game created with 0.1.1 or older takes more than `server/`. Also copy `src/match/` and `src/platform/`, bring the new entries of `src/text.ts` and `src/styles.css` into yours, take `tsconfig.json` and `wrangler.jsonc` (set its `name` to your game's slug), and the scripts and dependencies of `package.json`, then run `npm install`. Moving your game into a new one is simpler: [the deploy guide](https://github.com/Vtechcom/hydraone-game-devkit/blob/main/skills/hydraone-game/references/deploy.md#1-check-the-game)

## 0.1.1

Follows Hexcore 2.1.0.

- `hydraone head up` installs Hexcore 2.1.0. A project whose head was made with 0.1.0 keeps it: the first `head up`, `dev` or `test` updates the devkit's own Hexcore, with its heads, keys and tokens
- The hints of `hydraone head connect` name "Connect your app"
- `hydraone doctor` says how to upgrade your own Hexcore 2.0.0, which still works

## 0.1.0

First release. Cardano preprod and test ADA only.

- `hydraone create` copies the game template: Neon Racer Arena, a night racer that sells turns and coins, with a coin shop, bots, and versus races for 2 to 4 players
- `hydraone head connect` uses a Hydra Head you opened in your own Hexcore; `hydraone head up` runs one by itself, for CI
- `hydraone dev` starts the game and a local page that stands in for HydraOne, with test wallets and test ADA
- `hydraone test` plays the purchase flow on the head and checks every amount
- `hydraone doctor` and `hydraone wallet`

Not in this release: deposits and withdrawals on preprod, collecting revenue, deployment checks and publishing to HydraOne.
