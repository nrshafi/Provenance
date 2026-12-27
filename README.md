# Provenance

Provenance is a static, text-and-SVG historical atlas covering five domains from Adam (AS) to 2020 CE. Readers scroll across eras to see who lived at the same time across regions, what each figure contributed, why they are still known, and how their work shaped later life, backed by primary source citations.

## Architecture and hard boundaries

- Pure static site hosted on Cloudflare Pages. No backend, no Cloudflare Workers, no user accounts, no cloud sync.
- `localStorage` stores only three local preferences: `provenance:theme`, `provenance:bookmarks`, and `provenance:read`.
- Pure Bun (`1.5.0`), React 19, strict TypeScript, and Tailwind CSS v4. No Vite, no WASM, and no Blood toolchain.
- Hard chronological cap of 2020 CE (`deathYear <= 2020`). Zero living or post-2020 figures.
- Zero auto-written biographies on `seeded_pending` stubs (`brief: null`, zero prose fields).
- Zero weak narrations, Isra'iliyyat, folklore, or blocklisted secondary domains in citations or prose.
- Zero depictions of Prophets or Sahabah, and zero external portrait photos, map tiles, audio, or video files anywhere on the site.
- Four interconnected views (`Timeline`, `Lineage`, `Map`, and `Grid`) plus a non-blocking `Guided Learning Paths` dock powered by `data/learning-paths.json` and `provenance:read`.

## Repository layout

```text
data/
  prophets-and-sahabah/   # Manual scholarly curation only. Protected from all scripts.
  curated/                # Hand-curated primary_verified biographies across other domains.
  stubs/                  # Seeded metadata-only records (zero prose, numeric coordinates allowed).
  learning-paths.json     # 5 curated primary_verified study tracks for the Learning Paths dock.
  blocklist.json          # Blocked secondary domains, weak-narration terms, and media extensions.
  eras.json               # Era boundaries and non-linear timeline scales.
  context-events.json     # Empires, institutions, and anchor events for the context strip.
scripts/
  schema.ts               # Shared TypeScript types and runtime validators.
  lint-data.ts            # Build-blocking citation, chronology, blocklist, path, and protection linter.
  ingest-wikidata.ts      # Metadata-only Wikidata importer restricted to data/stubs/.
  compile-data.ts         # Shared compiler emitting compact index and per-figure hashed JSON.
  build.ts                # Static build pipeline (lint -> test -> split data -> bundle -> _headers/_redirects).
  dev.ts                  # Thin Bun.serve HTML dev server serving live compiled JSON.
src/
  index.html
  main.tsx
  App.tsx
  styles/app.css          # Tailwind v4 tokens, Dark Slate & Warm Parchment themes, @media print CSS.
  engine/                 # Pure timeline math, search, contemporaries, lineage graph, world map, learning paths, URL state, storage.
  svg/                    # 5 domain shape markers, SVG world landmasses, SVG card export.
  components/             # TopBar, TimelineView, Chronology, InfluenceTree, AtlasArt, LineageView, WorldMapView, GridView, LearningPathsDock, BiographyDrawer.
tests/
  lint-data.test.ts
  timeline-math.test.ts
  search.test.ts
  contemporaries.test.ts
  lineage-graph.test.ts
  world-map.test.ts
  explorers.test.tsx
  learning-paths.test.ts
.github/ISSUE_TEMPLATE/
  source-dispute.yml
  submit-biography.yml
```

## Pinned toolchain and Cloudflare Pages build settings

- Pinned Bun version: `1.5.0` (recorded in `package.json` `engines.bun` and `.bun-version`).
- Tailwind bundler choice: `bun-plugin-tailwind` runs directly inside `Bun.build` (confirmed working with Bun `1.5.0`, emitting compiled minified CSS). `scripts/build.ts` keeps an automatic `@tailwindcss/cli` fallback if `bun-plugin-tailwind` ever emits uncompiled Tailwind directives in another environment.
- Cloudflare Pages build settings (if connected to Git CI):
  - Environment variable: `BUN_VERSION=1.5.0`
  - Build command: `bun install --frozen-lockfile && bun run build`
  - Build output directory: `dist`

## Commands

```bash
bun install             # Install dependencies
bun run dev             # Start Bun.serve dev server on http://localhost:3000
bun run lint:data       # Run data citation, chronology, blocklist, path, and protection linter
bun run typecheck       # Run tsc --noEmit (strict mode)
bun test                # Run all automated test suites (47 tests across 9 files)
bun run build           # Lint -> test -> split hashed JSON -> bundle -> _headers/_redirects
```

