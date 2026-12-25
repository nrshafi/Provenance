# Provenance

## Overview

Provenance is a static, text-and-SVG historical atlas hosted on Cloudflare Pages. It maps major historical figures across five domains from Adam (AS) to 2020 CE so readers can see who lived at the same time across regions, what each figure contributed, why they are still known, and how their work shaped later life. Every curated biography cites primary sources, and weak narrations, Isra'iliyyat, folklore, external media, and living figures are excluded at build time.

## Project type and target platforms

- Type. Static single-page web application (no backend, no Cloudflare Workers, no accounts).
- Target platforms. Modern desktop and mobile browsers (`>= 768px` horizontal timeline, `< 768px` vertical era list), built on Bun `1.5.0`.
- Distribution. Public static site on Cloudflare Pages (`shafi.origin@gmail.com` account).

## Goals

1. Present five historical domains side by side across a non-linear timeline from a sequence-only Prophetic zone to 2020 CE so readers can compare contemporaries across regions.
2. Back every `primary_verified` biography with at least one non-blocklisted primary source citation and enforce that rule in the build pipeline.
3. Ship fast, immutable, content-hashed static bundles and split per-figure JSON payloads with zero external portrait images, audio, or video.
4. Keep the dataset and routing clean enough to support Phase 2 views (Lineage Graph, World Map, Guided Learning Paths) without shipping incomplete Phase 2 views in Phase 1.

## Core user flow

1. Reader opens the deployed Cloudflare Pages URL and sees either the horizontal virtualized timeline (`>= 768px`) or the vertical era stream (`< 768px`).
2. Reader pans across eras, moves or pins the meridian year cursor (desktop) or taps era jump pills (mobile), and filters by domain, region, era, verification status, bookmarks, or fuzzy English/Arabic search.
3. Reader toggles `CE / AH` dual dates, switches lane grouping (`domain`, `region`, `civilization`), toggles between `Timeline` and `Grid` views, or switches between `Dark Slate` and `Warm Parchment` themes.
4. Reader selects a figure to open the slide-over biography drawer (desktop) or bottom sheet (mobile), which lazy-loads the figure's hashed JSON payload and displays either the 4-part primary-cited brief or the archival stub notice.
5. Reader jumps to contemporaries or linked figures, exports a standalone SVG study card, prints an archival sheet, copies a deep link, or opens a pre-filled GitHub Issue to report a source dispute or submit a primary-cited biography.

## Features

### Five historical domains

- `prophets_sahabah`: Quranic Prophets (Adam AS to Muhammad ﷺ) and key Companions (manually maintained only).
- `islamic_scholars`: Classical and modern Islamic scholars, jurists, hadith compilers, and historians.
- `scientists_inventors`: Global scientists, mathematicians, physicians, engineers, and inventors.
- `philosophers_thinkers`: Philosophers, writers, poets, and foundational thinkers.
- `rulers_builders`: Major rulers, statespeople, and civilization builders.

### Discovery and reading

- Non-linear piecewise timeline with a dedicated sequence-only Prophetic zone separated by a visual boundary from the dated continuum (`650 BCE` to `2020 CE`).
- Synchronized meridian year hairline cursor with live dual-calendar readout and active contemporary highlighting.
- Semantic zoom tiers (`macro`, `meso`, `micro`), interactive minimap, context strip of empires and anchor events, and collision-packed swimlanes.
- Shared `TopBar` filter state across `Timeline` and `Grid` views, synced bidirectionally with typed `URLSearchParams`.
- In-memory fuzzy search with Arabic diacritic, alif/hamza, taa marbuta, and yaa normalization, plus Latin transliteration and core works matching.
- Local-only `localStorage` persistence for theme preference, bookmarks, and reading progress.

### Visual identity and contributions

- Hand-crafted minimalist Arabic calligraphic SVG medallions for all 25 Quranic Prophets.
- Deterministic geometric SVG emblem generator seeded by slug, domain, era, and initials for all other figures.
- Standalone SVG study card exporter and `@media print` archival study sheet.
- GitHub Issue templates (`source-dispute.yml`, `submit-biography.yml`) for corrections and new biographies.

## Scope

### In scope (Phase 1)

- Complete static build pipeline (`lint-data` -> `bun test` -> split hashed JSON -> `Bun.build` -> `_headers` and `_redirects`).
- Curated primary-verified dataset covering all 25 Quranic Prophets, 8 key Sahabah, and ~53 figures across the remaining four domains, plus ~21 metadata-only `seeded_pending` stubs.
- Repeatable Wikidata metadata importer (`scripts/ingest-wikidata.ts`) restricted strictly to `data/stubs/`.
- Desktop horizontal timeline, mobile vertical timeline, filterable grid view, biography drawer/bottom sheet, SVG study card export, and Cloudflare Pages deployment.

### Out of scope

- Backend services, Cloudflare Workers, user accounts, logins, databases, and cloud sync.
- Vite, WASM, and Blood toolchain.
- Post-2020 or living figures.
- Auto-written or inferred biographies for `seeded_pending` entries.
- Weak narrations, Isra'iliyyat, folklore, and blocklisted secondary websites as citations.
- Depictions of Prophets or Sahabah, and external portrait photos, audio, or video files.
- Phase 2 views (Lineage Graph, World Map, Guided Learning Paths dock). Data fields (`influencedBy`, `influenced`, `coordinates`) are kept clean and optional for future expansion.

## Constraints and assumptions

- Pinned runtime: Bun `1.5.0`.
- Pure TypeScript and Bun toolchain with zero Vite or server runtime.
- Hard chronological cap: `deathYear <= 2020`.
- `data/prophets-and-sahabah/` is protected for manual scholarly edits only.
- Google Fonts are loaded via `<link>` for display, UI, mono, and Arabic typography, with clean system fallbacks if offline.

## Success criteria

1. `bun run lint:data`, `bun run typecheck`, `bun test`, and `bun run build` all pass with zero errors.
2. Production `dist/` contains content-hashed JS, CSS, SVG, `data/index.<hash>.json`, `data/figures/<slug>.<hash>.json`, `data/manifest.json`, `_headers`, and `_redirects`.
3. Desktop (`1440x900`) and mobile (`390x844`) views render cleanly in Ego browser with zero console errors, zero failed requests, and zero horizontal overflow on mobile.
4. Deployed Cloudflare Pages site serves deep links with HTTP 200 and emits expected immutable and revalidate `Cache-Control` headers.
