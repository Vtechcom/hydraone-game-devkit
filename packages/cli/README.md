# @hydraone-sdk/cli

The `hydraone` command line tool of the [HydraOne Game Devkit](https://github.com/Vtechcom/hydraone-game-devkit): make a game that sells turns for test ADA through a Cardano Hydra Head, and play it on your own computer.

It is made to be used by a coding agent together with the devkit's skill. [Start there](https://github.com/Vtechcom/hydraone-game-devkit#make-a-game-with-your-agent) if you want an agent to build the game for you.

## Install

Needs Node.js 22.14 or newer (or 24) and Docker.

```sh
npm install --global @hydraone-sdk/cli
hydraone doctor
```

## Use

First open a Hydra Head in [Hexcore](https://www.npmjs.com/package/@vtechcom/hexcore): [the steps](https://github.com/Vtechcom/hydraone-game-devkit#your-own-hydra-head). Then:

```sh
hydraone create neon-racer
cd neon-racer
hydraone head connect   # asks for the address of your head; --clipboard takes what you copied
hydraone dev            # prints the URL to play on
```

| Command | What it does |
| --- | --- |
| `create` | Copies a game template and installs its packages |
| `doctor` | Checks Node.js, Docker, ports and memory; the deposit service when `BATCHER_URL` is set; and fees in a configured head |
| `head` | Connects the project to your head, or runs one by itself (`head up`) |
| `wallet` | Creates test wallets and shows their balances |
| `dev` | Runs the game in a local page that stands in for HydraOne, with a stand-in for deposit and withdraw |
| `test` | Plays the purchase flow and checks every amount |

`hydraone <command> --help` explains each one.

## Two templates

| Template | The game |
| --- | --- |
| `payment` (default) | Sells turns and coins. Every sale is your studio's |
| `prizes` | The same game, whose versus winners are paid in test ADA: `hydraone create neon-racer --template prizes` |

With `prizes`, your studio still earns from every run sold:

| Players pay for | Your studio gets |
| --- | --- |
| Coin packs | **100%** |
| Single runs | **100%** |
| Versus runs | **10%**, with a run at 1 test ADA; you set it with `economy.prizePerDriverLovelace` in `hydraone.json` |

It reaches your studio's wallet by itself. Laws on prize money differ by region, and checking them is up to you.

Early development: Cardano preprod and test ADA only, not audited, and going live in the HydraOne marketplace needs HydraOne's approval. Tried on macOS; Linux runs in CI only; Windows has not been tried.

[Apache-2.0](LICENSE) · [Changelog](CHANGELOG.md) · [Security](https://github.com/Vtechcom/hydraone-game-devkit/blob/main/SECURITY.md)
