# Seeing the deployed demo inside HydraOne

For a game that is online as a demo ([deploy.md](deploy.md)) and whose maker wants to see it inside HydraOne, with accounts, free runs, the shop and versus, **before any review**. They save a release in the Developer Portal as a draft and open it with a preview address.

The user does the steps in their own browser and terminal. For each one: say what it is for, give the command or the button, say what they will see, and wait. **Never ask for a password, seed phrase or key in the chat, and ask before each deployment.**

**About the sentences marked `<!-- to confirm -->`:** they describe screens of the Developer Portal and of HydraOne that have not been checked on the screen. Where a screen differs, the screen is right: ask the user to read you the names on it, and do not guess a button.

## Before they start

Tell them all of this first:

- **Do not press "Submit for review".** <!-- to confirm --> Nothing in this guide needs it. It is how a game goes live in the marketplace, after HydraOne's approval, and the maker decides when.
- **Only members of their studio can see the preview.** <!-- to confirm --> Sending the preview address to anyone else shows them nothing.
- **A demo sells nothing.** It runs with `PAYMENTS=off`: each signed-in player gets free runs every day, and the packs read "Not on sale yet". To sell, connect it first: [shared-head.md](shared-head.md).
- They need: the game online at an `https` address, a studio that HydraOne has approved, and the wallet of that studio. Signing in to the demo asks the wallet to sign a message, which moves no funds. A browser extension wallet such as Eternl or Lace can do that <!-- to confirm -->; it cannot pay in a head.

**A game made with CLI 0.2.0 or older** has no `public/icon.png`, no `HYDRAONE_VERIFY_TOKEN` in `wrangler.jsonc`, and shows "No wallet connected" when HydraOne is slow to restore the wallet. Say so. For the walk below, do this first (ask before changing their files): add `"HYDRAONE_VERIFY_TOKEN": ""` to the `vars` of `wrangler.jsonc`, and put their own pictures in `public/icon.png` (512x512) and `public/banner.png` (1200x630). The last point is only fixed in a newer template.

## 1. The game is online

`npm run deploy` has ended with `Your game is online:` and an address such as `https://my-game.<their-name>.workers.dev` ([deploy.md](deploy.md)). Write the address down: it is used in most steps below.

Open `<address>/icon.png` and `<address>/banner.png`. They see the two pictures of the game's card. The template's pictures show its own race: a maker replaces them with their own, in `public/` of the game, keeping the names, then deploys again. Each is a webp, png or jpeg of at most 1 MB.

## 2. Create the app in the portal

1. Open <https://developers-portal-beta.hydraone.app> and sign in with the wallet of the studio. <!-- to confirm --> Only the user does this.
2. On the overview of their Dev Studio, type the `slug` of `hydraone.json` into **New app (slug)** and press **Create app**. <!-- to confirm --> The portal calls a game an "app". <!-- to confirm -->
3. If it says the slug is taken or reserved, they choose another one and use that one in the portal and in the preview address. <!-- to confirm -->

## 3. Verify the address

