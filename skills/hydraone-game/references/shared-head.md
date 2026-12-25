# Connecting a deployed game to HydraOne's shared Hydra head

For a game that is online as a demo ([deploy.md](deploy.md)) and should now sell for test ADA. HydraOne runs a Hydra head on preprod and a deposit service for registered studios. Players move test ADA from their Cardano wallet into the head (**Deposit**), buy in the game, and take what is left back (**Withdraw**). No server of your own is needed.

The user does the steps in their browser and terminal. For each one: say what it is for, give the command or the button, say what they will see, and wait. **`HYDRA_NODE_TOKEN` never goes into the chat, a file or a command of yours.** The portal gives a prompt that looks like this; it carries the two addresses, not the token:

```text
Use the hydraone-game skill to connect this game to HydraOne's shared Hydra head: HYDRA_NODE_URL=..., BATCHER_URL=.... I will put HYDRA_NODE_TOKEN into the server's secrets myself; do not ask for it in chat or write it into code.
```

## Tell them first

- **Test ADA on preprod only.** No mainnet, and none of this is audited.
- **The head is shared.** Other studios see its transactions. HydraOne operates it and could close it; balances then go back to their owners' addresses on Cardano. A game's token can read the head and send transactions in it, nothing else.
- **Players use HydraOne's own wallet** to deposit and to pay.
- **The free runs of the demo end** when sales are on. Players keep their data.
- **What it costs a player, currently:** a deposit fee of 1.5 ADA, 3 to 500 ADA a deposit, about 5 minutes. A withdrawal has no fee, takes about 1 to 3 minutes, and a wallet can make 10 a day. Besides the amount, the wallet needs the fee and about 2.5 ADA more. Whoever runs the service sets these; the game shows the fee and the wait before anything is signed.
- **Going live in the marketplace** still needs HydraOne's approval (**Submit for review** in the portal).

## Before you start

1. The game is online: `npm run deploy` ended with its address ([deploy.md](deploy.md)). The token is stored on that Worker, so it has to exist first.
2. HydraOne has approved their studio.
3. The game is new enough: `wrangler.jsonc` has a `BATCHER_URL` in `vars`, and `src/platform/money/` is there. If not, it was made with CLI 0.3.0 or older: bring it up to date first, as the [changelog of 0.4.0](https://github.com/Vtechcom/hydraone-game-devkit/blob/main/packages/cli/CHANGELOG.md) lists, taking the files from a game you create beside it with `hydraone create <folder> --name <slug>`. Ask before you change their files.

## 1. The game has a verified origin and a release (user, in the portal)

A deposit is accepted only from the game's verified address, and only for a game with a release; a draft is enough. Do sections 2 to 4 of [hydraone-preview.md](hydraone-preview.md) if they are not done yet. The verified origin has to be the address the game is served at, `PUBLIC_ORIGIN` in `wrangler.jsonc`.

## 2. Turn the head on (user, in the portal)

1. Open <https://developers-portal-beta.hydraone.app>, sign in with the wallet of the studio, open the studio's page **Hydra head** and press **Use HydraOne's Hydra head**.
2. It shows `HYDRA_NODE_URL`, `BATCHER_URL` and `HYDRA_NODE_TOKEN`. **The token is shown once** (it can be replaced): they keep it in their password manager until step 4. You need only the two addresses.
3. On the same page, they switch on **Allow deposits and withdrawals** for the game.

## 3. Write the settings (you)

In `wrangler.jsonc`, in `vars`:

```jsonc
"PAYMENTS": "",
"HYDRA_NODE_URL": "<from the portal>",
"BATCHER_URL": "<from the portal>",
"STUDIO_ADDRESS": "<their preprod address>",
```

Leave `PUBLIC_ORIGIN`, `HOST_ORIGINS` and `HYDRAONE_VERIFY_TOKEN` as they are. Ask for `STUDIO_ADDRESS`: a preprod address (`addr_test1…`) of the studio's HydraOne wallet, where the money of sales goes. An address only, never a recovery phrase or key.

The token goes in no file: not in `wrangler.jsonc`, and not in a `.env` file, which a deployment does not read.

## 4. Store the token (user)

In the game's folder, in their own terminal:

```sh
npx wrangler@4.176.2 secret put HYDRA_NODE_TOKEN
```

They paste the token at the question and press Enter. Do not run this for them. If the token reaches the chat, tell them to replace it in the portal and put the new one.

## 5. Deploy (user)

`npm run deploy`, as before. Before `Put it online?` the summary must say:

```text
Selling:  ON (test ADA through your Hydra head)
Deposits: through <BATCHER_URL>
```

`Selling:  off` means `PAYMENTS` is still `"off"`: they answer `n`, you fix the file, they run it again. If it stops with `Not deployed.`, the message says what is missing.

## 6. Check

1. Open the game's address, which connects it to the head, then `<address>/healthz`. It shows `"payments":"on"`, `"node":{"connected":true}` and `"head":{"status":"Open",…}`. `"sleeping":true` means nobody has opened the game yet.
2. In the game's folder, `hydraone doctor` checks that the deposit service serves the head of the game.
3. In the preview of the draft release ([hydraone-preview.md](hydraone-preview.md#5-open-the-preview)), signed in with HydraOne's wallet: press the balance, **Deposit** 3 ADA or more, sign, wait about 5 minutes, buy a pack, then **Withdraw**.

**Say that players can pay only after somebody has done step 3.**

## When a deposit or withdrawal is refused or late

| What the player reads | What it means and what to do |
| --- | --- |
| "Deposits are not available for this game right now." | The switch **Allow deposits and withdrawals** is off, the origin is not verified, the game has no release, or the page is served from another address than the verified one. Fix it in the portal |
| "The deposit service is paused." | HydraOne, or whoever runs the service, has paused it. Try again later |
| "The deposit service serves another head than this game" | `HYDRA_NODE_URL` and `BATCHER_URL` do not belong together: copy both from the portal again and deploy |
| "uses another contract than this game knows" | The game's copy of the template is older than the service: update `src/platform/money/` from a newer template |
| "nothing was signed" | The page refused the service's transaction. Do not work around it: pass the whole sentence on to whoever runs the service |
| "The game cannot reach the Hydra head" | Open `<address>/healthz`. If the node is not connected, the token may be wrong or replaced: step 4 again |
| A message about the balance of the wallet | The wallet needs the amount, the fee and about 2.5 ADA more |
| "Too many requests" or a limit of withdrawals a day | Wait, or try tomorrow |
| A deposit still waiting after some minutes | It stays listed after a reload, and nothing is lost. If it is not moved in time (currently after an hour), **Take it back** returns it with its fee |
| "The head did not take it in time" | The service pays it back with its fee. Nothing to do |

## The money of sales

Sales stay in the head, at `STUDIO_ADDRESS`. The game's balance and **Withdraw** work for the wallet that is signed in, so signing in with the wallet whose address is `STUDIO_ADDRESS` shows that money, to be withdrawn like any balance. `hydraone revenue` does not exist.

## A head and a service of your own

A studio can run its own head ([self-host-hexcore.md](self-host-hexcore.md)) and its own deposit service, [hydraone-deposit-batcher](https://github.com/Vtechcom/hydraone-deposit-batcher), and give the game their addresses instead.
