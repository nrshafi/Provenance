# Progress tracker

Update this file after every meaningful implementation change with the current date and time.

## Project status

- Status: Complete
- Last updated: 2026-12-25 18:11 +06:00

## Current phase

- Phase 1 complete and deployed to Cloudflare Pages.

## Current goal

- Awaiting post-implementation user review of the auto-approved items below and the live site.

## Completed

- Filled all six files in `context/` and updated `AGENTS.md` for Provenance rules, Ego browser, and Wrangler account `004edbba5c2bcea9f103ae2111889af7`.
- Scaffolded `.gitignore`, `.bun-version` (`1.5.0`), `package.json`, `bunfig.toml`, `tsconfig.json`, `.github/ISSUE_TEMPLATE/source-dispute.yml`, and `.github/ISSUE_TEMPLATE/submit-biography.yml`.
- Built `scripts/schema.ts`, `data/blocklist.json`, `data/eras.json`, `data/context-events.json`, and 112 records (`91` `primary_verified`, `21` `seeded_pending`, `33` `prophets_sahabah`, `24` `sequence_only`).
- Built `scripts/lint-data.ts`, `scripts/ingest-wikidata.ts`, `scripts/compile-data.ts`, `scripts/build.ts`, and `scripts/dev.ts`. Confirmed `bun-plugin-tailwind` compiles Tailwind CSS v4 natively on Bun `1.5.0`.
- Built `src/engine/` (`timeline-math.ts`, `search.ts`, `contemporaries.ts`, `url-state.ts`, `storage.ts`).
- Built `src/svg/` (`domain-markers.tsx`, `prophets/index.tsx`, `emblem-generator.ts`, `study-card-svg.ts`).
- Built responsive UI (`src/index.html`, `src/styles/app.css`, `TopBar.tsx`, `TimelineView.tsx`, `MobileTimeline.tsx`, `GridView.tsx`, `BiographyDrawer.tsx`, `App.tsx`, `main.tsx`).
- Built `tests/` (`lint-data.test.ts`, `timeline-math.test.ts`, `search.test.ts`, `contemporaries.test.ts`): 21 passing tests, 88 assertions, 0 failures.
- Completed local Ego browser QA (`1440x900` and `390x844`), fixed round CE ticks (`850/900/1000`), tightened swimlane density, added `--cursor-meridian-ink`, removed mobile era pill overlap, and left-aligned drawer Arabic subtitle.
- Pushed Phase 1 implementation commit `e769b13` to `https://github.com/nrshafi/Provenance.git` (`main`).
- Created Cloudflare Pages project `provenance` directly on Pages (`--force` to bypass Wrangler 4.177.0 Workers delegation) on account `shafi.origin@gmail.com` (`004edbba5c2bcea9f103ae2111889af7`).
- Deployed `./dist` (118 files + `_headers` + `_redirects`) to `https://provenance-3uy.pages.dev` (preview snapshot `https://c4936347.provenance-3uy.pages.dev`).
- Verified live production site in Ego browser (desktop `1440x900`, mobile `390x844` with `scrollWidth === 390`, deep link `/figure/ibn-sina?dual=1` returning HTTP 200 and opening Ibn Sina drawer with citations).
- Verified live HTTP `Cache-Control` headers:
  - `/`, `/index.html`, `/figure/ibn-sina?dual=1`, `/data/manifest.json`: `public, max-age=0, must-revalidate` (HTTP 200)
  - `/data/index.e4a55d3c86.json`, `/data/figures/ibn-sina.88239eab74.json`, `/index-yyy5h1a9.js`, `/index-q5xn4m7t.css`, `/provenance-mark.56b297c939.svg`: `public, max-age=31536000, immutable` (HTTP 200)

## In progress

- None.

## Next up

- User post-implementation review of deployed site and dataset citations.
- Minor desktop polish follow-up noted during live screenshot check: keep the scrolled era heading visibly pinned beside the `188px` lane gutter inside long eras (e.g., `Classical Scholarship & Golden Age` at `1000 CE`).
- Phase 2 planning (Lineage Graph, World Map, Guided Learning Paths dock).

