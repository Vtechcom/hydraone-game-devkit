# Landing page

Static landing page of HydraOne Game Devkit, in English (`/`) and Vietnamese (`/vi/`).

```sh
pnpm --filter @hydraone-sdk/landing dev
pnpm --filter @hydraone-sdk/landing build     # output in dist/
pnpm --filter @hydraone-sdk/landing preview
```

- Copy lives in `src/content/`. `vi.ts` must have the same shape as `en.ts`, which `typecheck` enforces.
- HTML is rendered at build time from `src/render/`; the page is complete without JavaScript (only the copy buttons need it).
- Motion: `src/carousel.ts` drives the circuit, `src/drive.ts` the car that follows the scroll and arrives at the finish, `src/celebrate.ts` the confetti. All of it stops for `prefers-reduced-motion`.
- The `Open your agent` section draws each agent's screen. All four follow screenshots of the real apps taken on 2026-12-22 (OpenCode in its desktop app). Check the steps in `src/content/` and `src/render/guide-art.ts` again when an app changes its layout.
- `Open your first Hydra head`, in the same section, follows Hexcore 2.0.0 (English and Vietnamese screens) and `hydraone head connect`. The commands are in `src/site.ts`, the button names in `guide.head.ui` of `src/content/`. Check both when the pinned Hexcore version changes.
- **Do not deploy before the devkit is implemented.** The page describes the finished devkit (skill, CLI, first game template, publishing to HydraOne); the owner publishes it only once all of that works.
- Set `SITE_URL` (for example `https://example.org`) when building for production; social crawlers need it to resolve the preview image.

## Deploy

`Dockerfile` builds the page and serves it with nginx, without root, on port 8080. The build context is the repository root:

```sh
docker build -f apps/landing/Dockerfile --build-arg SITE_URL=https://example.org -t landing .
docker run --rm -p 8080:8080 landing
```

In Coolify, use the Dockerfile build pack with these settings:

| Setting | Value |
| --- | --- |
| Base Directory | `/` |
| Dockerfile Location | `/apps/landing/Dockerfile` |
| Ports Exposes | `8080` |
| Variable `SITE_URL` | The address of the site, available during build |

## Social images and SEO

`public/og-en.png` and `public/og-vi.png` are screenshots of `design/social-en.html` and `design/social-vi.html`, rendered by `src/render/social.ts`. To redo them, run `pnpm --filter @hydraone-sdk/landing dev` and capture those two pages at 1200 x 630.

Every page has a title, a description, Open Graph and Twitter tags and JSON-LD. The build writes `robots.txt`. The canonical link, the `hreflang` alternates, `og:url` and `sitemap.xml` appear only once `SITE_URL` is set.

## Assets and licences

| Asset | Licence |
| --- | --- |
| Saira, Barlow (from Fontsource, self-hosted) | SIL Open Font License 1.1, texts in `public/licenses/` |
| Phosphor icons (`@iconify-json/ph`, inlined at build) | MIT, text in `public/licenses/phosphor-MIT.txt` |
| SVG Logos (`@iconify-json/logos`, inlined at build) | CC0; the logos remain trademarks of their owners |
| HydraOne logo (`public/hydraone-logo.png`, `public/favicon.png`, `public/apple-touch-icon.png`) | Mark of HydraOne, **not** covered by this repository's Apache-2.0 licence |
| Illustrations (`src/render/art.ts`, the cars, road and city redrawn from the game template) and social images (`public/og-*.png`) | Drawn for this page, Apache-2.0; the social images include the logo mark |
