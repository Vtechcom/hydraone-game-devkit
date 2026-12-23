# Changelog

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
