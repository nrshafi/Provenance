# UI and interface context

Status: Active

## Visual direction and theme

Provenance uses an astrolabe and archival folio aesthetic built strictly from text, hairlines, and geometric SVG. It avoids generic cream-terracotta cards, heavy drop shadows, and photographic clutter. Readers can toggle between two themes stored in `localStorage` (`provenance:theme`):

- **Dark Slate** (`data-theme="dark"`, default): deep observatory slate canvas with warm brass accents.
- **Warm Parchment** (`data-theme="parchment"`): daylight archival folio with high-contrast charcoal ink and sepia-bronze accents.

## Design tokens

Tokens are defined as CSS custom properties in `src/styles/app.css` under `[data-theme="dark"]` and `[data-theme="parchment"]`. Components reference semantic CSS variables instead of raw hex values.

| Role | Token name | Parchment value | Dark value |
| --- | --- | --- | --- |
| Canvas background | `--bg-canvas` | `#F5F0E6` | `#0F141B` |
| Panel surface | `--bg-surface` | `#EFE8DA` | `#161D27` |
| Elevated surface | `--bg-elevated` | `#FAF7F0` | `#1E2734` |
| Primary text | `--text-primary` | `#1C222B` | `#EDF0F4` |
| Secondary text | `--text-secondary` | `#475262` | `#A6B1C2` |
| Muted text | `--text-muted` | `#6B7584` | `#748299` |
| Subtle border | `--border-subtle` | `#DDD4C2` | `#263242` |
| Strong border | `--border-strong` | `#BFB29A` | `#38485E` |
| Accent primary | `--accent-primary` | `#8C5A1E` | `#D6A856` |
| Cursor meridian | `--cursor-meridian` | `#9A3B26` | `#E5B869` |

### Domain palettes and shape markers

Color is always paired with a distinct SVG shape so domain encoding remains readable for color-blind users.

| Domain ID | Label | SVG shape | Parchment value | Dark value |
| --- | --- | --- | --- | --- |
| `prophets_sahabah` | Prophets & Companions | 8-point star (Rub el Hizb) | `#8F6200` | `#E6B84C` |
| `islamic_scholars` | Islamic Scholars | Diamond | `#0F705D` | `#38BDA2` |
| `scientists_inventors` | Scientists & Inventors | Hexagon | `#165BA8` | `#5BA8F7` |
| `philosophers_thinkers` | Philosophers & Thinkers | Astrolabe ring circle | `#7C328F` | `#D48CE6` |
| `rulers_builders` | Rulers & Builders | Shield pentagon | `#A83B1B` | `#EE8561` |

## Typography and scale

| Role | Font family | Style |
| --- | --- | --- |
| Display headings and titles | `'Newsreader', Georgia, serif` | `--font-display`, tight editorial tracking |
| UI and body prose | `'Plus Jakarta Sans', system-ui, sans-serif` | `--font-sans`, crisp legibility |
| Dates, years, and counts | `'JetBrains Mono', ui-monospace, monospace` | `--font-mono`, `font-variant-numeric: tabular-nums` |
| Arabic names and calligraphy | `'Amiri', 'Traditional Arabic', serif` | `--font-arabic`, `dir="rtl" lang="ar"` |

## Spacing, radius, and motion

- Spacing scale: 4px base grid (`Tailwind v4` defaults).
- Corner radius: crisp subtle radii (`2px`–`6px` for bars, buttons, chips; `16px` top corners for mobile bottom sheet).
- Motion: fast CSS transitions (`150ms`–`240ms`) for drawer/sheet reveals and hover highlights; disabled under `@media (prefers-reduced-motion: reduce)`.

## Component system and icons

- Custom lightweight React 19 primitives styled with Tailwind v4 and semantic CSS tokens.
- Zero icon pack bloat: crisp inline SVGs for controls, 5 distinct domain shape markers, 25 Arabic calligraphic Prophet medallions, and deterministic geometric emblems.