## Auto-approved items for post-implementation review

The user requested autonomous end-to-end execution without waiting for approvals. These items were approved safely on the user's behalf and should be reviewed when the user returns:

- Context initialization approval gate in `AGENTS.md` (marked `In progress` to proceed directly to implementation).
- Visual palette and typography tokens (Dark Slate default + Warm Parchment toggle, `Newsreader` + `Plus Jakarta Sans` + `JetBrains Mono` + `Amiri`).
- Initial curated dataset composition (25 Quranic Prophets + 8 Sahabah + 58 curated `primary_verified` biographies + 21 `seeded_pending` stubs). Please review all Quran, Sahihayn, and primary treatise citations for scholarly sign-off.
- Cloudflare Pages project name `provenance` on account `shafi.origin@gmail.com` (`004edbba5c2bcea9f103ae2111889af7`), created with `--force` so it runs strictly on Cloudflare Pages rather than delegating to Workers. Live URL assigned by Cloudflare: `https://provenance-3uy.pages.dev`.
- GitHub commits and pushes to `https://github.com/nrshafi/Provenance.git` (`main`).

## Open questions

- Confirm whether a custom domain (for example under `moongazer.tech` or a dedicated domain) should be attached to the `provenance` Pages project.
- Confirm whether `data/curated/` biographies should expand further before Phase 2 views begin.

## Architecture decisions

- 2026-12-25: Use Bun `1.5.0` pinned in `package.json` `engines` and `.bun-version` with React 19, strict TypeScript, and Tailwind CSS v4 via `bun-plugin-tailwind` (with automatic `@tailwindcss/cli` fallback in `scripts/build.ts`).
- 2026-12-25: Store raw records as domain-grouped JSON array files under `data/prophets-and-sahabah/`, `data/curated/`, and `data/stubs/`; `lint-data.ts` and `compile-data.ts` support both single-object and array JSON files.
- 2026-12-25: Keep the first 24 Quranic Prophets strictly `dateKind: "sequence_only"` with zero assigned dates; date Prophet Muhammad (peace be upon him) and the 8 Sahabah in `early-islam`.
- 2026-12-25: Keep `src/svg/emblem-generator.ts` pure TypeScript using `React.createElement` so its filename stays `.ts`.
- 2026-12-25: Rename Bun's hashed HTML entry back to `dist/index.html` and rewrite `./` links to root-absolute `/` paths so SPA deep links work on hard refresh.
- 2026-12-25: Step era tick marks directly in historical years skipping year 0 so ticks stay on round CE values (`850 CE`, `900 CE`, `1000 CE`).
- 2026-12-25: Pass `--force` once on `wrangler pages project create provenance` to keep the deployment purely on Cloudflare Pages instead of Workers delegation.

## Verified documentation references

- Context7 `/oven-sh/bun`: `Bun.build` API options, `bun-plugin-tailwind`, `bunfig.toml` `[serve.static]`, and `Bun.serve` HTML routes.
- Context7 `/tailwindlabs/tailwindcss.com`: Tailwind CSS v4 `@theme` and `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));`.
- Context7 `/cloudflare/cloudflare-docs`: Cloudflare Pages Direct Upload (`wrangler pages project create`, `wrangler pages deploy`), `_headers`, `_redirects`, and `BUN_VERSION` env var.
- CLI help verified: `bunx wrangler pages deploy --help`, `bunx wrangler pages project create --help`, `ego-browser skill` (v2.3.1).

## Session notes

- Windows PowerShell 5.1 shell: use `;` instead of `&&`/`||`.
- Always export `$env:CLOUDFLARE_ACCOUNT_ID="004edbba5c2bcea9f103ae2111889af7"` before running Wrangler.
- Always run Ego browser via UTF-8 `.mjs` files under the artifact scratch directory.
- Do NOT pass `--force` on subsequent `wrangler pages deploy` commands; the `provenance` project already exists directly on Cloudflare Pages.
