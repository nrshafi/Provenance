# AI workflow rules

## Approach

Follow the specs in `context/`. Keep changes cohesive, verifiable, and strictly inside Phase 1 scope defined in `context/project-overview.md`.

## Scoping rules

- Work one cohesive unit at a time (schema and data, scripts, pure engine, SVG system, UI views, tests, build QA, deployment).
- Do not mix Phase 2 features (Lineage Graph, World Map, Guided Learning Paths) into Phase 1 builds.
- Keep data fields (`influencedBy`, `influenced`, `coordinates`) clean and optional so Phase 2 can build on them later.

## When to split work

Split a change when it crosses unrelated layers or combines schema changes with unrelated UI polish. Run verification commands after completing each major layer.

## Handling missing or ambiguous requirements

- When operating interactively, ask the user before making a product decision that changes scope.
- When the user explicitly delegates autonomous end-to-end execution, pick the safest option that honors every hard constraint, record it under `Architecture decisions` or `Auto-approved items for post-implementation review` in `context/progress-tracker.md`, and flag it in the final report.

## Protected files and paths

Do not overwrite or auto-generate files in these paths:

- `data/prophets-and-sahabah/` (manual scholarly curation only; never targeted by import scripts).
- `data/blocklist.json` (do not weaken blocklist entries without explicit user review).
- `.env*` and credential files.
- `bun.lock` outside intentional dependency changes.

## Git and change hygiene

- Never commit secrets, tokens, or `.wrangler/` state.
- Keep working tree clean of temporary test artifacts and scratch files (store browser scripts and screenshots outside the repo or inside gitignored temp paths).
- Never run destructive git commands (`git reset --hard`, `git clean -fd`, force push) without explicit user approval.
- Never deploy to any Cloudflare account other than `shafi.origin@gmail.com` (`CLOUDFLARE_ACCOUNT_ID=004edbba5c2bcea9f103ae2111889af7`).

## Keeping context in sync

Update the relevant file under `context/` whenever scope, stack, module boundaries, design tokens, or commands change. Record completed units, decisions, and verified doc citations in `context/progress-tracker.md`.

## Before finishing a unit

1. Changes satisfy every invariant in `context/architecture.md`.
2. `bun run lint:data`, `bun run typecheck`, `bun test`, and `bun run build` pass.
3. Visual QA in Ego browser passes on desktop and mobile with zero console errors or failed requests.
4. `context/progress-tracker.md` reflects current status and review items.