## Layout patterns

- **TopBar**: persistent navigation bar with brand mark, `<nav aria-label="Atlas views">` switcher (`Timeline`, `Lineage`, `Map`, `Grid` with `aria-current="page"` and bottom border indicator), `Paths` toggle showing progress badge when active, fuzzy search input, domain chips with shape markers, region/era/grouping selectors (`Group by` shown on Timeline only), `Verified`, `CE / AH`, `Saved`, and theme toggles. Collapses filter controls behind a toggle button on `< 768px` and displays the 4-view switcher as a clean full-width row on mobile.
- **Desktop TimelineView (`>= 768px`)**: virtualized horizontal SVG/HTML timeline with context event strip, pinned sticky era headers (`left-[200px]` beside the `188px` gutter), Prophetic Sequence Boundary Gate separating sequence-only Zone 0 from dated Zone 1 (`650 BCE` to `2020 CE`), collision-packed swimlanes, synchronized meridian year cursor, zoom controls (`Macro`, `Meso`, `Micro`), and interactive bottom minimap.
- **Mobile Timeline (`< 768px`)**: vertical chronological stream with scrollable era jump pills, touch-friendly Prophetic medallion grid, and vertical era spine cards. Zero horizontal page overflow.
- **LineageView**: interactive directed influence graph with `Focused Lineage` (ego network centered on focus node) and `Full Filtered Graph` (era sub-columns with barycenter ordering), hop depth selector, hub quick chips, shortest-path chain tracer, drag-to-pan SVG Bezier canvas, bottom focus inspector bar, and an accessible vertical mobile hierarchy with toggleable graph canvas.
- **WorldMapView**: pure SVG cartographic map with projected vector coastlines, graticule grid, astrolabe compass rose, centroid-labeled city hubs, arched influence route arcs, regional zoom presets, optional `Time slice` year scrubber (`-650` to `2020`, skipping year 0), and an accessible Location Roster sidebar.
- **GridView**: responsive 1/2/3/4 column filterable directory sharing all `TopBar` state, sort selector (`Chronological`, `A-Z`, `Most Cited`), active filter chips, and pagination (`24` per page with Show more).
- **LearningPathsDock**: non-blocking collapsible bottom-right dock (desktop) or bottom sheet (mobile) opened via `Paths` or `?path=<id>`. Displays 5 curated primary-verified tracks with completion bars synced to `provenance:read`, step focus notes, recommended view switcher, and `Previous` / `Mark read & Next` footer.
- **BiographyDrawer**: right slide-over drawer (`540px`) on desktop, rounded bottom sheet (`88dvh`) on mobile. Displays lazy-loaded 4-part brief or archival stub notice, `Trace lineage`, `Locate on map` (when geocoded), `Guided paths` chips, core works, contemporaries strip, historical connections, primary citations, SVG study card export, print trigger, and pre-filled GitHub Issue links.

## Accessibility and interaction

- Keyboard shortcuts: `/` focuses search, `Esc` closes drawer then Learning Paths dock, `+`/`-` adjusts timeline zoom.
- Visible focus rings using `--accent-primary`.
- Explicit `id` and `name` attributes on form inputs and selects.
- Active view uses `aria-current="page"` plus both background fill and bottom border indicator (WCAG 1.4.1).
- Touch targets on mobile are at least `34px`-`44px` tall.
- Every icon-only control includes `aria-label`; toggle chips use `aria-pressed`.
- Minimum responsive width verified at `390px` (mobile) and `1440px` (desktop) across all four views, dock, and drawer.
- `@media print` hides navigation chrome and the Learning Paths dock and renders a clean ink-friendly study sheet for the open biography.

## CLI or TUI output conventions

Status: N/A (web application; build and linter scripts print concise plain-text diagnostics to stdout/stderr with standard exit codes `0`/`1`).
