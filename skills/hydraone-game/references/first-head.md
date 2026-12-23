# The user's first Hydra Head

The user does every step, in their own terminal and browser. For each one: say what it is for, give the command or the buttons, say what they will see, and wait. Explain the ideas as they come up, with [hydra-basics.md](hydra-basics.md).

The button names below are those of the English Hexcore 2.0.0. The UI also has Vietnamese: it follows the browser's language, and the button at the top right switches.

Skip what is already there: a Hexcore that is set up, a head that is open.

Before the first step, say both names in plain words, for example: "**Cardano** is a public blockchain, a shared ledger that no single company runs. A **Hydra Head** is a fast, temporary ledger beside it, and yours runs only on this computer."

## 1. Install Hexcore

Hexcore is a control panel, in the browser, that runs Hydra Heads on their computer.

You can run `hexcore --version` yourself to see whether it is there.

- `2.0.0`: go to step 2.
- Another version: **ask before anything.** Installing replaces it, and heads they already have take the defaults of 2.0.0 at their next start.
- Not found: the user runs

  ```sh
  npm install --global @vtechcom/hexcore@2.0.0
  ```

  and sees npm report the packages it added. For `EACCES`, use nvm or fnm, not `sudo`.

## 2. Start it

In a new terminal window, which stays open:

```sh
hexcore start --host 127.0.0.1
```

`--host 127.0.0.1` lets only this computer reach it; without it, the whole network can. Keep the word `start`: 2.0.0 refuses `hexcore --host 127.0.0.1`.

They see a list of checks and, the first time, "Hexcore is not configured yet. Open this link to finish setup:" with a link. **That output holds secrets** (a one-time setup token and a generated password): tell them not to paste it into the chat. If something is wrong, ask for the line of the failed check only.

Port 4000 taken: add `--port 4001`, and use that port below.

## 3. Set it up

On the first run they must open the link the terminal prints, which starts `http://localhost:4000/setup?token=`. Typing the address without it only shows "Setup link required".

| Field | Choose |
| --- | --- |
| Cardano network | `preprod — the usual testnet` (already chosen) |
| How should heads reach the chain? | **Offline** |
| Admin username | `admin` |
| Password | Their own, or blank: Hexcore makes one and shows it **once**, so they save it |

Then **Finish setup**, **Sign in**. The password to use is the one from this page, not one printed in the terminal before.

Already set up: there is no link. They open <http://localhost:4000> and sign in. Forgotten password: they run `hexcore password --generate`, then stop Hexcore (Ctrl+C) and start it again.

## 4. Create a head and start it

1. **New Head**.
2. **Single machine**; Name: `my-game`; Nodes: `1`; Chain backend: `Offline — no layer 1`. Leave the rest, including hydra-node `2.4.2`.
3. **Create head**, then **Start** on its card.

A box shows the steps. The first time, it downloads the official hydra-node image, `ghcr.io/cardano-scaling/hydra-node`, which takes a while. When it says "Ready", they press **Close**. The card says "Head is open".

## 5. Look around

1. Click the head's name. Its page shows **Running** and **Open**.
2. Under **Node**, press **Console**. These are the node's live messages, like the WebSocket frames in a browser's developer tools.
3. Click the line **Greetings**. `headStatus` is `"Open"`, and under `snapshotUtxo` there is one address with `lovelace: 20000000000`: **20,000 test ADA**, the money this head starts with.

Explain the two words they now see: a **UTxO** is one separate piece of money, like a banknote, and a **snapshot** is the head's current state, signed by its node. So `snapshotUtxo` lists the money in the head. The "snapshot UTxOs" number on the head's page counts those pieces; it is not the balance.

Tell them not to press **Send**: it sends commands to the node. On a head with a real ledger behind it, `Close` ends the head.

The main session now asks about the game and creates it. Come back here once the game's folder exists.

## 6. Connect the game

An access token is the API key of this head. It is shown once, so have the terminal ready first.

1. In a terminal, in the game's folder, they run:

   ```sh
   hydraone head connect
   ```

   It asks them to paste the WebSocket URL of their head; what they paste is not shown.
2. In Hexcore: **Console**, the **Connect** tab, **Create token**. They press the copy button beside the WebSocket URL (**Copy URL with token**), paste into the terminal and press Enter.

They see "Connected to head … It is open and offline, so it holds test money only: 20000 ADA." and where the connection was saved.

The token never goes into the chat. If it did, they open **Tokens** in that tab, **Revoke** it and create another.

`head connect` takes only an open, offline head on this computer. It saves the connection in the game's `.hydraone/`, which you do not read, and reads the node's key from their Hexcore folder, `~/.hexcore`, to send test ADA to the test wallets. If their Hexcore keeps its files elsewhere (`HEXCORE_HOME`): `hydraone head connect --hexcore-home <folder>`.

The head stays theirs: `hydraone head up`, `down` and `reset` change nothing on it and say what to do. To stop it they press **Stop** in Hexcore; to start over, **Stop**, **Reset**, then **Start**.

## Later sessions

After a restart of the computer, or when a command cannot reach the head:

1. `hexcore start --host 127.0.0.1` in its own terminal, then <http://localhost:4000>.
2. If the head is not **Running**, press **Start**.

To finish for the day: **Stop** the head in Hexcore, then Ctrl+C in Hexcore's terminal. Ctrl+C alone leaves the head's container running.