To deploy directly via Wrangler on the `shafi.origin@gmail.com` account:

```bash
CLOUDFLARE_ACCOUNT_ID=004edbba5c2bcea9f103ae2111889af7 bunx wrangler pages deploy dist --project-name provenance --branch main
```

## Wikidata metadata seeding

For large additions, start with the [500-figure expansion runbook](context/adding-500-figures.md). It explains how to check for duplicates across files and test dense layouts before accepting each batch.

`scripts/ingest-wikidata.ts` imports metadata-only records into `data/stubs/`. It refuses any output path outside `data/stubs/`, drops living or post-2020 figures, rejects `prophets_sahabah`, skips slugs already curated, and always sets `brief: null` and `citations: []`.

```bash
bun run ingest:wikidata -- --fixture path/to/sample.json --out data/stubs/wikidata-batch.json
```

Omit `--fixture` to query the live Wikidata SPARQL endpoint.

## Technical choices documented

- **Raw JSON organization.** Records live in domain-grouped JSON array files inside `data/prophets-and-sahabah/`, `data/curated/`, and `data/stubs/`. Both `scripts/lint-data.ts` and `scripts/compile-data.ts` accept either single-object or array JSON files in those directories.
- **Prophetic sequence zone.** The first 24 Quranic Prophets (`adam` through `isa`) use `dateKind: "sequence_only"` with `birthYear: null` and `deathYear: null`, separated from the dated historical continuum (`650 BCE` to `2020 CE`) by a vertical boundary gate. Prophet Muhammad (peace be upon him) is dated `570-632 CE` (`53 BH-11 AH`) in the Early Islam era.
- **Death-year anchoring.** Dated figures with unknown birth years (such as `fatima-al-fihri` and `euclid`) anchor their right bar edge strictly to `yearToX(deathYear)` with a dashed left tail and approximate contemporary overlap flags.
- **Lineage.** Opens with direct influences and a back trail. The optional graph deduplicates directed edges across `influenced` and `influencedBy`, renders focused ego networks and full era-layered graphs with barycenter ordering, and runs cycle-safe BFS shortest-path tracing.
- **World Map.** Projects locally bundled Natural Earth 1:110m `[lng, lat]` vector coastlines in `src/svg/world-landmass.ts` with zero external map tiles, clusters 88 geocoded dated records into searchable groups, offers Influence, Explore and Journey with cursor-centered zoom, and supports a year-window scrubber skipping year 0.
- **Guided Learning Paths.** Stores 5 curated tracks in `data/learning-paths.json` restricted strictly to `primary_verified` records; progress derives from `provenance:read` with zero extra `localStorage` keys.
- **HTML asset normalization.** `scripts/build.ts` renames Bun's hashed HTML entry back to `dist/index.html` and normalizes asset links to root-absolute `/...` paths so deep links like `/figure/ibn-sina` load cleanly on hard refresh via `dist/_redirects`.
- **Cache headers.** `dist/_headers` marks `/index.html` and `/data/manifest.json` as `public, max-age=0, must-revalidate`, and marks hashed JS, CSS, SVG, woff2, `/data/index.*`, and `/data/figures/*` as `public, max-age=31536000, immutable`.
- **Corrections and submissions.** The drawer generates pre-filled GitHub Issue links pointing to `.github/ISSUE_TEMPLATE/source-dispute.yml` and `.github/ISSUE_TEMPLATE/submit-biography.yml`.

## Current dataset summary

- 112 total records: 91 `primary_verified` biographies and 21 `seeded_pending` metadata stubs (all 88 dated records geocoded for World Map).
- 25 Quranic Prophets + 8 Companions (`data/prophets-and-sahabah/`, manually maintained).
- 14 Islamic Scholars, 19 Scientists & Inventors, 11 Philosophers & Thinkers, and 14 Rulers & Builders (`data/curated/`).
- 5 curated `primary_verified` Guided Learning Paths (`data/learning-paths.json`).
- Deployed URL (Phase 1 live; Phase 2 pushed and ready to deploy): [https://provenance-3uy.pages.dev](https://provenance-3uy.pages.dev) (Cloudflare Pages project `provenance`, account `shafi.origin@gmail.com`).
