# Releasing the game on HydraOne

For a game that is online ([deploy.md](deploy.md)) and whose maker wants players to find it on HydraOne. A **release** is what HydraOne reviews: the address of the game, its pictures and texts, and what it may do. HydraOne approves it, and the game opens at `https://beta.hydraone.app/games/<slug>`.

The names below are those of the English Developer Portal, <https://developers-portal-beta.hydraone.app>, read on 2026-12-29. It also has Vietnamese. Where the screen differs, the screen is right.

**Who does it.** With the user's browser ([browser.md](browser.md)) you fill in everything, after they signed in. Without it, read `hydraone.json`, give them each value to type or tick, and wait. **Submit for review** and **Set live** you press only after they said yes to that very step.

## Tell them first

- **Nobody can see the game inside HydraOne before it is approved**, the maker included: the beta has no working preview. **View detail page** in the form and the links with `?preview=` do not help. Until then, `hydraone dev` stands in for HydraOne.
- **HydraOne reviews by hand.** They check that the game opens and signs in, that a round can be played, that the texts are appropriate and that the permissions are no wider than needed. Promise no date.
- **The first release is put live by HydraOne.** Later ones by the owner of the studio, with **Set live**.
- **A game may go live as a demo that sells nothing.** Selling can be switched on later without a new release: [shared-head.md](shared-head.md).
- They need a studio that HydraOne has approved and its wallet, which signs them in.

## 1. Before you open the portal

1. `npm run deploy` has ended with `Your game is online:`. This is the address you use, and it should be the one they want to keep.
2. `<address>/icon.png` and `<address>/banner.png` show the maker's own pictures, not those of the template: webp, png or jpeg, at most 1 MB, 512x512 and 1200x630. They are in `public/`.
3. Write the texts of the release into `GAME_LISTING.md` in the game's folder and let the user read them: name, short description, tags, and the detail page (section 4). Take them from `docs/master-specs/`, if it is there. The next release starts from this file. Say only what the game does today.

## 2. Create the app

On the overview of the Dev Studio, type the `slug` of `hydraone.json` into **New app (slug)** and press **Create app**. The portal calls a game an app. If the slug is taken or reserved, the user chooses another; put it into `hydraone.json` too.

## 3. Verify the address

