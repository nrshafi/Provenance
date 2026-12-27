# UI and interface context

Status: Active

## Visual direction and theme

Provenance puts bilingual names and their documented connections directly on the canvas. Use a text wordmark, quiet dividers and open space. No hero illustration, decorative leaves, portrait substitutes, seals or emblems. Never depict historical people. Readers can toggle between two themes stored in `localStorage` (`provenance:theme`):

- **Midnight** (`data-theme="dark"`, default): deep green ink with warm brass accents.
- **Warm Parchment** (`data-theme="parchment"`): daylight archival folio with high-contrast charcoal ink and sepia-bronze accents.

## Design tokens

Tokens are defined as CSS custom properties in `src/styles/app.css` under `[data-theme="dark"]` and `[data-theme="parchment"]`. Components reference semantic CSS variables instead of raw hex values.

| Role | Token name | Parchment value | Dark value |
| --- | --- | --- | --- |
| Canvas background | `--bg-canvas` | `#F8F5EE` | `#0D1919` |
| Panel surface | `--bg-surface` | `#FFFDF9` | `#132222` |
| Elevated surface | `--bg-elevated` | `#F2EDE2` | `#1F3030` |
| Primary text | `--text-primary` | `#1C222B` | `#F5F1E7` |
| Secondary text | `--text-secondary` | `#475262` | `#B9C9C6` |
| Muted text | `--text-muted` | `#6B7584` | `#92AAA4` |
| Subtle border | `--border-subtle` | `#DDD4C2` | `#283B38` |
| Strong border | `--border-strong` | `#BFB29A` | `#4A625D` |
| Accent primary | `--accent-primary` | `#8C5A1E` | `#E1BD83` |
| Cursor meridian | `--cursor-meridian` | `#9A3B26` | `#E5B869` |

### Domain palettes and shape markers

Color is always paired with a distinct SVG shape so domain encoding remains readable for color-blind users. Use compact outlined silhouettes below 18px and on study cards. Filter rows use detailed 22px markers on soft, domain-tinted backgrounds with trailing checkboxes. Navigation and zoom icons share rounded strokes on a 24-unit grid.

| Domain ID | Label | SVG shape | Parchment value | Dark value |
| --- | --- | --- | --- | --- |
| `prophets_sahabah` | Prophets & Companions | 8-point star (Rub el Hizb) | `#8F6200` | `#EDCC91` |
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

## Spatial and motion system

- Shared `wrap` width caps at 1390px, with responsive outer insets. Directory cards use a 16px gap and 6px radius. Tree nodes have no boxes. Use hairlines and restrained tinted surfaces, with shadows only for elevation.
- Use Newsreader regular and italic for the timeline masthead and medium weight for names. Plus Jakarta Sans carries controls and long-form text; use JetBrains Mono for technical chart labels. Arabic uses Amiri with `dir="rtl" lang="ar"` or equivalent SVG `direction` and `lang`.
- Use the shared `--ease` curve for lift, focus and scale. Path drawing, moving highlights, entry motion, smooth anchor navigation, graph centering and chart jumps respect reduced motion. Never animate the user's pointer pan.

## Views and controls

- `TopBar`: desktop sticky navigation and tool row. On phones, the four views and Paths live in a fixed bottom bar, with saved figures and theme at the top. Search is always accessible. Filters includes multi-domain, multi-region, era, primary-verified and saved-only controls. CE / AH applies across views.
- `Chronology`: default Tree mode. The era rail tracks scrolling and jumps to matching chapters. At 960px or narrower it becomes a locally scrollable strip. Adam (AS) begins the undated sequence. `InfluenceTree` draws directed influence links, not family ties. Consecutive figures sharing a predecessor branch side by side, up to three across or two at 740px and below. Unconnected figures remain visible without invented edges. Hover or focus to trace connections. Use the branch count to follow incoming and outgoing links, including those crossing eras. Select the name to read. The modern chapter ends at 2020 CE.
- Compare (`?compare=1`): at 768px and above `TimelineView` provides a virtualized lifespan chart, context strip, group selector, meridian, semantic zoom and minimap. Narrower screens use a continuous year slider over dated records, skipping year zero. Existing chart links with year, zoom or grouping open Compare.
- `GridView`: shared cards with Arabic name, domain, verification and citation information. Sort chronologically, alphabetically or by citation count. Show more adds 24 records.
- `LineageView`: default to direct documented influence, with sources on the left, the selected person in the center and later influences on the right. Place incoming and outgoing arrows in the column headings, never beside individual rows. Stack the subject first on mobile. Offer a figure picker, back navigation, path tracing and an optional graph with scope, depth and zoom controls.
- `WorldMapView`: pair the SVG with a searchable roster of visible locations, stacked below the map on narrow screens. Render locally bundled Natural Earth land rings and keep influence routes off until requested. Cluster by screen distance and explain that numbers count figures. Connections mode fits one documented influence pair, names both people, and points from source to recipient at their actual mapped coordinates. Shared locations use text rather than an invented route. Provide cursor-anchored scroll zoom, region presets, zoom/reset, drag panning, keyboard selection and an optional ±35-year window.
- `LearningPathsDock`: curated tracks, recommended view, steps and read progress. Opening a figure brings the reader above the dock. Keep progress derived from `provenance:read`.
- `BiographyDrawer`: desktop reading panel up to 630px wide or a mobile sheet. The header and text scroll together. Present the four brief sections as continuous prose, or show the archival notice. Keep links to contemporaries, other figures, sources, paths, issue forms, study card export, print and link copy.

## Accessibility and verification

- Use `aria-current`, `aria-pressed`, visible focus rings, descriptive labels, and shape plus color for domains. The background becomes inert while a biography is open. Escape closes the reader before Paths, `/` focuses search, and `+`/`-` operate chart zoom.
- Print only the open reader, without navigation or actions. Preserve the complete cited brief.
- QA targets: desktop 1440×900 and mobile 390×844, no document-level horizontal overflow, no console errors or failed requests. Check both themes, reduced motion, and direct figure links in `ego-browser`.
