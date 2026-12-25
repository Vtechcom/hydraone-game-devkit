# The user's first Hydra Head

The user does every step, in their own terminal and browser. For each one: say what it is for, give the command or the button, say what they will see, and wait. Give one action per line, in plain words. Explain the ideas as they come up, with [hydra-basics.md](hydra-basics.md).

The button names below are those of the English Hexcore 2.2.2. The UI also has Vietnamese: it follows the browser's language, and the button at the top right switches.

Skip what is already there: a Hexcore that is set up, a head that is open.

Before the first step, say both names in plain words, for example: "**Cardano** is a public blockchain, a shared ledger that no single company runs. A **Hydra Head** is a fast, temporary ledger beside it, and yours runs only on this computer."

## 1. Install Hexcore

Hexcore is a control panel, in the browser, that runs Hydra Heads on their computer.

You can run `hexcore --version` yourself to see whether it is there. The first line is the version.

- `2.1.0` or newer 2.x: go to step 2. If it is newer than 2.2.2, say that a button may differ from these steps.
- `2.0.0`: it works. [Offer the upgrade](#upgrade-from-200).
- Older: **ask before anything.** Installing replaces it, and heads they already have change at their next start. If one of their heads is on a real network, they read "Upgrading from a beta" in the [Hexcore README](https://www.npmjs.com/package/@vtechcom/hexcore) first.
- Not found: the user runs

  ```sh
  npm install --global @vtechcom/hexcore@2.2.2
  ```

  and sees npm report the packages it added. For `EACCES`, use nvm or fnm, not `sudo`.

### Upgrade from 2.0.0

A newer version has fewer steps and a button that leads to the token. The upgrade **keeps their heads, keys and access tokens**, and does not touch head containers that are running. If they want it:

1. Stop Hexcore: Ctrl+C in its terminal (`hexcore stop` if it runs in the background).
2. `npm install --global @vtechcom/hexcore@2.2.2`
3. Start it again (step 2).

If they keep 2.0.0, three steps differ. Step 4: they choose **Single machine**, Nodes `1` and Chain backend `Offline`. Step 5: the page does not show the amount; they press **Console** and click the line **Greetings** (`lovelace: 20000000000`, where 1 ADA is 1,000,000 lovelace). Step 6: the token is under **Console**, the **Connect** tab.

## 2. Start it

In a new terminal window, which stays open:

```sh
hexcore start --host 127.0.0.1
```

`--host 127.0.0.1` lets only this computer reach it; without it, the whole network can.

They see a list of checks and, the first time, "Hexcore is not configured yet. Open this link to finish setup:" with a link. **That output holds secrets** (a one-time setup token and a generated password): none of it goes into the chat, not even one line. If something is wrong, ask only for the name of the check that failed, typed by them, such as "Docker", and run `hydraone doctor` yourself: it looks at Docker, the ports and Hexcore and prints no secret.

Port 4000 taken: add `--port 4001`, and use that port below.

## 3. Set it up

Only the first time. They open the link the terminal prints, which starts `http://localhost:4000/setup?token=`. Typing the address without it only shows "Setup link required".

| Field | Choose |
| --- | --- |
| Cardano network | `preprod — the usual testnet` (already chosen) |
| How should heads reach the chain? | **Offline** |
| Admin username | `admin` |
| Password | Their own, typed again under **Confirm password**, or blank: Hexcore makes one and shows it **once**, so they save it |

1. Press **Finish setup**.
2. Press **Sign in**, and sign in with the password from this page, not one printed in the terminal before.

Already set up: there is no link. They open <http://localhost:4000> and sign in. Forgotten password: they run `hexcore password --generate`, then stop Hexcore (Ctrl+C) and start it again.

## 4. Create a head and start it

1. Press **New Head**.
2. Name: `my-game`. Leave everything else: **Purpose** is already **Try it on this machine**, a head with no blockchain behind it.
3. Press **Create head**.
4. Press **Start** on its card.

A panel shows the steps. The first time, it downloads the official hydra-node image, `ghcr.io/cardano-scaling/hydra-node`, which takes a while. It ends with "my-game is ready".

5. Press **Close**.

The card says "Head is open".

## 5. Look around

1. Click the head's name.

Its page shows **Running** and **Open**, and a panel at the top that says what to do next. Under **Live state** they read "20,000 ADA in the snapshot": the test money this head starts with.

Explain the words beside it: a **UTxO** is one separate piece of money, like a banknote, and a **snapshot** is the head's current state, signed by its node. So "1 UTxO" means the money is in one piece; it is not the amount.

**Console**, at the top right, shows the node's live messages, like the WebSocket frames in a browser's developer tools. Tell them not to press **Send** there: it sends commands to the node.

The main session now asks about the game and creates it. Come back here once the game's folder exists.

## 6. Connect the game

An access token is the API key of this head. It is shown once, so have the terminal ready first.

1. In a terminal, in the game's folder, they run:

   ```sh
   hydraone head connect
   ```

   It asks them to paste the WebSocket URL of their head; what they paste is not shown.
2. In Hexcore, on the head's page, press **Connect your app**.
3. Leave **What the token can do** on **Full access**, and press **Create token**.
4. Press the copy button beside the address under **WebSocket URL** (**Copy URL with token**). Take it from this panel: the address under **Head settings** on the page has no token.
5. Paste into the terminal and press Enter.

They see "Connected to head … It is open and offline, so it holds test money only: 20000 ADA." and where the connection was saved.

The token never goes into the chat. If it did, they open **Tokens** in that tab, press **Revoke** and create another.

`head connect` takes only an open, offline head on this computer. It saves the connection in the game's `.hydraone/`, which you do not read, and reads the node's key from their Hexcore folder, `~/.hexcore`, to send test ADA to the test wallets. If their Hexcore keeps its files elsewhere (`HEXCORE_HOME`): `hydraone head connect --hexcore-home <folder>`.

The head stays theirs: `hydraone head up`, `down` and `reset` change nothing on it and say what to do. To stop it they press **Stop** in Hexcore; to start over, **Stop**, **Reset**, then **Start**.

## Later sessions

After a restart of the computer, or when a command cannot reach the head:

1. `hexcore start --host 127.0.0.1` in its own terminal, then <http://localhost:4000>.
2. If the head is not **Running**, open it and press **Start**.

To finish for the day: **Stop** the head in Hexcore, then Ctrl+C in Hexcore's terminal. Ctrl+C alone leaves the head's container running.
