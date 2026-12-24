# Payments

The game sells packs of turns and coins for ADA that the player holds in the head. The server code in `server/payments/` does this; **do not edit it**.

## The flow

1. **Sign-in.** The wallet signs a one-time message (CIP-8) that names the game and its web address: `PUBLIC_ORIGIN`, or on your own computer the address it was asked at. The server returns a Bearer token; there are no cookies.
2. **Order.** The server builds the L2 transaction (player to the studio's address) and records its `txId`.
3. **Signature.** The player signs. The server accepts only the same `txId`, adds only the player's witness and sends its own copy to the head.
4. **Credit.** On `SnapshotConfirmed` the server adds the turns or coins, once per `txId`.

An order goes `created` → `submitted` → `confirmed`. A `created` order becomes `expired` after 5 minutes; a `submitted` one can become `rejected`. An expired or rejected order whose transaction is confirmed later still becomes `confirmed` and is credited once.

A `submitted` order does not block its player for good: after 10 minutes with its funds gone and no known outcome, or once the head it was sent to has been replaced, the player can buy again. It stays `submitted` and is still credited if it turns out to be confirmed.

## Who pays the fees

A payment inside the head has no L1 fee, and the local head has no fees at all. Moving ADA between a wallet and a preprod head is paid for as [below](#deposit-and-withdraw).

## Deposit and withdraw

The game shows **Deposit** and **Withdraw** only when `BATCHER_URL` names a deposit service. The page calls the service from the browser and checks every transaction before the player signs it (`src/platform/money/`; **do not edit it**).

- **On the user's computer** `hydraone dev` runs a stand-in on the offline head: a player deposits, buys and withdraws with test ADA. The dev host page can pause it, slow it down and choose how a deposit ends. `hydraone test` does not cover it.
- **On preprod it is not open yet:** the contract has no final address, so the page signs nothing there, and HydraOne's own head and deposit service for studios are not open. Leave `BATCHER_URL` empty in a deployed game for now.
- **Who pays:** the player pays the deposit fee, shown apart from the amount before signing (1.5 ADA by default, set by whoever runs the service), and the network fee of their own deposit transaction. Whoever runs the service pays the L1 fees of moving deposits into the head. Withdrawals have no fee.
- **Limits:** at least 3 ADA go into the head, the smallest withdrawal is 1.6 ADA, and what stays in the head is nothing or at least 1 ADA. These are the stand-in's numbers; a service states its own. A deposit service also refuses a deposit that would leave less than 2 ADA in the wallet, which the stand-in does not check.
- **Trust:** the service never holds a player's key and cannot send a deposit elsewhere, and a deposit not moved in time can be taken back by the player, fee included. One that the head does not take is paid back together with its deposit fee, in one transaction the service sends. **A one-node head means trusting whoever runs it.**

## Who receives the money

Payments go to `STUDIO_ADDRESS`, a public preprod address (`addr_test1…`). On the user's computer `hydraone dev` sets it to the project's `revenue` test wallet, and `hydraone test` to a wallet it throws away, whatever the environment already says. The studio's own address is set where the server is deployed ([publish.md](publish.md)). It is only an address: never ask for a recovery phrase or a private key.

## Changing what is sold

Only `hydraone.json`:

```json
"payment": {
  "products": [
    { "id": "turns-5", "kind": "turns", "amount": 5, "priceLovelace": "2000000" },
    { "id": "coins-100", "kind": "coins", "amount": 100, "priceLovelace": "1000000" }
  ]
}
```

- `kind` is `turns` or `coins`. Keep at least one `turns` pack, or no run can be played and `hydraone test` fails.
- `amount` is a positive integer. `priceLovelace` is a **string** of at least `"1000000"` (1 ADA). Ids are unique.
- `economy.maxCoinsPerRun` (positive) caps the coins a run can earn; `economy.pvpWinnerCoins` is what the winner of a versus race gets on top; `economy.demoTurnsPerDay` (positive, 10 by default) is the free runs a player gets each day while the game runs with `PAYMENTS=off`; `economy.shop` lists items of kind `upgrade` or `skin` with `priceCoins`. The id `default` is reserved.

The server reads the file when it starts, so restart `hydraone dev`. Orders already made keep their old price. Then run `hydraone test`: it buys the packs at the new prices and checks the balances.

After paying, a player must have nothing left or at least 1 ADA left; otherwise the order fails with `REMAINDER_TOO_SMALL`. With the 10 ADA of one "Fund test ADA" click, a pack of 9.5 ADA cannot be bought.

## Rules the server keeps

Do not weaken them from outside either:

- The server builds the transaction and takes back only the transaction with the recorded `txId`.
- Credit happens on `SnapshotConfirmed`, not on `TxValid`, and never because the browser says so.
- A `txId` is credited once, across retries and restarts.
- The signed transaction is written to disk before it is sent, and unfinished orders are checked again at startup.
- A player has at most one open order.
- The node's token stays on the server. The studio's key is never on the server; it only knows `STUDIO_ADDRESS`, a testnet address.
- The server only sends `NewTx` and reads from the node.

## The game server's API

| Endpoint | Does |
| --- | --- |
| `POST /api/auth/challenge`, `POST /api/auth/verify` | Sign-in |
| `GET /api/catalog` | Packs, shop, coin limits, host origins (no sign-in) |
| `GET /api/me` | Balance, turns, coins, items, open order, unfinished run |
| `GET /api/coins` | The player's UTxOs in the head, to check a withdrawal. Only with `BATCHER_URL` |
| `POST /api/orders`, `POST /api/orders/:id/submit`, `GET /api/orders/:id` | Buy a pack |
| `POST /api/runs`, `POST /api/runs/:id/finish` | Spend a turn; report score and coins. A run that was started and not finished is resumed, from the start, without another turn |
| `POST /api/shop/:itemId/purchase`, `.../equip` | Coin shop |
| `GET /healthz` | Game version, node connection, head state |
| `GET /.well-known/hydraone-verify.txt` | `HYDRAONE_VERIFY_TOKEN`, for the portal |

Versus play uses a WebSocket on the same server. Errors are `{ "error": { "code", "message" } }`. Lovelace in JSON is always a string.

| Code | Meaning |
| --- | --- |
| `INSUFFICIENT_BALANCE`, `REMAINDER_TOO_SMALL`, `TOO_MANY_UTXOS` | The player cannot pay as things are; on the local head, "Fund test ADA" |
| `ORDER_EXPIRED` | Start the purchase again |
| `TX_MISMATCH`, `MISSING_SIGNATURE` | The submitted transaction is not the signed order |
| `NODE_UNAVAILABLE` | The server cannot reach the head: check `/healthz` and `hydraone head status` |
| `RATE_LIMITED` | Too many requests from one wallet or address: wait as long as `Retry-After` says |
| `PAYLOAD_TOO_LARGE` | The request body is over 64 KiB |
| `NO_TURNS`, `NOT_ENOUGH_COINS`, `ALREADY_OWNED` | Normal game states |

## Not built

Deposits and withdrawals on preprod, collecting the studio's revenue (`hydraone revenue`) and refunding a purchase do not exist yet. Do not write your own.
