# Progress tracker

Update this file after every meaningful implementation change with the current date and time.

## Project status

- Status: Atlas redesign built; browser QA pending
- Last updated: 2026-12-27 18:54 UTC

## Current phase

- 2026-12-27 17:52 UTC: Added 16px minimum straight approaches for curved arrows to prevent chevron overlap. Lint, typecheck, 38 tests (659 assertions) and build passed. Browser visual check pending (ego-browser unavailable).

- 2026-12-27 17:51 UTC: Repaired influence routing using measured label bounds and a shared pixel coordinate system. Spread out arrowheads and assigned nonoverlapping tracks for long links. Verified ResizeObserver against installed TypeScript lib.dom.d.ts and the timeline's existing usage. Data lint, typecheck, 38 tests (486 assertions) and production build passed. Layout tests exercise desktop and compact widths; visual QA remains pending without ego-browser.

- 2026-12-27 17:49 UTC: Replaced the ornamental tree with per-era directed influence paths, bilingual text nodes and cross-era navigation via the connection count. Removed seals and emblems across the UI and study SVGs without changing protected data or historical metadata validation. Simplified navigation, palette and surfaces. Added reduced-motion-aware line drawing, tracing and name reveals. `bun run lint:data`, `bun run typecheck`, `bun test` (36 tests, 237 assertions) and `bun run build` (120 files) passed. Both tree layout widths tested against recorded edges. Visual browser QA still pending because ego-browser is unavailable.