The portal wants proof that the address is theirs: a file at the address that holds a token. It verifies one exact address, so if this is not the one they want to keep, [change it first](deploy.md#if-the-address-is-not-what-you-wanted).

1. In the portal, open **Origins** of the Dev Studio. <!-- to confirm --> Under **Add an origin**, type the game's address with `https://` and **nothing after the domain**, choose **File on your site** and press **Add origin**. <!-- to confirm -->
2. They see a **Verification token**, with a copy button. <!-- to confirm --> The token is not a secret: it is published at the address. They may paste it to you.
3. You put it into `wrangler.jsonc` in the game's folder:

   ```jsonc
   "HYDRAONE_VERIFY_TOKEN": "<the token>"
   ```

4. Ask, and the user runs `npm run deploy` again.
5. They open `<address>/.well-known/hydraone-verify.txt`. **They see the token and nothing else.** "404 Not Found" means the variable is empty or the deployment did not happen.
6. Back in the portal they press **Verify**. <!-- to confirm --> The origin shows as verified. <!-- to confirm --> If it fails, the portal says why <!-- to confirm -->; tries are limited to 10 an hour. <!-- to confirm -->

**Leave the token in `wrangler.jsonc`.** The portal looks at the file again every day. <!-- to confirm -->

## 4. Save a release as a draft

In the portal, open the app, then **Releases**, then **New release**. <!-- to confirm --> Read `hydraone.json` and give the user every value to type or tick. All names of the second column are what the portal calls the field. <!-- to confirm -->

| In `hydraone.json` | In the portal <!-- to confirm --> | What to type or tick |
| --- | --- | --- |
| `version` | **Version** | The same, such as `0.1.0` |
| (the address) | **Entry URL** | `<address>/` |
| | **Release notes** | Empty, or a line of their own |
| `listing.name.en` | **Name (English)** | The same, 1 to 40 characters |
| `listing.name.vi` | **Name (Vietnamese)** | The same, or empty |
| `listing.description.en` | **Description (English)** | The same, 1 to 300 characters, without `<` |
| `listing.description.vi` | **Description (Vietnamese)** | The same, or empty |
| `listing.tags` | **Tags (1–3)** | Tick them in the portal's list, such as **Arcade**. A tag that is not in the list cannot be typed: tick the closest ones |
| `listing.banner` | **Banner URL** | `<address>/banner.png` |
| `listing.icon` | **Icon URL** | `<address>/icon.png` |
| `sandbox` | **Iframe sandbox** | `allow-scripts` (always on) and `allow-same-origin` |
| `allow` | **Iframe features (allow)** | `fullscreen` |
| `walletPermissions` | **Wallet permissions (bridge)** | `getAddress`, `getNetwork`, `signData`, `signTx`. **The last two are not ticked at first.** Leave the others empty |
| `layout.aspect` | **Aspect ratio** | The same, such as `16:9` |
| `layout.minWidth` | **Minimum width (px)** | The same, such as `360` |
| `layout.mobile` | **Supports phones** | Ticked when `true` |

A game made before this template may list `getUtxos` in `walletPermissions`: the template never uses it, so it need not be ticked.

Then press **Create release**. <!-- to confirm --> This saves a **draft**. <!-- to confirm --> Later changes are saved with **Save**. <!-- to confirm --> **They do not press "Submit for review".** <!-- to confirm -->

**The release id** is needed for the preview. It is likely the last part of the address bar on the page of the release, after `/releases/`. <!-- to confirm -->

## 5. Open the preview

1. Open <https://beta.hydraone.app> and sign in **with the same wallet as in the portal**. <!-- to confirm -->
2. Open `https://beta.hydraone.app/games/<slug>?preview=<releaseId>`, with the slug of the portal and the release id of step 4. <!-- to confirm -->
3. They see the game inside HydraOne. <!-- to confirm --> First "Waiting for your wallet…" may show for some seconds while HydraOne restores the wallet; then the wallet may ask them to sign a message <!-- to confirm -->, and the lobby opens.

## 6. Play as a signed-in player

- **Race:** **Start race** uses one of the free runs of the day. The result and the coins are kept.
- **Shop:** spend coins on an item, then equip a skin in **Garage**. Coins come from racing, at most `maxCoinsPerRun` a race.
- **Versus:** **Versus**, then **Quick match** or **Create a room**. Bots fill the empty places, so one person can try it.
- **Packs:** **Get runs** shows the prices with "Not on sale yet". This is right for a demo.

Also try it on a phone <!-- to confirm -->: sign in to <https://beta.hydraone.app> there and open the same preview address.

## When it goes wrong

| What they see | Do |
| --- | --- |
| HydraOne says the preview is not theirs, or not found <!-- to confirm --> | They are signed in with another wallet than in the portal, or the slug or release id is wrong |
| The frame stays empty, or the browser says it refused to frame the page | `HOST_ORIGINS` in `wrangler.jsonc` must be `https://beta.hydraone.app`; deploy again |
| "HydraOne did not answer" | The same: check `HOST_ORIGINS` |
| "No wallet connected" | They are not signed in to HydraOne. Sign in; the game goes on by itself |
| "Wrong network" | The wallet must be on preprod |
| "Signed with another key" | Their wallet signed with another key than the payment key of the address. Use another wallet |
| "Game server unavailable" or "not set up" | Open `<address>/healthz`; read the log with `npx wrangler@4.176.2 tail` |

## When they are done

The draft can stay, or they delete it on its page <!-- to confirm -->. The token stays in `wrangler.jsonc` as long as the origin is verified. To take the game offline, see [deploy.md](deploy.md#8-take-it-offline).
