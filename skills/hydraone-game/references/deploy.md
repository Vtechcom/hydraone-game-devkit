# Putting the game on the Internet

For a game that plays on the user's own computer and that they now want others to open. It goes to Cloudflare, on its free plan. The user needs no server of their own, and may never have heard of Cloudflare: it is a company that runs websites and small programs for others.

The user does the steps, in their own browser and terminal. For each one: say what it is for, give the command or the button, say what they will see, and wait. **You never ask for a password, key or token in the chat, and you ask before each deployment** (a deployment puts the game online, or replaces what is there).

## Before they sign up for anything

Tell them all of this first:

- **Cost: 0 USD a month**, with one free Cloudflare account. A domain name of their own is optional and costs money: see [Services and costs](#services-and-costs).
- **They get a web address** that anyone can open, such as `https://my-game.my-studio.workers.dev`: the game's name, then a name for their account, which all their games share.
- **It is a demo.** There is no Hydra Head, and nothing is sold (`PAYMENTS=off`).
- **Someone who opens the address can press Try it and play one round alone** in the browser (in the template, a race). The result is not kept.
- **Accounts, saved coins, the shop, versus and the 10 free runs a day need the page of HydraOne around the game.** The game is not on HydraOne yet, so nobody has these at the new address. The maker's studio can see them in a preview before any review: [hydraone-preview.md](hydraone-preview.md).
- **Nothing is sold in the demo.** Once it is online, players can deposit and pay after you connect it to HydraOne's shared Hydra head: [shared-head.md](shared-head.md). Going live in the marketplace needs HydraOne's approval: [publish.md](publish.md).

## 1. Check the game

You can do this yourself:

- They have played the game on their computer, and `hydraone test` passes.
- `node --version` is **22.19 or newer**. This is more than the rest of the devkit needs; ask before [updating it](local-head.md#install).
- The game's `package.json` has a `deploy` script.
- Optional: `npm run deploy -- --dry-run` builds and packs the game and sends nothing. This one you may run yourself.

**No `deploy` script?** A game made by CLI 0.1.1 or older has none. Do not write a script of your own and do not copy server code. Say so, then:

1. Bring the CLI to the version of this skill ([section 1 of the skill](../SKILL.md#1-the-environment-comes-first)), and make a new game in another folder with the same name (ask first): `hydraone create <folder> --name <slug>`.
2. Move over `src/game/`, `index.html`, `hydraone.json` and `GAME_BRIEF.md`.
3. Make the changes of `src/text.ts`, `src/styles.css` and the `tabs` list again **in the new files**. Do not copy the old files over them: the new ones hold more, and the build fails without it.
4. Connect the new game to the head ([first-head.md](first-head.md), step 6) and run `hydraone test`.

## 2. Make the Cloudflare account

Only the user does this.

1. Open <https://dash.cloudflare.com/sign-up>.
2. Type an email address and a new password, then press **Create Account**.
3. Open the email from Cloudflare (look in the spam folder too), press the link in it and sign in. This confirms the address.

## 3. Put it online

Ask: "Shall we put the game online now?" Then the user runs the command. Do not run it yourself: it asks them questions and signs them in to their account.

1. Open a new terminal window. Mac: press ⌘ + Space, type `Terminal`, press Enter. Windows: open Start, type `Terminal`, press Enter.
2. Go to the game's folder: type `cd`, a space, drag the folder into the window, press Enter.
3. Type `npm run deploy` and press Enter. The first time, it downloads Cloudflare's tool, `wrangler`, which takes a minute. It asks nothing about that.
4. If they are not signed in, a browser window opens. They sign in (or create the account there), press **Allow** and return to the terminal.
5. If the sign-in can use several accounts, the terminal lists them and asks `Which one gets the game? Its number (Enter to stop):`. They type the number. **Account names are often email addresses**: they do not paste this list anywhere, the chat included.
6. The first time a game is deployed, it shows that **the address on Cloudflare has two names**: `https://<the game's name>.<your account's name>.workers.dev`. The account's name is shared by all their games. Then it asks `Name of this game in the address (Enter keeps "<name>"):`. They press Enter, or type another name (`a-z`, `0-9` and `-`). It is written into `wrangler.jsonc` only when they confirm at step 9, and is not asked again.
7. Only if the account has no name on `workers.dev` yet (Cloudflare calls it the subdomain), it asks `Name for your account (such as your studio), Enter to stop:`. It is for them or their studio, **not for this game**, and players see it, so without their real name. If it looks like the name of the game, it says what the address would be and asks `Do you mean "<name>" for your account? [y/N]`; otherwise `Register "<name>" as your account's name? [y/N]`. **Typing `y` registers it in the account**, even if they later stop.
8. It shows **Ready to put the game online:** with the account, the address, what each of its two names is, and `Selling:  off`. The account's name can contain their name or email address. To change it first: type `n` at the next question, open <https://dash.cloudflare.com>, go to **Workers & Pages**, press **Change** next to **Your subdomain** (this changes the address of every Worker of the account), then run `npm run deploy` again.
9. At `Put it online? [y/N]` they type `y` and press Enter. **The window then prints many technical lines while it builds. This is normal.**
10. It waits until the game answers and ends with `Your game is online:` and the address. In a test on 2026-12-24 the first time took 49 seconds.

If it says that the account **already has a Worker** of the game's name that this folder has not deployed, they press Enter to stop, unless they mean to replace that one. To keep both, they run it again and type another name for the game.

The command also makes a random `SESSION_SECRET` (the key that signs players in) once and stores it in Cloudflare. Nobody has to see it or keep it.

**Two files now remember where the game is:** `wrangler.jsonc` and `cloudflare.json`. They belong in git and hold no secrets. `wrangler.jsonc` holds the address, so in a public repository anyone can read the account's name.

If it stops with an error, ask for the lines at the end, without the list of accounts. **Say that the game is online only after the address has answered.**

### If the address is not what you wanted

The address is `https://<game>.<account>.workers.dev`: `<game>` is `name` in `wrangler.jsonc`, `<account>` is one for the whole account. A free address cannot do without either; for a short one they need [their own domain](#7-their-own-domain). **Change it before the address goes into the HydraOne portal** ([hydraone-preview.md](hydraone-preview.md)): the portal verifies one exact address.

- **The account's name:** in <https://dash.cloudflare.com>, go to **Workers & Pages** and press **Change** next to **Your subdomain**. This moves **every Worker of the account**, so ask what else they run there. Then ask, and the user runs `npm run deploy` again, which writes the new address into `wrangler.jsonc`. The game keeps its players' data.
- **The game's name:** say first that this makes **a new game**, without the players and data of the old one. Change `name` in `wrangler.jsonc`, then the user runs `npm run deploy`: before asking, it says that the old game stays online. Once the new one is online, delete the old one in the game's folder with `npx wrangler@4.176.2 delete --name <old>`. This **deletes its players' data and cannot be undone**: ask first.

## 4. Look at it

1. Open the address in a private window (in Chrome: ⌘ + Shift + N, or Ctrl + Shift + N on Windows), so that it looks as it does to a stranger.
2. They see the game's title, "Open this game inside HydraOne" and a **Try it** button. They press it and play.
3. Add `/healthz` to the address. The page shows a line of text with `"payments":"off"`.

In the first minute after the first deployment some requests can fail with "not found". Wait and reload.

## 5. Share it

Send the address. The people who get it can do what is described in [Before they sign up](#before-they-sign-up-for-anything), nothing more: no account, no shop, no versus, no payment. Say so if the user expects otherwise. To see the game inside HydraOne themselves: [hydraone-preview.md](hydraone-preview.md). The terms of the free plan are [below](#what-cloudflares-terms-say).

## 6. Change it later

Make the change, test it, ask, and the user runs `npm run deploy` again in the same folder. The summary then says `already online: its players keep their data`, and they answer `y` as before. **The players' data stays.** A versus race that is running at that moment is stopped and its run is returned.

Do not promise a backup: Cloudflare can restore the database to a moment of the last 30 days, but only through [code in the game's server](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/), and the template has none.

## 7. Their own domain

Optional. HydraOne will ask for a real domain when publishing opens.

1. Buy a name at any seller of domains, such as <https://www.namecheap.com/domains/>. Cloudflare sells them too.
2. In <https://dash.cloudflare.com>, go to **Domains**, press **Onboard a domain**, type the name (such as `example.com`), press **Continue** and choose the **Free** plan.
3. Cloudflare lists the domain's DNS records (the settings that say where the name leads). Delete any for the name the game will use, such as a new domain's parking page: the game cannot be attached over one. Keep the others, mail records above all. Press **Continue**. Cloudflare shows **two nameservers**.
4. At the seller, replace the domain's nameservers with those two. At Namecheap: **Domain List**, **Manage** next to the domain, **Nameservers**, **Custom DNS**. If DNSSEC is on there, turn it off first.
5. Wait for Cloudflare's email that the domain is **Active**. It can take up to 24 hours.
6. You edit `wrangler.jsonc` in the game's folder and add the route, with their domain:

   ```jsonc
   "routes": [{ "pattern": "game.example.com", "custom_domain": true }],
   ```

7. Ask, and the user runs `npm run deploy`. The summary shows the new address (the command writes `PUBLIC_ORIGIN` itself), and Cloudflare makes the DNS record and the HTTPS certificate. Open the new address as in [section 4](#4-look-at-it).

With a route in place the `workers.dev` address stops working, so share the new one.

## 8. Take it offline

**For a while, keeping the data:** in <https://dash.cloudflare.com>, go to **Workers & Pages**, choose the game, then **Settings**, **Domains & Routes**, and **Disable** on `workers.dev` (for a domain of their own, remove it there). The next `npm run deploy` puts it back.

**For good:** say first that this **deletes the game and all its players' data, and cannot be undone**. Only when they agree, they run `npx wrangler@4.176.2 delete` in the game's folder and confirm when it asks. It may warn that it could not check for Cloudflare **Container** applications that keep billing: the game uses none, so there is nothing to pay. Then they look under **Workers & Pages** that the game is no longer listed.

The sign-in to Cloudflare stays on their computer. On a shared one, they end it with `npx wrangler@4.176.2 logout`.

## What the free plan carries

From Cloudflare's documentation, read on 2026-12-24. All daily amounts start again at 00:00 UTC, and count for the whole account.

| Each day | Free | Source |
| --- | --- | --- |
| Requests to the server | 100,000 | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) |
| Time the game's server is awake | 13,000 GB-s, about 28 hours of one server | [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) |
| Database rows read | 5 million | same page |
| Database rows written | 100,000 | same page |
| The game's files (the screens, pictures, sounds) | free and unlimited | [Static assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) |

What that means, as **estimates**, not measured with real players:

- A visitor who only presses **Try it** loads files and uses next to none of these amounts.
- A signed-in player's page asks the server every 20 seconds, 180 times an hour, so 100,000 requests are about 550 hours of play a day, less with buying and versus.
- A server that is awake all day uses about 11,000 GB-s. That is room for **one** busy game on an account, not two.

**When an amount is used up**, the address still loads and **Try it** still works. A signed-in player cannot go on until the next day, and reads "This game has used its free visits for today. They come back at 00:00 UTC." or a general error. The paid plan, **Workers Paid**, starts at **5 USD a month** for the account: [pricing](https://developers.cloudflare.com/workers/platform/pricing/).

## What Cloudflare's terms say

Read on 2026-12-24. This is not legal advice.

- In the [Self-Serve Subscription Agreement](https://www.cloudflare.com/terms/) we found no clause that forbids commercial use of the free plan.
- A site on free services may not collect credit card information. This game takes ADA in the head; add no card form to it.
- Cloudflare may end a free service at its choice, and is not liable for it. A [newer version of the agreement](https://www.cloudflare.com/terms-update/) applies from 2027-01-15.
- The [terms of the Developer Platform](https://www.cloudflare.com/service-specific-terms-developer-platform/) let Cloudflare limit requests that burden its network, and rename a `workers.dev` subdomain with about a week's notice. A domain of their own is not renamed.
- Its [documentation](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) says a `workers.dev` address is meant for personal or hobby projects that are not business-critical, and recommends a domain of your own for production.

## Services and costs

Offer this only when the game is playable and the user wants it online, never at the start. Name what they need, then stop: do not sell them the rest.

**Say the total per month before they sign up for anything:**

- Demo at a `workers.dev` address: **0 USD**.
- With a `.com` from Namecheap: about **1.70 USD a month**, paid by the year (19.98 USD plus a 0.20 USD fee at renewal, less in the first year).
- When the free amounts are not enough: **5 USD a month** more.
- A coding agent is paid apart, if theirs costs money. It is not needed to keep the game online.

Prices in USD before tax, from each official page on **2026-12-24**. Prices change: **read the page again before you call something free** or quote it. The user makes the accounts and types any key into that service's own page or their terminal, never into the chat.

### Needed to go online

| Service | For | Free | First paid price |
| --- | --- | --- | --- |
| [Cloudflare](https://developers.cloudflare.com/workers/platform/pricing/) | The game's server, database, files and DNS | The amounts above | Workers Paid, from 5 USD a month |

### Useful once online

| Service | For | Free | First paid price | Keep in mind |
| --- | --- | --- | --- | --- |
| A domain, such as [Namecheap `.com`](https://www.namecheap.com/domains/registration/gtld/com/) | Their own address; HydraOne will need one | No | 12.08 USD the first year (a sale; 15.98 regular), renews at 19.98 USD a year | A fee of 0.20 USD a year is added |
| GitHub ([plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans)) | Keeps the code and its history | Yes, private repositories too | [Pro, 4 USD a month](https://docs.github.com/en/get-started/learning-about-github/faq-about-changes-to-githubs-plans) | Commit no keys; deploying does not need GitHub |
| [Claude](https://claude.com/pricing) | A coding agent to change the game | A free plan, without Claude Code | Pro, 20 USD a month, or 17 billed yearly | Other agents work too |
| [Sentry](https://sentry.io/pricing/) | Tells them when something breaks | Developer: one user, 5,000 errors a month | Team, 26 USD a month billed yearly, 29 monthly | Not built in; send no token or wallet address |
| [PostHog](https://posthog.com/pricing) | Shows how people use the game | 1 million events a month | [By use](https://posthog.com/pricing.md), from 0.00005 USD an event | Not built in; send no token or wallet address |

### Only if the game needs it

This template needs none of these.

| Service | For | Free | First paid price | Keep in mind |
| --- | --- | --- | --- | --- |
| [Vercel](https://vercel.com/pricing) | Another host for websites, such as a landing page | Hobby, for [personal or non-commercial use only](https://vercel.com/legal/terms) | Pro, 20 USD a month plus use | **This game's server does not run there** |
| [Supabase](https://supabase.com/pricing) | A hosted database and accounts | Yes; a project pauses after 1 week without activity | Pro, from 25 USD a month | **The game's data is not there**: it has its own database |
| [Clerk](https://clerk.com/pricing) | Sign-in with email or social accounts | Up to 50,000 monthly retained users an app | Pro, 25 USD a month, or 20 billed yearly | **Players sign in with their HydraOne wallet, not Clerk** |
| [Stripe](https://stripe.com/pricing) | Card payments | No monthly fee | 2.9% plus 0.30 USD a domestic card payment (US price) | **Players pay in ADA in the head, not Stripe** |
| [Resend](https://resend.com/pricing) | Sends email | 3,000 a month, 100 a day | Pro, 20 USD a month | The game keeps no email addresses |
| [Upstash](https://upstash.com/pricing/redis) | Hosted Redis | 250 MB, 500,000 commands a month | 0.20 USD per 100,000 commands | One server needs no Redis |
| [Pinecone](https://www.pinecone.io/pricing/) | Search by meaning, for AI features | Starter | Builder, 20 USD a month | Only a game with such a feature |

To sell, the game can use HydraOne's shared head, which needs no machine of their own ([shared-head.md](shared-head.md)). A head of their own needs a machine that stays on ([self-host-hexcore.md](self-host-hexcore.md)), which is not part of these totals.
