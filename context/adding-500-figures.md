# Agent runbook: add 500 figures without losing the map, tree or motion

Read `AGENTS.md` and its six context files in order first. This is a rollout plan, **not evidence that the UI already handles 612 figures**. Do not import all 500 and inspect the result at the end. A green build checks data and code, not frame rate or visual alignment.

## 1. Establish the starting point

At the time of writing: 112 figures (91 verified, 21 pending), 88 dated and mapped, 24 sequence-only. The target is **500 net new, unique people**, or 612 total from that baseline. Recount before starting or resuming. Promotions, aliases, duplicate identities and rejected imports do not count. Track new verified and pending figures separately. If the request is for 500 biographies, stubs do not satisfy it.

- Assign one agent to integrate batches. Reserve non-overlapping candidate lists by identity, not just era or domain. Share a ledger of canonical name, aliases, QID if available, slug, source, owner, status, batch and rejection reason. Keep research notes outside the compiled data directories.
- Run the four checks below on the unchanged project with Bun 1.5.0. Record pre-existing failures, counts, index size and browser measurements. Keep a known-good checkpoint. Do not change the data and renderer in the same unit.
- Use a pilot of 10, then 15 more, then 19 batches of 25. That is 500 accepted additions. Check every batch. Repeat the full density test at +25, +100, +250 and +500 (137, 212, 362 and 612 total from this baseline). Shrink batches if a single era, city or person gains many links.

## 2. Prove the layout can scale before importing

Use test-only objects in memory, never fake records under `data/` or `dist/`. In a dedicated test, load the index with `compileDataset` as in `tests/explorers.test.tsx`. Build deterministic `CompactFigureIndexEntry` fixtures with unique test slugs, empty link arrays and explicit test edges. Do not copy protected people, invent history for real people or generate stub prose. Exercise both a realistic distribution and these worst cases:

| Fixture | Check |
| --- | --- |
| 500 extra entries across existing eras; long Latin and Arabic labels, some missing birth years | Every slug reachable once, correct ordering, finite layout coordinates, no clipped names or years. |
| Many entries in one era and overlapping lifespans; one source with 50 targets, multiple parents, cross-era links and isolated nodes | No lost or fabricated edges, measured arrow tips clear labels, Compare lanes remain reachable. |
| 100 people at one coordinate, 100 close together, some unmapped; sparse and dense links | No inaccessible figures, false travel routes or invisible hit targets. Check both `spreadPins` and `clusterMapFigures`; they are different algorithms. |
| Branches that converge, a cycle and a filtered-out intermediary | Journey terminates, follows recorded direction, never bridges missing nodes. Lineage paths are directed. |

Use `tests/chronology.test.tsx`, `tests/explorers.test.tsx`, `tests/world-map.test.ts` and `tests/lineage-graph.test.ts` as patterns. Test narrow and wide layouts. For browser stress testing, use an isolated non-shipping harness with the same in-memory props. Never wire fake data to a production route. Repeat on the real dataset at each checkpoint. Static React markup cannot validate font measurement, pointer interaction or animation.

**Known scaling traps:**

- `tests/lint-data.test.ts` currently asserts `datedWithCoords.length === 88`. The first geocoded addition will break that snapshot. Before the first batch, in a separate reviewed test change, preserve coverage for existing geocoded slugs and verify the expected new mapped set against the reviewed batch. If every dated record has sourced coordinates, also compare mapped and dated counts. Never weaken the check to “greater than zero”, invent coordinates or change expected values blindly. Keep protected-sequence and learning-path assertions intact.
- `src/engine/map-network.ts` tries up to 160 positions per pin, checking prior pins. That is not a guarantee of separation. `WorldMapView.tsx` also renders many SVG paths and interactive points. A passing cluster test does not establish that Influence is usable. If dense points collide, stop and address screen-space grouping or an accessible hub picker separately. Do not jitter stored coordinates.
- `InfluenceTree.tsx` measures rendered labels. Preserve the measurements, straight arrow approaches and cross-era navigation. If rendering is slow, profile before changing layout. Keep stable slug/edge keys, avoid repeating layout on hover, and limit animation work to visible or highlighted links before considering more invasive changes. Do not remove links, shorten real names, hide overflow or disable motion globally to pass QA.

## 3. Prepare a reviewed batch

Use `scripts/schema.ts` (`FigureRecord`), `data/eras.json` and existing records as the source of truth. Check **all three** data directories for the same slug, QID, transliterations, names and life dates. Resolve homonyms before import. Preserve published slugs: links, bookmarks, read progress and learning paths use them.

**Eligibility:** use only deceased, dated figures with a supported death year no later than 2020. No year zero. BCE years are negative. Birth may be `null`, otherwise it cannot follow death. Do not make up dates or use `sequence_only` as a workaround. Use the existing non-protected domains `islamic_scholars`, `scientists_inventors`, `philosophers_thinkers`, `rulers_builders`. Never automate changes to `data/prophets-and-sahabah/` or put protected figures elsewhere. Do not weaken `data/blocklist.json`.

### Metadata-only intake