The portal wants a file at the address that holds a token. It verifies one exact address: [change it first](deploy.md#if-the-address-is-not-what-you-wanted) if it is not the right one.

1. Open **Origins**. Under **Add an origin**, enter the address with `https://` and nothing after the domain, choose **File on your site** and press **Add origin**.
2. Copy the **Verification token**. It is not a secret: it is published at the address. Put it into `vars` of `wrangler.jsonc` as `"HYDRAONE_VERIFY_TOKEN": "<the token>"`.
3. Ask, then deploy again. `<address>/.well-known/hydraone-verify.txt` now shows the token and nothing else.
4. Press **Verify**. The origin reads **Verified**. At most 10 tries an hour.

Leave the token in `wrangler.jsonc`: HydraOne looks at the file again every day, and an origin that fails becomes **Lost**.

## 4. The first release

Open the app, **Releases**, **New release**. Fields marked * are required.

| Field | What goes in | From |
| --- | --- | --- |
| **Version** * | The same as in `hydraone.json`, such as `1.0.0`. At most 32 letters, digits, `.`, `+`, `-` | `version` |
| **Entry URL** * | `<address>/`, which has to answer 200 without a redirect | |
| **Release notes** | What this version is, for the reviewer | |
| **Name (English)** *, **Name (Vietnamese)** | 1 to 40 characters | `listing.name` |
| **Description (English)** *, **(Vietnamese)** | 1 to 300 characters, no `<` | `listing.description` |
| **Tags (1–3)** * | Tick the closest: Lottery, Arcade, Chance, Strategy, Provably Fair, Puzzle, Action, Card | `listing.tags` |
| **Banner URL** *, **Icon URL** * | `<address>/banner.png`, `<address>/icon.png` | `listing` |
| **Iframe sandbox** | `allow-scripts` (always on), `allow-same-origin` | `sandbox` |
| **Iframe features (allow)** | `fullscreen` | `allow` |
| **Wallet permissions (bridge)** | `getAddress`, `getNetwork`, `signData`, `signTx`. **The last two are off at first**, and without them nobody can sign in or pay. Leave the others off | `walletPermissions` |
| **Aspect ratio** *, **Minimum width (px)** * | Such as `16:9` and `360` | `layout` |
| **Supports phones** | On when `true` | `layout.mobile` |

An empty Vietnamese field shows the English text.

**Detail page**, in seven tabs, is what players read before they press Play. All of it is optional, except the wager of a game tagged Chance or Lottery. No links and no HTML in any text. Worth filling in:

| Tab | What goes in |
| --- | --- |
| **Images** | A hero image, 16:9 or wider, and up to 8 screenshots with captions of up to 80 characters. Each at most 1 MB, on the game's own address: put them in `public/listing/` and deploy first. You can take them from the running game |
| **Video** | A YouTube link |
| **Description** | Paragraphs of up to 500 characters and lists, up to 3,000 characters in all |
| **How to play** | Up to 6 steps of 160 characters, and up to 6 highlights of 80 |
| **Gameplay & wager** | **Players**, the length of a round in seconds. **This game takes bets** when players pay to win ADA: the template `prizes` does, with the price of one run as the smallest and largest bet |
| **Economy** | **Declare the economic model** when the game sells anything: what players pay, where it goes, what they can win and lose, the fees, in at most 1,500 characters, with the figures of `hydraone.json`. Say that it is test ADA on preprod. Then **What it costs to play**, **What a player can lose**, **NFTs** |
| **Languages & updates** | The languages of the screens, and **What's new**, up to 8 lines |

Press **Create release**. This saves a **Draft**, which can be changed and saved again with **Save**. If fields are refused, the page lists them.

## 5. Submit it

1. Show the user the finished form, in the browser or as a list, and ask: "Shall I send this version to HydraOne for review?" On yes, press **Submit for review**.
2. The portal checks the address by itself. What stops it:

   | Message | Do |
   | --- | --- |
   | URL must be on a verified origin | Section 3; every picture too |
   | Entry URL did not return HTTP 200 | Open the address; it may not redirect, so end it with `/` |
   | The app page blocks embedding | `HOST_ORIGINS` in `wrangler.jsonc` must be `https://beta.hydraone.app`; deploy again |
   | Chance and lottery games must declare their stakes | Tab **Gameplay & wager** |

   A warning, such as a picture that does not load, does not stop it, but fix it: the reviewer sees it.
3. It reads **Submitted**. One release at a time can wait. To change it, press **Withdraw**: it is a draft again.
4. **Rejected**: the page gives the reason. Change what it names, submit again with the same version.
5. **Approved**: the release is locked. The first one may wait for HydraOne to publish it.

Say that the game is on HydraOne only after `https://beta.hydraone.app/games/<slug>` shows it.

## 6. Try it once it is live

The user signs in at <https://beta.hydraone.app> with HydraOne's wallet (email) and opens the game:

- **Race:** one round; the result and the coins are kept.
- **Shop** and **Garage:** buy and equip an item with coins.
- **Versus:** **Quick match**; bots fill the empty places. With the template `prizes` and sales on, two people are needed.
- **Get runs:** "Not on sale yet" in a demo. With sales on: deposit, buy, withdraw, as in [shared-head.md](shared-head.md#5-check).

Once on a phone too.

## 7. The next version

**Does it need a release at all?** The release points at an address, and players get whatever is deployed there.

| Changed | Do |
| --- | --- |
| The game itself: play, look, prices, a fix | `npm run deploy`. Players have it at once, **without a review**. No release needed |
| What the release says: name, texts, pictures, tags, permissions, frame, the address, the economic model | A new release: an approved one cannot be changed |

A change of prices, prizes or fees needs both when the detail page names them.

1. **Raise `version` in `hydraone.json`**: the last number for a fix (`1.0.0` to `1.0.1`), the middle one for something new (`1.1.0`), the first one when the game becomes another. Each version is used once.
2. Test, ask, deploy.
3. In **Releases**, press **New release from the live one** (or **Copy as new version** beside another one). The page asks only for **Version** and **Release notes**: it suggests the next number; enter that of `hydraone.json`. Press **Create release**.
4. Everything else is copied. Open the new draft, change what is different, write **What's new**, press **Save**, and update `GAME_LISTING.md`.
5. Submit it as in section 5.
6. When it reads **Approved**, ask, then press **Set live** in **Releases**. Only an owner of the studio can. Players see it within about a minute.

**Back to an older version:** **Set live** on an approved older release. This brings back its texts and address, not the older game: that is what `npm run deploy` put there. For the older game, deploy the older code.

**The game is down for repairs:** **Suspend** on the app's overview, with a reason; **Restore** brings it back.

## When it goes wrong

| What they see on HydraOne | Do |
| --- | --- |
| The frame stays empty, or "HydraOne did not answer" | `HOST_ORIGINS` in `wrangler.jsonc` must be `https://beta.hydraone.app`; deploy again |
| "No wallet connected" | They are not signed in to HydraOne |
| "Wrong network" | The wallet must be on preprod |
| "Signed with another key" | The wallet signed with another key than the payment key of its address. Use HydraOne's wallet |
| "Game server unavailable" or "not set up" | Open `<address>/healthz`; read the log with `npx wrangler@4.176.2 tail` |

**A game made with CLI 0.2.0 or older** has no `HYDRAONE_VERIFY_TOKEN` in `wrangler.jsonc` and no pictures in `public/`: add both (ask before you change their files).