- 2026-12-27 17:36 UTC: Replaced Browse with Tree of Time. Adam (AS) is the only root. Chronological, not familial, branches unfold on entry with a single-sided phone layout and a return shortcut. Compare and Grid remain separate. Verified the observer interface via installed TypeScript `lib.dom.d.ts` (reference: https://developer.mozilla.org/docs/Web/API/IntersectionObserver/observe). Data lint, typecheck, 35 tests (198 assertions) and Bun production build passed. Desktop and mobile visual checks remain blocked by the missing `ego-browser` CLI.

- 2026-12-27 17:29 UTC: Midnight atlas redesign. Replaced the default timeline with a shared six-chapter browser, reactive era index, custom SVG horizon, direct bookmarks, and calligraphic seals. Added a persistent phone navigation bar, unified filtering and a shared directory card layout. Compare retains the desktop lifespan chart and provides mobile year slicing. Chart URLs remain supported. Updated graph focus, map roster, track presentation, biography typography and print isolation.
- `bun run lint:data`, `bun run typecheck`, `bun test` (34 passing, 191 assertions), and `bun run build` passed on Bun 1.5.0. All 120 output files generated. Checked HTML asset paths, index and 112 payloads. New React static markup tests cover undated rendering, year boundaries and URL mode round trips. References: installed `@types/react-dom/server.d.ts` (`renderToStaticMarkup`), `bunx --help`, `bunx --ignore-scripts prettier@3.10.3 --help`.
- Pending: verify the new build at desktop and phone sizes, including layout overflow, network and console, with `ego-browser`. The executable is not installed in this workspace. Earlier browser results below apply only to the previous interface. No publication performed.

## Previous phase

- Phase 1 deployed live to Cloudflare Pages; Phase 2 (sticky era heading fix, Lineage Graph, pure-SVG World Map, Guided Learning Paths dock, stub coordinates, tests, and browser QA) complete and pushed to `origin/main`.

## Current goal

- Ready for one-command Cloudflare Pages deploy from a Wrangler-authenticated environment, plus scholarly review of citations and learning path notes.

## Completed

### Phase 1
- Filled all six files in `context/` and updated `AGENTS.md` for Provenance rules and Wrangler account `004edbba5c2bcea9f103ae2111889af7`.
- Scaffolded `.gitignore`, `.bun-version` (`1.5.0`), `package.json`, `bunfig.toml`, `tsconfig.json`, `.github/ISSUE_TEMPLATE/source-dispute.yml`, and `.github/ISSUE_TEMPLATE/submit-biography.yml`.
- Built `scripts/schema.ts`, `data/blocklist.json`, `data/eras.json`, `data/context-events.json`, and 112 records (`91` `primary_verified`, `21` `seeded_pending`, `33` `prophets_sahabah`, `24` `sequence_only`).
- Built `scripts/lint-data.ts`, `scripts/ingest-wikidata.ts`, `scripts/compile-data.ts`, `scripts/build.ts`, and `scripts/dev.ts`. Confirmed `bun-plugin-tailwind` compiles Tailwind CSS v4 natively on Bun `1.5.0`.
- Built Phase 1 `src/engine/`, `src/svg/`, `src/components/`, and 21 unit tests (`88` assertions).
- Pushed Phase 1 (`e769b13`, `1249e8b`) and deployed `./dist` to Cloudflare Pages `https://provenance-3uy.pages.dev` (`004edbba5c2bcea9f103ae2111889af7`).

### Phase 2
- Installed Bun `1.5.0` locally in `$HOME/.bun/bin` on the remote Linux VM without modifying `bun.lock`.
- `5cb26d2`: Fixed desktop sticky era heading flex stretch in `src/components/TimelineView.tsx` (`items-start`, `w-fit`, bounded `maxWidth`, `left-[200px]`). Confirmed `Classical Scholarship & Golden Age` pins cleanly at `rect.left = 200` when scrolled to `1000 CE` (`scrollLeft = 3020`).
- `852250f`: Added `coordinates` to `CompactFigureIndexEntry` with finite `[-90, 90]` / `[-180, 180]` validation, added `LearningPath` types and `validateLearningPaths()` in `scripts/schema.ts`, added numeric coordinates metadata to all 21 stubs in `data/stubs/seeded-figures.json` (keeping `brief: null`, `citations: []`, zero prose), updated `scripts/ingest-wikidata.ts`, created `data/learning-paths.json` (5 curated `primary_verified` tracks), updated `scripts/lint-data.ts` and `scripts/compile-data.ts`, and expanded `tests/lint-data.test.ts` (88 dated geocoded records verified).
- `ba06027`: Extended `src/engine/url-state.ts` (`view=lineage|map`, `path`, `focus`), created pure engines `src/engine/lineage-graph.ts`, `src/engine/world-map.ts`, and `src/engine/learning-paths.ts` (zero React imports), created self-contained SVG coastline rings in `src/svg/world-landmass.ts`, and added unit suites `tests/lineage-graph.test.ts`, `tests/world-map.test.ts`, and `tests/learning-paths.test.ts` (31 passing tests, 171 assertions).
- `675ea36`: Built `src/components/LineageView.tsx`, `src/components/WorldMapView.tsx`, and `src/components/LearningPathsDock.tsx`; expanded `TopBar.tsx` to 4-view navigation (`aria-current="page"` + active bottom border) and `Paths` button with progress badge; added `Trace lineage`, `Locate on map`, and `Guided paths` chips in `BiographyDrawer.tsx`; wired routing, `Esc` precedence, and dynamic `document.title` in `src/App.tsx`.
- `97bfba9`: Completed headless Chrome DevTools QA across desktop `1440x900` and mobile `390x844` on `./dist` (Timeline at `1000 CE`, Lineage ego/full/trace, World Map global/preset/time-slice, Learning Paths dock + `Mark read` `1/8` badge, Grid in Warm Parchment, `/figure/ibn-sina?dual=1` deep link). Fixed centroid-aware geographic hub labels, added `id`/`name` attributes across form controls, and left-aligned Arabic subtitles on mobile Lineage and World Map roster cards. Verified `0` console errors, `0` failed requests (`13/13` HTTP 200), `0` form-field issues, and `scrollWidth === 390` across all mobile views, dock, and drawer.

## In progress

- Desktop and mobile browser acceptance checks for the redesign.

## Next up

- Deploy the Phase 2 `./dist` bundle to Cloudflare Pages from a Wrangler-authenticated shell:
  ```bash
  CLOUDFLARE_ACCOUNT_ID=004edbba5c2bcea9f103ae2111889af7 bunx wrangler pages deploy dist --project-name provenance --branch main
  ```
  (Note: Cloudflare Wrangler credentials were not present in the remote Linux VM environment, so Phase 2 is built and verified locally and pushed to `origin/main`.)
- Scholarly review of primary citations and learning path notes, plus optional custom domain attachment on Cloudflare Pages.

## Auto-approved items for post-implementation review

- Desktop sticky era heading alignment fix (`left-[200px]`).
- Numeric geographic metadata coordinates added to the 21 `seeded_pending` stubs (keeping `brief: null`, `citations: []`, zero prose).
- Five curated `primary_verified` Guided Learning Paths in `data/learning-paths.json` (please review focus notes for scholarly sign-off).
- Self-contained simplified SVG world coastline rings in `src/svg/world-landmass.ts` and centroid-aware hub labels in `src/engine/world-map.ts`.
- Phase 2 commits pushed to `https://github.com/nrshafi/Provenance.git` (`main`).

## Open questions

- Confirm whether a custom domain (for example under `moongazer.tech` or a dedicated domain) should be attached to the `provenance` Pages project.
- Confirm whether `data/curated/` biographies should expand further in a future content release.

## Architecture decisions

- 2026-12-25: Use Bun `1.5.0` pinned in `package.json` `engines` and `.bun-version` with React 19, strict TypeScript, and Tailwind CSS v4 via `bun-plugin-tailwind` (with automatic `@tailwindcss/cli` fallback in `scripts/build.ts`).
- 2026-12-25: Store raw records as domain-grouped JSON array files under `data/prophets-and-sahabah/`, `data/curated/`, and `data/stubs/`; `lint-data.ts` and `compile-data.ts` support both single-object and array JSON files.
- 2026-12-25: Keep the first 24 Quranic Prophets strictly `dateKind: "sequence_only"` with zero assigned dates; date Prophet Muhammad (peace be upon him) and the 8 Sahabah in `early-islam`.
- 2026-12-25: Keep `src/svg/emblem-generator.ts` pure TypeScript using `React.createElement` so its filename stays `.ts`.
- 2026-12-25: Rename Bun's hashed HTML entry back to `dist/index.html` and rewrite `./` links to root-absolute `/` paths so SPA deep links work on hard refresh.
- 2026-12-25: Step era tick marks directly in historical years skipping year 0 so ticks stay on round CE values (`850 CE`, `900 CE`, `1000 CE`).
- 2026-12-25: Pass `--force` once on `wrangler pages project create provenance` to keep the deployment purely on Cloudflare Pages instead of Workers delegation.
- 2026-12-26: Project simplified Natural-Earth-style `[lng, lat]` rings directly in `src/svg/world-landmass.ts` using `projectLatLng` so every plotted city marker sits on accurate coastlines with zero external map tiles.
- 2026-12-26: Derive Guided Learning Paths progress strictly from `provenance:read` so `localStorage` remains limited to the original three keys (`theme`, `bookmarks`, `read`); sync active track with `?path=<id>`.
- 2026-12-26: Use `items-start` and `w-fit` with bounded `maxWidth` on Timeline era headers so `position: sticky; left: 200px` travels cleanly across long eras without flex-stretching to `seg.width`.
- 2026-12-26: Add centroid-aware cluster labeling in `src/engine/world-map.ts` so multi-city hubs (for example Hijaz, Iraq, Egypt, US East Coast) and multi-region single figures (for example Ibn al-Haytham in Cairo) display accurate geographic labels.

## Verified documentation references

- Context7 `/oven-sh/bun`: `Bun.build` API options, `bun-plugin-tailwind`, `bunfig.toml` `[serve.static]`, and `Bun.serve` HTML routes.
- Context7 `/tailwindlabs/tailwindcss.com`: Tailwind CSS v4 `@theme` and `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));`.
- Context7 `/cloudflare/cloudflare-docs`: Cloudflare Pages Direct Upload (`wrangler pages project create`, `wrangler pages deploy`), `_headers`, `_redirects`, and `BUN_VERSION` env var.
- Modern Web Guidance (`tabs`, `content-first-noise-reduction`, `accessibility`): accessible view navigation (`aria-current="page"` + non-color-only active border indicator), non-blocking collapsible dock, and explicit form control labels/names. (`2d-panning` guide was gated behind volatile-features opt-in; standard pointer drag-to-pan and scrollable viewport were used with zero `scroll-axis-lock`.)
- CLI help verified: `bunx wrangler pages deploy --help`, `bunx wrangler pages project create --help`.

## Session notes

- 2026-12-27 18:54 UTC: Added `context/adding-500-figures.md` and linked it from AGENTS and README. Verified referenced paths, batch arithmetic, data lint, typecheck, 47 tests (693 assertions) and production build on 112 records. Documentation only. No import, 612-record stress test or browser QA performed.

- 2026-12-27 18:42 UTC — Default Influence network with named hubs, domain pins, animated direction and focused links. Explore retains local rosters. Journey uses cycle-safe downstream layers in `src/engine/map-network.ts`. Data lint, typecheck, 47 tests (693 assertions) and production build passed. Visual and interaction checks pending: ego-browser unavailable.

- 2026-12-27 18:36 UTC — Added cursor-anchored map wheel zoom and named, directional Connections with pair fitting, shared-location handling and a count legend. Verified non-passive wheel event handling via https://developer.mozilla.org/en-US/docs/Web/API/Element/wheel_event and TypeScript 5.9.3 lib.dom.d.ts. Data lint, typecheck, 45 tests (686 assertions) and build passed. Wheel and visual browser QA pending (ego-browser unavailable).

- 2026-12-27 18:29 UTC — Replaced row-aligned lineage arrows with incoming/outgoing heading icons and SVG back controls. Replaced coarse land outlines with 119 locally bundled polygons from public-domain Natural Earth 1:110m land (https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson). Preserved interior rings, extended the projection north to 84°, adjusted Africa/Americas presets, spaced labels and made routes opt-in. Data lint, typecheck, 43 tests (678 assertions) and production build passed. Visual QA pending: ego-browser unavailable.

- 2026-12-27 18:25 UTC — Refined domain SVGs for compact and detailed sizes, aligned study card shapes, moved filter checkboxes to the right and updated navigation and zoom icons. Data lint, typecheck, 42 tests (675 assertions) and production build passed. Desktop/mobile visual QA pending because ego-browser is unavailable.

- 2026-12-27 18:18 UTC — Map and lineage explorers: added searchable location groups, screen-aware clustering and pin-aligned routes, plus direct influence lists with back navigation and optional graph/path controls. Added regression coverage for marker spacing, grouped routes, focused and empty rosters, direction and isolated figures. `bun run lint:data`, `bun run typecheck`, `bun test` (42 tests, 675 assertions) and `bun run build` passed. Visual and interaction QA remains pending: ego-browser unavailable.

- Remote Linux VM uses bash (`PATH="$HOME/.bun/bin:$PATH"` for pinned Bun `1.5.0`); Windows PowerShell 5.1 uses `;` instead of `&&`/`||`.
- Always set `CLOUDFLARE_ACCOUNT_ID=004edbba5c2bcea9f103ae2111889af7` before running Wrangler.
- Do NOT pass `--force` on subsequent `wrangler pages deploy` commands; the `provenance` project already exists directly on Cloudflare Pages.
- Protected paths (`data/prophets-and-sahabah/`, `data/blocklist.json`, `bun.lock`) were verified untouched across all Phase 2 commits.
- 2026-12-27 17:22 UTC: Added Figma Make setup for Bun dev and isolated static builds. Verified `figma make verify-bootstrap`, `figma make verify-deploy-preview`, `figma make verify-deploy` (CLI help checked), lint, types, 31 tests and live HTTP assets including 112 figures. No publish. Visual QA pending: ego-browser unavailable.
