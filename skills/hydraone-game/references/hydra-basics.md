# Cardano and Hydra for web developers

Longer explanations to draw from. Give the user one idea at a time, when a step needs it, in their language. If they would rather see it in pictures, the small skill `learn-hydra` is a five-minute tour, in a session of its own: `npx skills add Vtechcom/hydraone-game-devkit --skill learn-hydra`.

| Idea | In everyday words | Where the web comparison stops |
| --- | --- | --- |
| **Cardano** (L1, "layer 1") | A public ledger that no single company runs. Like a shared database that everyone can read and nobody can quietly rewrite. It adds a block about every 20 seconds, and every transaction costs a fee | It is far slower than a database, which is why games use a head |
| **ADA**, **test ADA** | Cardano's currency; 1 ADA = 1,000,000 lovelace, like cents. **preprod** is a test network whose ADA is worth nothing, like a payment provider's test mode | |
| **Wallet** | A secret key that signs payments, and a public address made from it, like an account number. Signing is how a player says "I approve this" | Whoever holds the key can spend. On HydraOne, players use its built-in wallet and sign in with email |
| **Hydra Head** | A fast, temporary ledger beside Cardano, shared by the parties that run it. Money goes into it, moves inside it at once and without the L1 fee, and later goes back. Like a tab at a bar: many purchases, one settlement | It is not a second database you can edit: every payment still needs the owner's signature |
| **Node** (`hydra-node`) | The program that runs the head, one for each party. Here it is one Docker container, like a server process | |
| **Hexcore** | A control panel in the browser that creates, starts and watches nodes | It is a tool for running them, not part of the ledger |
| **UTxO** | The ledger keeps no balance field. It keeps separate pieces of money, like banknotes; a balance is their sum, and paying spends notes and gives change back | |
| **Snapshot** | The state of the head that its nodes have signed. A payment counts once it is in a confirmed snapshot, much as a write counts once the transaction is committed | |
| **Access token** | The API key of one head's node | It can send **any** command, closing the head included. It is not a crypto token or a coin |

## The head on their computer

- **Offline** means there is no Cardano behind it, like a local database with seed data. It starts with 20,000 test ADA at the node's own address, and nothing in it ever reaches preprod.
- It costs nothing: no L1, no fees.
- Test players get their money from that address: "Fund test ADA".

## What not to claim

- A head with **one node has one signer**. The ledger still demands the player's signature for every payment while the node runs unchanged software, but whoever holds the node's key could run changed software and sign a state of their own. **Players have to trust the operator.** Never call such a head trustless or as safe as Cardano.
- **A deposit and a withdrawal are L1 transactions**: they take a while and cost fees. A deposit service does both for the players: they pay a deposit fee, and a withdrawal has none. On preprod HydraOne runs one with a shared head ([shared-head.md](shared-head.md)); on your own computer `hydraone dev` stands in for it. Inside the head a transaction has a fee of 0 and mints or burns nothing, or the head cannot be paid out at the end.
- Nothing here runs on mainnet.
