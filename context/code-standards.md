# Code standards

## General principles

- Keep modules, functions, and types small and focused on one responsibility.
- Fix root causes instead of hiding issues with silent fallbacks.
- Respect module boundaries in `context/architecture.md`.
- Write plain, direct prose in UI copy, docs, and biographies. Avoid puffery, filler, and em dashes.
- Remove dead code, unused imports, and stray debug artifacts before committing.

## Language and typing rules

- TypeScript strict mode (`strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`).
- Target Bun `1.5.0` and ES modules (`"type": "module"`).
- Validate all raw JSON data files and URL query parameters at boundaries via runtime validators in `scripts/schema.ts` and `src/engine/url-state.ts`.
- Return explicit error objects (`{ ok, errors }`) from validators and linters; surface actionable messages in UI loading/error states.

## Framework and runtime conventions

- Use React 19 functional components and hooks with automatic JSX transform (`"jsx": "react-jsx"`).
- Do not introduce Vite, WASM, Blood, or backend API routes.
- Bundle through `scripts/build.ts` using `Bun.build` and `bun-plugin-tailwind` (with automatic `@tailwindcss/cli` fallback if needed).
- Keep `src/engine/` pure TypeScript free of React imports so tests run cleanly under `bun test`.

## Interfaces, APIs, and state

Status: Active

- Synchronize view (`timeline`, `lineage`, `map`, `grid`), zoom, focal year, `focus` slug, active learning `path`, grouping, filters, search query, `verifiedOnly`, `dualDate`, and open `figure` slug with `URLSearchParams` using the History API.
- Use `localStorage` strictly for `provenance:theme`, `provenance:bookmarks`, and `provenance:read`, always guarded inside `try/catch` for restricted environments.
- Cache lazy-loaded figure JSON responses in memory keyed by slug.

## Data and storage rules

Status: Active

- `data/prophets-and-sahabah/` is manual-only. All import scripts must reject paths outside `data/stubs/`.
- Every `primary_verified` record requires at least one non-blocklisted citation and all four non-empty brief fields.
- Every `seeded_pending` record requires `brief: null` and zero prose fields (numeric `coordinates` metadata is permitted).
- Every dated record must satisfy `deathYear <= 2020`, `deathYear !== 0`, and `birthYear <= deathYear` when `birthYear !== null`.
- `data/learning-paths.json` tracks may only reference existing `primary_verified` records and pass blocklist checks.
- Never include external image, map tile, audio, or video URLs or files.

## UI and styling rules

Status: Active

- Reference semantic CSS custom properties (`--bg-canvas`, `--text-primary`, `--domain-*`, etc.) defined in `src/styles/app.css`.
- Always pair domain colors with their distinct SVG shape marker from `src/svg/domain-markers.tsx`.
- Keep Arabic names and calligraphy inside `dir="rtl" lang="ar"` with `--font-arabic` (wrapped inside a left-aligned block with `inline-block` when paired under left-aligned Latin headings).
- Provide `@media print` and `prefers-reduced-motion` support.

## Testing standards

- Use `bun test` for all automated suites under `tests/`.
- Write deterministic tests covering positive and negative linter cases (including learning paths and coordinate bounds), non-linear timeline math, Arabic/Latin search normalization, BCE/CE contemporaries overlap, lineage graph BFS/shortest paths/layouts, world map projection/clustering/arcs/year-slice, and learning path progress/URL state.
- Test `ingest-wikidata.ts` path and schema guardrails without requiring live network access.

## Verification commands

- Install dependencies: `bun install`
- Data citation linter: `bun run lint:data`
- Typecheck: `bun run typecheck`
- Tests: `bun test`
- Production build (includes lint + test): `bun run build`
- Local dev server: `bun run dev`
- Cloudflare Pages deploy (bash): `CLOUDFLARE_ACCOUNT_ID=004edbba5c2bcea9f103ae2111889af7 bunx wrangler pages deploy dist --project-name provenance --branch main`

## File organization

- `data/` holds raw versioned JSON datasets, learning paths, eras, context events, and blocklist rules.
- `scripts/` holds schema validators, citation linter, Wikidata importer, data compiler, build script, and dev server.
- `src/engine/` holds pure calculation, search, overlap, lineage graph, world map, learning paths, URL state, and storage helpers.
- `src/svg/` holds Prophet calligraphic medallions, emblem generator, domain shape markers, world landmass coastline paths, and SVG study card exporter.
- `src/components/` holds React UI views and shared chrome.
- `src/styles/` holds Tailwind v4 styles, theme tokens, and print CSS.
- `tests/` holds `bun test` suites.
- `.github/ISSUE_TEMPLATE/` holds contribution YAML issue forms.
