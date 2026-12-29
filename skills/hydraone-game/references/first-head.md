# The user's first Hydra Head

**You run the commands, in the background**; the user opens no terminal. The browser part, steps 3 to 6, is yours too when they let you use their Chrome ([browser.md](browser.md)); otherwise it is theirs: give one action per line, in plain words, say what they will see, and wait. Either way say what each step is for, and explain the ideas as they come up, with [hydra-basics.md](hydra-basics.md): it is their head, and they should know what was made.

The button names below are those of the English Hexcore 2.2.2. The UI also has Vietnamese: it follows the browser's language, and the button at the top right switches.

Skip what is already there: a Hexcore that is set up, a head that is open.

Before the first step, say both names in plain words, for example: "**Cardano** is a public blockchain, a shared ledger that no single company runs. A **Hydra Head** is a fast, temporary ledger beside it, and yours runs only on this computer."

## 1. Install Hexcore

Hexcore is a control panel, in the browser, that runs Hydra Heads on their computer.

Run `hexcore --version` to see whether it is there. The first line is the version.

- `2.1.0` or newer 2.x: go to step 2. If it is newer than 2.2.2, say that a button may differ from these steps.
- `2.0.0`: it works. [Offer the upgrade](#upgrade-from-200).
- Older: **ask before anything.** Installing replaces it, and heads they already have change at their next start. If one of their heads is on a real network, they read "Upgrading from a beta" in the [Hexcore README](https://www.npmjs.com/package/@vtechcom/hexcore) first.
- Not found: ask, then run

  ```sh
  npm install --global @vtechcom/hexcore@2.2.2
  ```

  For `EACCES`, use nvm or fnm, not `sudo`.

### Upgrade from 2.0.0

A newer version has fewer steps and a button that leads to the token. The upgrade **keeps their heads, keys and access tokens**, and does not touch head containers that are running. If they want it:

1. Stop Hexcore: `hexcore stop`, or Ctrl+C in the terminal where the user started it.
2. `npm install --global @vtechcom/hexcore@2.2.2`
3. Start it again (step 2).

If they keep 2.0.0, three steps differ. Step 4: they choose **Single machine**, Nodes `1` and Chain backend `Offline`. Step 5: the page does not show the amount; they press **Console** and click the line **Greetings** (`lovelace: 20000000000`, where 1 ADA is 1,000,000 lovelace). Step 6: the token is under **Console**, the **Connect** tab.

## 2. Start it

`hexcore status` says whether it runs already. If not:

```sh
hexcore start --detach --host 127.0.0.1
```

It runs in the background, without a window, until `hexcore stop` or a restart of the computer. `--host 127.0.0.1` lets only this computer reach it; without it, the whole network can.

The first time, it prints a **Setup** link. The link works once and only on this computer: use it in step 3, and do not repeat it in the chat. **Do not read `hexcore logs`**, which can hold a password. If Hexcore does not start, run `hydraone doctor`: it looks at Docker, the ports and Hexcore and prints no secret.

Port 4000 taken: add `--port 4001`, and use that port below.

## 3. Set it up

Only the first time. Typing the address without the link's token only shows "Setup link required".

- **In their browser, you:** make the password first, without showing it, then open the link and fill in the form. Type the password into both fields as [browser.md](browser.md#a-secret-that-a-page-shows) says.

  ```sh
  node -e "process.stdout.write(require('node:crypto').randomBytes(18).toString('base64url'))" | hydraone secret save HEXCORE_PASSWORD
  ```

- **By hand:** open the link for them (`open "<link>"` on macOS, `start "" "<link>"` on Windows, `xdg-open "<link>"` on Linux), and they fill it in.

| Field | Choose |
| --- | --- |
| Cardano network | `preprod — the usual testnet` (already chosen) |
| How should heads reach the chain? | **Offline** |
| Admin username | `admin` |
| Password | The one you saved, or their own; again under **Confirm password**. Left blank, Hexcore makes one and shows it **once**, so they save it |

1. Press **Finish setup**.
2. Press **Sign in**, and sign in with that password.

Already set up: there is no link. Open <http://localhost:4000>; the user signs in, unless `hydraone secret list` shows `HEXCORE_PASSWORD`. Tell them once where it is: `.secrets/HEXCORE_PASSWORD` in this folder. Forgotten password: they run `hexcore password --generate` themselves, since it prints the new one, then you stop Hexcore and start it again.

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

Show the user this page, also when you did the clicking. Explain the words beside it: a **UTxO** is one separate piece of money, like a banknote, and a **snapshot** is the head's current state, signed by its node. So "1 UTxO" means the money is in one piece; it is not the amount.

**Console**, at the top right, shows the node's live messages, like the WebSocket frames in a browser's developer tools. Tell them not to press **Send** there: it sends commands to the node.

The main session now asks about the game and creates it. Come back here once the game's folder exists.

## 6. Connect the game

An access token is the API key of this head. It is shown once, and goes from the page to the game through the clipboard, without being shown to anyone.

1. In Hexcore, on the head's page, press **Connect your app**.
2. Leave **What the token can do** on **Full access**, and press **Create token**. In their browser, you: take no snapshot from here until step 4 ([browser.md](browser.md#a-secret-that-a-page-shows)).
3. Press the copy button beside the address under **WebSocket URL** (**Copy URL with token**). Take it from this panel: the address under **Head settings** on the page has no token.
4. In the game's folder, run

   ```sh
   hydraone head connect --clipboard
   ```

   By hand, the user does 1 to 3 and says when it is copied; then you run this at once. Without `--clipboard` the command asks for the address in a terminal, hidden: that is for a user who prefers it.

It answers "Connected to head … It is open and offline, so it holds test money only: 20000 ADA." and where the connection was saved.

The token never goes into the chat. If it did, they open **Tokens** in that tab, press **Revoke** and create another.

`head connect` takes only an open, offline head on this computer. It saves the connection in the game's `.hydraone/`, which you do not read, and reads the node's key from their Hexcore folder, `~/.hexcore`, to send test ADA to the test wallets. If their Hexcore keeps its files elsewhere (`HEXCORE_HOME`): `hydraone head connect --hexcore-home <folder>`.

The head stays theirs: `hydraone head up`, `down` and `reset` change nothing on it and say what to do. To stop it they press **Stop** in Hexcore; to start over, **Stop**, **Reset**, then **Start**.

## Later sessions

After a restart of the computer, or when a command cannot reach the head:

1. `hexcore status`; if it does not run, `hexcore start --detach --host 127.0.0.1`.
2. `hydraone head status`. If the head is not running, press **Start** on it at <http://localhost:4000>.

To finish for the day: **Stop** the head in Hexcore, then `hexcore stop`. `hexcore stop` alone leaves the head's container running.
