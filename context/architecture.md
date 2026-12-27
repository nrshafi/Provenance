# Architecture context

## Stack

| Layer | Technology and version | Role |
| --- | --- | --- |
| Language and runtime | Bun `1.5.0`, TypeScript (strict mode) | Runtime, package manager, bundler, test runner |
| UI framework | React 19 | Component rendering and client state |
| Styling | Tailwind CSS v4 (`bun-plugin-tailwind` with `@tailwindcss/cli` fallback) | Utility styles, theme tokens, print stylesheet |
| Data format | Versioned JSON files compiled to split hashed JSON | Static atlas dataset with lazy per-figure payloads |
| Client persistence | Browser `localStorage` | Theme, bookmarks, and read progress only |
| Hosting | Cloudflare Pages (Direct Upload via Wrangler `4.177.0`) | Static CDN with `_headers` and `_redirects` |
| Testing | `bun test` | Unit and data linter tests |

## System boundaries

- `data/` holds raw versioned source data: `prophets-and-sahabah/` (manual only, protected), `curated/` (`primary_verified` biographies), `stubs/` (`seeded_pending` metadata only), `learning-paths.json` (curated primary-verified study tracks), `blocklist.json`, `eras.json`, and `context-events.json`.
- `scripts/` owns shared schema validation (`schema.ts`), build-blocking data linting (`lint-data.ts`), Wikidata stub ingestion (`ingest-wikidata.ts`), dataset compilation (`compile-data.ts`), production bundling (`build.ts`), and local dev serving (`dev.ts`).
- `src/engine/` owns pure framework-agnostic logic: non-linear timeline math (`timeline-math.ts`), Arabic/Latin fuzzy search (`search.ts`), lifespan overlap calculation (`contemporaries.ts`), influence lineage graph layout and BFS (`lineage-graph.ts`), world map projection/clustering/arcs/year-slice (`world-map.ts`), learning paths progress (`learning-paths.ts`), typed URL state serialization (`url-state.ts`), and guarded `localStorage` helpers (`storage.ts`).
- `src/svg/` owns the text-and-SVG visual system: color-blind-safe domain palettes and 5 shape markers (`domain-markers.tsx`), 25 minimalist Arabic calligraphic Prophet medallions (`prophets/index.tsx`), deterministic geometric emblem generation (`emblem-generator.ts`), projected SVG world coastline rings (`world-landmass.ts`), and standalone SVG study card export (`study-card-svg.ts`).
- `src/components/` owns React presentation components (`TopBar.tsx`, `TimelineView.tsx`, `Chronology.tsx`, `AtlasArt.tsx`, `LineageView.tsx`, `WorldMapView.tsx`, `GridView.tsx`, `LearningPathsDock.tsx`, `BiographyDrawer.tsx`).
- `src/styles/` owns Tailwind v4 theme configuration, dark/parchment CSS custom properties, cartographic textures, and `@media print` CSS.
- `tests/` owns automated unit and negative/positive linter tests across all engines and data rules.
- `.github/ISSUE_TEMPLATE/` owns community contribution forms (`source-dispute.yml`, `submit-biography.yml`).

## Data flow

1. Contributors edit JSON records in `data/prophets-and-sahabah/` (manual only) or `data/curated/`, edit tracks in `data/learning-paths.json`, or run `scripts/ingest-wikidata.ts` to write metadata-only records into `data/stubs/`.
2. `scripts/build.ts` executes `lintDataset()` from `scripts/lint-data.ts` and aborts immediately on any error.
3. `scripts/build.ts` executes `bun test` and aborts immediately on any failure.
4. `scripts/compile-data.ts` compiles raw records (including optional `coordinates`) and `learningPaths` into a sorted compact index (`dist/data/index.<hash>.json`), per-figure payloads (`dist/data/figures/<slug>.<hash>.json`), and `dist/data/manifest.json`.
5. `scripts/build.ts` bundles `src/index.html` with `Bun.build` (`target: "browser"`, `minify: true`, `publicPath: "/"`) and `bun-plugin-tailwind` (falling back to `@tailwindcss/cli` if Tailwind utilities are not compiled).
6. `scripts/build.ts` emits a hashed SVG favicon, `dist/_redirects`, and `dist/_headers`.
7. In the browser, `src/App.tsx` fetches `/data/manifest.json`, then `/data/index.<hash>.json`, and lazy-loads `/data/figures/<slug>.<hash>.json` on demand when a figure drawer opens.
8. View (`timeline`, `lineage`, `map`, `grid`), timeline comparison mode (`compare=1` or a valid year, zoom or group), zoom, focal year, `focus` slug, active learning `path`, lane grouping, filters, search query, `verifiedOnly`, `dualDate`, and open `figure` slug synchronize with `URLSearchParams` through the History API.

## Storage and persistence

Status: Active (`localStorage` only)

- Browser `localStorage` stores three keys only: `provenance:theme` (`"dark"` or `"parchment"`), `provenance:bookmarks` (JSON array of slugs), and `provenance:read` (JSON array of slugs). Learning Paths progress derives strictly from `provenance:read`.
- No server database, cookies, sessions, or cloud sync exist.

## Auth, permissions, and security

Status: N/A (zero backend, zero user accounts, zero authentication)

- Static assets are public and read-only.
- `_headers` sets `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin` on `/index.html`.
- No secrets are used at runtime or stored in the repository.

## External integrations

Status: Active (build-time and links only)

- Wikidata SPARQL endpoint (optional, run manually via `scripts/ingest-wikidata.ts` only; never called from the browser). Fails fast if unreachable and accepts `--fixture` for deterministic offline runs.
- Google Fonts stylesheet loaded in `src/index.html` (`Newsreader`, `Plus Jakarta Sans`, `JetBrains Mono`, `Amiri`) with system font fallbacks.
- GitHub Issues links generated client-side from `BiographyDrawer` pointing to repository issue templates (`source-dispute.yml` and `submit-biography.yml`).
- Cloudflare Pages Direct Upload via `wrangler pages deploy dist` targeting account `shafi.origin@gmail.com` (`004edbba5c2bcea9f103ae2111889af7`).

## Invariants

1. `scripts/lint-data.ts` blocks the build on any schema violation, missing citation on `primary_verified`, blocklisted domain or weak-narration/Isra'iliyyat source, post-2020 or living figure, forbidden media URL, duplicate slug, out-of-bounds coordinates, invalid learning path slug or unverified step, or invalid era/medallion reference.
2. `data/prophets-and-sahabah/` is strictly manual-only; scripts must refuse to write there, and linter rules reject any importer provenance field inside it or any `prophets_sahabah` record inside `data/stubs/`.
3. `seeded_pending` stubs must have `brief: null` and zero prose fields (`summary`, `bio`, `description`). Numeric `coordinates` metadata is permitted.
4. Every dated figure satisfies `deathYear <= 2020`, `deathYear !== 0`, and if `birthYear !== null`, `birthYear !== 0` and `birthYear <= deathYear`.
5. No depictions of Prophets or Sahabah and no external images, map tiles, audio, or video files appear anywhere in the app or dataset.
6. Pure modules under `src/engine/` have zero React dependency and use continuous year math with no year 0 when crossing BCE/CE.
7. Learning Paths (`data/learning-paths.json`) may only reference existing `primary_verified` figures and store completion strictly through the existing `provenance:read` key.
