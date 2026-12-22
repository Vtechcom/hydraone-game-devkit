# Landing page

Static landing page of HydraOne Game Devkit, in English (`/`) and Vietnamese (`/vi/`).

```sh
pnpm --filter @hydraone-sdk/landing dev
pnpm --filter @hydraone-sdk/landing build     # output in dist/
pnpm --filter @hydraone-sdk/landing preview
```

- Copy lives in `src/content/`. `vi.ts` must have the same shape as `en.ts`, which `typecheck` enforces.
- HTML is rendered at build time from `src/render/`; the page is complete without JavaScript (only the copy buttons need it).
- The `Open your agent` section draws each agent's screen. All four follow screenshots of the real apps taken on 2026-12-22 (OpenCode in its desktop app). Check the steps in `src/content/` and `src/render/guide-art.ts` again when an app changes its layout.
- **Do not deploy before the devkit is implemented.** The page describes the finished devkit (skill, CLI, first game template, publishing to HydraOne); the owner publishes it only once all of that works.
- **The production domain is not decided.** Set `SITE_URL` in `src/site.ts` once it is; social crawlers need it to resolve the preview image.

## Social images

`public/og-en.png` and `public/og-vi.png` are screenshots of `design/social-card.html`. To redo them, run `pnpm --filter @hydraone-sdk/landing dev` and capture `/design/social-card.html` (add `?lang=vi` for Vietnamese) at 1200 x 630.

## Assets and licences

| Asset | Licence |
| --- | --- |
| Saira, Barlow (from Fontsource, self-hosted) | SIL Open Font License 1.1, texts in `public/licenses/` |
| HydraOne logo (`public/hydraone-logo.png`, `public/favicon.png`) | Mark of HydraOne, **not** covered by this repository's Apache-2.0 licence |
| Illustrations (`src/render/art.ts`) and social images (`public/og-*.png`) | Drawn for this page, Apache-2.0; the social images include the logo mark |
