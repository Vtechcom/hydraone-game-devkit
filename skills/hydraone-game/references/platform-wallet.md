# The wallet and the HydraOne SDK

The game runs in a frame of HydraOne (or of the dev host) and never holds a key. It asks the page around it to sign, with `@hydraone-sdk/core` 0.3.0. The template already does this in `src/platform/wallet.ts`; read it before you write wallet code, and leave it as it is.

## Which wallet players use

**Players pay with HydraOne's embedded wallet, signed in with email.** Browser extension wallets such as Eternl refuse a transaction whose inputs are not among the wallet's own L1 UTxOs, and funds inside a head are exactly that. So an extension can sign a sign-in message, but not a payment in the head.

- Say so to the game maker, and never tell anyone to pay with an extension wallet.
- Signing in only needs `signData`, so an extension wallet can open a demo where nothing is sold (`PAYMENTS=off`). The server takes a signature by the payment key of the address, and says so when a wallet signed with another key, such as its stake key.
- On the user's computer the dev host's test wallets stand in for the embedded wallet.
- The template says on its sign-in screen that buying needs HydraOne's own wallet, and repeats it when a payment cannot be signed.

## What the template calls

| Call | Use |
| --- | --- |
| `new WalletBridgeClient({ hostOrigin, handshakeTimeoutMs })`, `client.init()` | Connect to the host. The allowed origins come from the server's `HOST_ORIGINS`, through `GET /api/catalog` |
| `client.getNetworkId()` | Must be `0` (testnet) |
| `client.getChangeAddress()` | The player's identity, and the address that holds their funds in the head |
| `client.signData(address, payloadHex)` | CIP-8 signature `{ signature, key }`, for sign-in |
| `client.signTx(txCbor, { partialSign: true, mergeWitnesses: true })` | The signed transaction. The body is not re-serialised, so the `txId` does not change |
| `client.on('ACCOUNT_CHANGED' \| 'NETWORK_CHANGED' \| 'WALLET_DISCONNECTED', ...)` | The wallet changed: sign out. The same account on preprod announced again changes nothing |
| `client.destroy()` | Release the connection |

`client.submitTx` sends to **L1**. It is never used for a payment in the head: the game server sends those. The template does not ask for that permission.

**A wallet that comes late.** HydraOne may take some seconds to restore the player's wallet when the game opens, and until then the calls fail with `ERR_WALLET_NOT_CONNECTED`. The template waits, asks again and listens for `ACCOUNT_CHANGED`; after 10 seconds it says "No wallet connected" and still goes on by itself once the wallet is there. To try this on the user's computer, open the dev host as `http://localhost:4400/?wallet-after=8`: the test wallet then arrives 8 seconds after the game is loaded.

SDK errors are `HydraBridgeError` with a `code`, for example `ERR_NOT_IN_IFRAME` (opened outside a host), `ERR_TIMEOUT`, `ERR_USER_REJECTED`, `ERR_WALLET_NOT_CONNECTED` and `ERR_UNTRUSTED_ORIGIN`.

## Permissions and framing

`hydraone.json` declares what the game asks the host for: `walletPermissions` (`getAddress`, `getNetwork`, `signData`, `signTx`), the frame's `sandbox` and `allow`, and its `layout`. Do not add permissions without asking the user. The server answers with `Content-Security-Policy: frame-ancestors <HOST_ORIGINS>`, so only those pages can frame the game.

## Storing data

The template keeps the sign-in token in memory and nothing else in the browser. Turns, coins and items live on the server: never trust browser storage for them, and never put a key or mnemonic there.

For conveniences of the game itself, such as "sound off", use the SDK's storage. It works from `src/game/` without the wallet:

```ts
import { buildStorageKey, SafeLocalStorageAdapter } from '@hydraone-sdk/core';

const storage = new SafeLocalStorageAdapter(); // falls back to memory when the browser blocks storage
const key = buildStorageKey('session', 'muted');
await storage.setItem(key, 'true');
await storage.getItem(key); // 'true' | null
```

Safari may partition or clear a framed page's storage. `HostStorageRelayAdapter` stores on the host's page instead, but it needs the client's transport, which means changing `src/platform/`: ask the user first.

Full reference: <https://developers.hydraone.app/llms.txt>.
