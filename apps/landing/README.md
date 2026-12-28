# Landing page

Static landing page of HydraOne Game Devkit, in English (`/`) and Vietnamese (`/vi/`).

```sh
pnpm --filter @hydraone-sdk/landing dev
pnpm --filter @hydraone-sdk/landing build     # output in dist/
pnpm --filter @hydraone-sdk/landing preview
```

- Copy lives in `src/content/`. `vi.ts` must have the same shape as `en.ts`, which `typecheck` enforces.
- The version in the header and beside the install sentence is read from `metadata.version` in `skills/hydraone-game/SKILL.md` at build time; the build fails without it. Restart the dev server after changing it.
- The footer is two lines: copyright, then GitHub, npm and Licenses. Notices about logos, fonts and icons go on the Licenses page (`/licenses/`, `/vi/licenses/`), not in the footer.
- HTML is rendered at build time from `src/render/`; the page is complete without JavaScript (only the copy buttons need it).
- Motion: `src/carousel.ts` drives the circuit, `src/drive.ts` the car that follows the scroll and arrives at the finish, `src/celebrate.ts` the confetti. All of it stops for `prefers-reduced-motion`.
- The `Open your agent` section draws each agent's screen. All four follow screenshots of the real apps taken on 2026-12-22 (OpenCode in its desktop app). Check the steps in `src/content/` and `src/render/guide-art.ts` again when an app changes its layout.
- `Open your first Hydra head`, in the same section, follows Hexcore 2.2.2 (English and Vietnamese screens) and `hydraone head connect`. The commands are in `src/site.ts`, the button names in `guide.head.ui` of `src/content/`. Check both when the pinned Hexcore version changes.
- `From your computer to HydraOne` (`src/render/road.ts`) follows `references/deploy.md`, `references/hydraone-preview.md` and `references/shared-head.md` of the skill. Check the steps and drawings again when any of them changes; the preview screens are marked there as not yet confirmed, so the drawing of step 5 names no button of the portal.
- Steps 6 to 10 also draw what the reader sees: the portal page `Hydra head`, the `vars` of `wrangler.jsonc`, Wrangler's question for the secret, the summary of `npm run deploy` (`templates/payment/server/cloudflare/deploy-flow.ts`) and the balance of the template (`templates/payment/src/text.ts`). The Wrangler version in `COMMANDS.storeToken` of `src/site.ts` follows the one the skill names.
- The prize block after step 10 follows `references/prizes.md` of the skill. The template has no prizes in ADA, and the block says so.
- `How players pay` names the deposit fee and the waits of HydraOne's service. Check them against `references/shared-head.md` when they change.
- The site is at <https://game-devkit.hydraone.app>. That address is the default in `src/site.ts`; set `SITE_URL` at build time only for a copy at another address.

## Deploy

`Dockerfile` builds the page and serves it with nginx, without root, on port 8080. The build context is the repository root:

```sh
docker build -f apps/landing/Dockerfile -t landing .
docker run --rm -p 8080:8080 landing
```

In Coolify, use the Dockerfile build pack with these settings:

| Setting | Value |
| --- | --- |
| Base Directory | `/` |
| Dockerfile Location | `/apps/landing/Dockerfile` |
| Ports Exposes | `8080` |

## Social images and SEO

`public/og-en.png` and `public/og-vi.png` are screenshots of `design/social-en.html` and `design/social-vi.html`, rendered by `src/render/social.ts`. To redo them, run `pnpm --filter @hydraone-sdk/landing dev` and capture those two pages at 1200 x 630.

Every page has a title, a description, Open Graph and Twitter tags and JSON-LD. The build also writes `robots.txt` and `sitemap.xml`.

## Assets and licences

| Asset | Licence |
| --- | --- |
| Saira, Barlow (from Fontsource, self-hosted) | SIL Open Font License 1.1, texts in `public/licenses/` |
| Phosphor icons (`@iconify-json/ph`, inlined at build) | MIT, text in `public/licenses/phosphor-MIT.txt` |
| SVG Logos (`@iconify-json/logos`, inlined at build) | CC0; the logos remain trademarks of their owners |
| HydraOne logo (`public/hydraone-logo.png`, `public/favicon.png`, `public/apple-touch-icon.png`) | Mark of HydraOne, **not** covered by this repository's Apache-2.0 licence |
| Illustrations (`src/render/art.ts`, the cars, road and city redrawn from the game template) and social images (`public/og-*.png`) | Drawn for this page, Apache-2.0; the social images include the logo mark |
