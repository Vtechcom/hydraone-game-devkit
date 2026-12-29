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
- `Open your first Hydra head`, in the same section, follows Hexcore 2.2.2 (English and Vietnamese screens). The agent runs the commands; the drawings are the way by hand for a reader who keeps their browser to themselves. The button names are in `guide.head.ui` of `src/content/`: check them when the pinned Hexcore version changes.
- The roadmap (`#roadmap`, `src/render/roadmap.ts`) keeps the status, version and template of each stage; the words are in `src/content/`. The Game Atlas links to `#roadmap-<id>`, so keep the ids, and `src/roadmap.ts` opens the stage of the address. When a stage ships, change its status there and check the `Available` claims against the skill.
- `From your computer to HydraOne` (`src/render/road.ts`) follows `references/deploy.md`, `references/release.md` and `references/shared-head.md` of the skill. Check the steps and drawings again when any of them changes. The drawing of step 5 is the release form of the Developer Portal, with the fields and buttons it named on 2026-12-29.
- Steps 6 to 10 also draw what the reader sees: the portal page `Hydra head`, the `.secrets/` folder, the `vars` of `wrangler.jsonc`, the summary of `npm run deploy` (`templates/payment/server/cloudflare/deploy-flow.ts`) as the agent shows it and the balance of the template (`templates/payment/src/text.ts`).
- The prize block after step 10 follows `references/prizes.md` of the skill. The template has no prizes in ADA, and the block says so.
- `How players pay` names the deposit fee and the waits of HydraOne's service. Check them against `references/shared-head.md` when they change.
- The Game Atlas (`/gameplay-atlas/`, `/vi/gameplay-atlas/`) is built by `src/render/atlas.ts` from `src/content/mechanics.ts`, both languages in one file; the build also writes it as `gameplay-atlas/mechanics.json` for agents (not served by the dev server). The build fails on a repeated id or a `combines` id that does not exist. Each has a picture in `src/render/mech-art/`, and the build fails without one. All entries are written and drawn for this site: copy nothing from another catalogue. Each entry names the stage of the roadmap it needs (`STAGES` in the same file; keep status, version and names the same as in the roadmap section). An entry of an available stage stays inside the template's limits: the shop sells upgrades and skins, bought once, and versus is a race in lanes where upgrades do not count.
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
