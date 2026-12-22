# Security

## Reporting a vulnerability

Report it privately through GitHub: [Report a vulnerability](https://github.com/Vtechcom/hydraone-game-devkit/security/advisories/new), also reachable from the **Security** tab of the repository. Please do not open a public issue for it.

Say which commit or version you used, what an attacker could do and how to reproduce it. Never send a real mnemonic, private key or token.

## Supported versions

Nothing has been released yet. Fixes are made on `main` only.

A game made with `hydraone create` holds its own copy of the template. A fix in the template does not reach games that already exist: their owners have to copy it over.

## What the devkit protects

- The template's server builds every payment and accepts back only that transaction. It credits turns and coins once, when the head has confirmed the transaction, and never on the browser's word.
- A player's key stays in the player's wallet. The studio's key is not on the game server, which knows only the address that receives payments.
- The template's server limits how often one wallet, or one address while signing in, may call it. In production it refuses to start with a weak `SESSION_SECRET` or with host origins that are not exact `https` origins. These limits are no protection against a flood of traffic.
- Test wallet keys, node tokens and the sign-in secret are written to `.hydraone/`, readable only by your user (macOS and Linux), and git ignores that folder. The CLI prints addresses, not keys.
- The dev host and the devkit's Hexcore listen on `127.0.0.1` only, and the dev host refuses requests that come from other pages. `hydraone dev` and `hydraone test` make the game listen on `127.0.0.1` only as well.
- Preprod only: the CLI and the template refuse mainnet addresses, and the dev host will not sign with a mainnet wallet.

## What it does not protect

- **Test keys are plain files on disk.** Anyone who can read your files or run code as you can use them. Use test ADA only, and never give the devkit the mnemonic of a wallet that holds real funds.
- **Not for real money.** This is early software made for preprod. It has not been designed for mainnet.
- **The operator of a one-node head can cheat.** While the node runs unmodified software, the ledger demands the player's signature on every spend. Whoever holds the node's Hydra key could run changed software, sign a snapshot of their own and close the head with it. Players have to trust the operator.
- **A node access token can send any command,** `Close` included. Treat it as a secret of the server.
- **A game started another way listens on every network interface** unless `HOST` is set: `npm run dev` or `npm run start` by hand, or the Docker image. Others on the same network can then open it.
- **A game created before `hydraone dev` bound the game to `127.0.0.1` keeps its old server** and listens on every interface under `dev` too. Do not run it on a network you do not trust, or copy the newer `server/config.ts` and `server/index.ts` into it.
- **The score and coins of a single-player run come from the browser.** A player can forge them; the server caps the coins of a run. Versus races are decided by the server.
- **A coding agent runs commands with your permissions.** The limits written in the skill are instructions to the agent, not a sandbox. Look at what it asks to run.
