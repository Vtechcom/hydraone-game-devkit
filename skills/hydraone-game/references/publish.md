# Getting the game onto HydraOne

## Where things stand

A game made today runs on the user's computer, can be put on the Internet as a demo where nothing is sold ([deploy.md](deploy.md)), and can then sell for test ADA on preprod through HydraOne's shared Hydra head ([shared-head.md](shared-head.md)).

What is not there:

- **mainnet**: preprod and test ADA only, and none of it is audited;
- **going live in the marketplace** needs HydraOne's approval (**Submit for review** in the portal: [release.md](release.md));
- **a preview inside HydraOne** before that approval;
- `hydraone check`, `hydraone publish` and `hydraone status`, and portal API keys.

Say this to the user plainly before they pay for a server or a domain. Do not describe any of it as working. Say that the game is online only after its address has answered, and that it is on HydraOne only after its page there shows it.

Two more things to tell them now, because they shape the game:

- Players need HydraOne's embedded wallet, signed in with email, to deposit and pay: [platform-wallet.md](platform-wallet.md).
- A player pays a fee to deposit, and whoever runs the deposit service pays the L1 fees of moving deposits into the head: [payments.md](payments.md).

## What the user can do today

1. **Register a studio** in the Developer Portal, <https://developers-portal-beta.hydraone.app>: sign in with a Cardano wallet, register and wait for HydraOne's approval. Only the user does this. An older address, `developers-beta.hydraone.app`, that some pages still link to, does not work.
2. **Read the requirements** in <https://developers.hydraone.app/guides/publish-your-app>: `https` on port 443, a real domain that is not under `hydraone.app`, the page answers 200 without a redirect and allows the marketplace to frame it.
3. **Put the game online as a demo**, on Cloudflare's free plan: [deploy.md](deploy.md). A domain of their own is section 7 there.
4. **Send it to HydraOne** as a release, and later versions of it: [release.md](release.md).
5. **Let players deposit and pay**, through HydraOne's shared head: [shared-head.md](shared-head.md).

## The icon, the banner and the token

- **Icon and banner.** A release names two pictures on the game's own address: the game serves `public/icon.png` and `public/banner.png` as `/icon.png` and `/banner.png`, and `hydraone.json` names them in `listing`. The template's pictures show its own race. **The maker replaces them with their own**, keeping the names: a webp, png or jpeg of at most 1 MB, recommended 512x512 and 1200x630.
- **Verification token.** The portal gives it when the game's address is added. It is published at `/.well-known/hydraone-verify.txt`, so it is not a secret: on Cloudflare it is the `HYDRAONE_VERIFY_TOKEN` variable in `vars` of `wrangler.jsonc`, not `wrangler secret put`. It stays set.

`hydraone dev` and `hydraone test` warn about what in `hydraone.json` the portal would refuse.

## A server of your own

Only for a user who already has a server, or asks to use one. It takes more than [deploy.md](deploy.md): they run the server, its HTTPS and its backups.

**Build the server image** in the game's folder: `docker build -t <name> .`. The template's Dockerfile serves the game, its API and `/.well-known/` from one process.

### Running that image

The server stops at startup when a required variable is missing. The same variables are set on Cloudflare, in `wrangler.jsonc` and as secrets; `npm run deploy` takes care of what the demo needs.

| Variable | Meaning |
| --- | --- |
| `PAYMENTS` | Leave it unset to sell packs. `off` runs the game without a head: `HYDRA_NODE_URL`, `HYDRA_NODE_TOKEN` and `STUDIO_ADDRESS` are not needed, nothing is sold, and each signed-in player gets `economy.demoTurnsPerDay` free runs a day (10, counted per UTC day). Any other value stops the server |
| `HYDRA_NODE_URL`, `HYDRA_NODE_TOKEN` | The head's node, see [self-host-hexcore.md](self-host-hexcore.md) |
| `STUDIO_ADDRESS` | Preprod payment address (`addr_test1…`, not a stake address) that receives the payments. Not the node's own address |
| `BATCHER_URL` | The `https` address of the head's deposit service: HydraOne's from the portal, or your own. With it the game shows Deposit and Withdraw, and its page may connect only to the game and that origin. Empty: neither |
| `HOST_ORIGINS` | Pages that may frame the game, comma separated, for the beta `https://beta.hydraone.app`. The image runs in production mode: exact `https` origins only, no wildcard, no `localhost` |
| `SESSION_SECRET` | A random value of at least 32 characters, such as the output of `openssl rand -hex 32`. The user puts it in the host's settings, not in the chat |
| `PUBLIC_ORIGIN` | The game's own address, such as `https://game.example.com`. The sign-in message shows it to the player |
| `CLIENT_IP_HEADER` | The header the proxy writes the player's address in, such as `X-Real-IP` (optional). Set it only for a header the proxy replaces on every request; without it, all players behind the proxy share one sign-in limit |
| `HYDRAONE_VERIFY_TOKEN` | The portal's token for verifying the origin (optional). Published at `/.well-known/hydraone-verify.txt`, so not a secret. Leave it set once the origin is verified |
| `DATA_DIR`, `PORT` | `/data` and `3000` in the image |

A proxy in front of the server must pass the `Host` header through: versus play accepts only a page of the same host.

The host needs one process that stays on and a disk for `/data` that survives a new deploy. A host that sleeps without traffic can miss the portal's check. Let the user choose the host, and ask before deploying.

Once the game is up over HTTPS, on Cloudflare or on their own server, `GET /healthz` answers, and shows the head when payments are on; the portal can verify the origin from `/.well-known/hydraone-verify.txt`. **Submit for review** is the maker's own decision: [release.md](release.md#5-submit-it).