Prepare a reviewed JSON array outside `data/` matching `RawWikidataRow` in `scripts/ingest-wikidata.ts`. Required fields: `qid`, `label`, `domain`, `region`, `birthYear`, `deathYear`. Optional: `arabicLabel`, `civilization`, `coreWorks`, `transliterations`, `coordinates: {lat, lng}`. Use a supported Latin label for slug generation and retain the actual Arabic name in `arabicLabel`. Verify domain, identity, dates and coordinates independently. Omit uncertain coordinates rather than using a capital or `(0,0)`.

From the repo root, with a real, reviewed fixture and a reserved output filename:

```sh
bun run ingest:wikidata -- --fixture /tmp/provenance-batch-001.json --out data/stubs/expansion-001.json
```

Only write importer output to `data/stubs/`. The importer skips protected/curated slugs and merges by slug **only in the selected output file**. It does not deduplicate across other stub files or correct existing rows on rerun. Compare input identities with emitted records, not just the summary count. Check generated slug, era, missing coordinates and skipped rows. Keep `seeded_pending`, `brief: null`, `citations: []` and empty relationship arrays on intake. Never write, infer or paste prose into a stub.

### Verified biographies and links

Use `data/curated/` for reviewed `primary_verified` records. Require all four brief sections (`whoTheyWere`, `whatTheyContributed`, `whyStillKnown`, `shapedLaterLife`) and at least one valid primary citation with title, allowed source type and precise location. Verify the evidence, not just the URL. No weak narrations, Isra'iliyyat, folklore, blocked sources, depictions or external media. Promote only after review: remove the matching stub and add the curated record with the same slug in one change. Only verified records may enter learning paths.

For documented **A influenced B**, use `A.influenced: ["b"]` or `B.influencedBy: ["a"]` with the actual canonical slugs, preserving existing entries. `buildDirectedEdges` deduplicates the same direction. Never reverse the direction to fill both lists. Record source evidence for each new edge in the review ledger. Shared cities, eras, professions or succession are not evidence. Leave unsupported links empty. Treat unknown-slug warnings as blockers even when lint exits successfully. Check self-links, accidental cycles and impossible chronology manually.

## 4. Gate every batch

Run from the root, in order. Stop on failure. `build` intentionally repeats lint and tests before compiling the hashed index and lazy biography files.

```sh
bun run lint:data
bun run typecheck
bun test
bun run build
```

Reconcile added slugs, verified/pending totals, mapped/unmapped counts, new edges and index size against the ledger. Confirm existing records did not disappear. Never edit generated hashes, manifests or bundles manually.

### Browser acceptance: `ego-browser` only

Use the same browser, viewport, theme and device conditions as baseline. Test **1440×900** and **390×844**, both themes, normal and reduced motion. At milestones also resize across 740px and 768px. Use the existing preview. If `ego-browser` is unavailable, record **browser QA blocked**, hand off to an equipped agent and do not call the batch visually verified or advance to the next batch.

| Surface | Exercise and pass criteria |
| --- | --- |
| Tree and Compare | Jump first → busiest → last era; hover, keyboard-focus, filter, clear and resize after fonts load. Arrows still meet labels, no invented ancestry, no blank bands or replay storm. Pan/zoom Compare and scrub the mobile year control across BCE/CE. |
| Influence | Select a busy hub and an isolated figure. Check named points, incoming/outgoing colors, direction, hover and keyboard access. Scroll at the pointer, drag, reset and change region. No missed input, detached arrows or disappearing selection. Shared coordinates must not imply travel. |
| Explore and Journey | Search a crowded place, open a person, change year, step forward/back through a branching journey and test no results. All people remain discoverable through the roster. No cycles, stale highlights or skipped links. |
| Lineage and Grid | Check direct links, graph depth, all matches, path tracing and return navigation. Sort, filter, load more and reach a last-batch figure. No page-wide overflow or unreachable controls. |
| Reader and state | Open an old and a new direct link, a verified brief and a pending notice. Check Arabic search, bookmarks, read status and learning paths. No missing lazy files, failed requests or console errors. |

**Motion and performance:** repeat the same scroll, hover, map zoom and Journey sequence three times before and after. Record median time to usable view, longest interaction pause, frame intervals during movement and rendered node/path counts. Compare like-for-like, including a dense case. As a suggested investigation threshold, pause on a repeatable slowdown over 20% versus baseline, any new visible freeze, or worsening work after repeated mode switches. This is a review trigger, not a measured project guarantee. Normal motion must remain smooth and directional; reduced motion must suppress pulses and entry animations while leaving arrows, labels and controls usable. Never animate pointer panning.

## 5. Stop, isolate and hand off

If a gate fails, freeze intake. Reproduce with the smallest subset in an isolated fixture, distinguish invalid data from layout or animation cost, and add a regression test before fixing the affected layer. Keep unrelated work intact. Do not reset the shared tree or silently discard valid people. Re-run all gates on the full batch after repair.

Update `context/progress-tracker.md` after each meaningful change. Refresh dataset counts in `README.md` and `context/project-overview.md` when the accepted totals change. Use this handoff for the next agent:

```text
Batch / owner / date UTC / last accepted checkpoint:
Starting total + net new = ending total; cumulative new / 500:
Verified / pending / promoted / duplicates / rejected / deferred:
Mapped / unmapped / new directed links / evidence ledger:
Changed files / reserved next batch / outstanding conflicts:
Lint (including warnings) / typecheck / tests / build / index bytes:
Browser sizes / themes / motion / before-after measurements:
Decision: accepted | blocked; reason and next action:
```
