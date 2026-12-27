# Agent instructions

This repository uses a spec-driven context layout under `context/`. Follow these rules regardless of which coding agent or editor you run in.

## Required reading order

Read these files in order before writing code or making architectural decisions:

1. `context/project-overview.md` (product definition, goals, features, and scope)
2. `context/architecture.md` (stack, module boundaries, data flow, and invariants)
3. `context/ui-context.md` (visual design tokens, domain palettes, typography, and layout rules)
4. `context/code-standards.md` (language, style, testing, and verification commands)
5. `context/ai-workflow-rules.md` (scoping, protected paths, git hygiene, and completion gates)
6. `context/progress-tracker.md` (current status, completed units, decisions, and review items)

For bulk figure additions, follow the [500-figure expansion runbook](context/adding-500-figures.md) after the required reading. It covers staged intake, UI and motion checks, and handoffs between agents.

Update `context/progress-tracker.md` after each meaningful implementation change. If implementation changes scope, architecture, or standards, update the relevant context file before continuing.

## Project-specific rules (Provenance)

- **Hard non-goals.** Never add a backend, Cloudflare Worker, user accounts, cloud sync, Vite, WASM, or Blood toolchain. Never include post-2020 or living figures (`deathYear <= 2020`). Never auto-write or infer prose on `seeded_pending` stubs. Never cite weak narrations, Isra'iliyyat, folklore, or blocklisted secondary domains. Never depict Prophets or Sahabah, and never add external portrait photos, audio, or video files.
- **Protected data.** `data/prophets-and-sahabah/` is strictly manual-only. Import scripts such as `scripts/ingest-wikidata.ts` must only write to `data/stubs/`.
- **Browser verification.** Use `ego-browser` exclusively (`ego-browser skill` / `ego-browser nodejs`) for any browser inspection, testing, or visual QA. On Windows PowerShell 5.1, write UTF-8 `.mjs` round scripts and pass their `file:///` URL to `ego-browser nodejs -e`.
- **Cloudflare deployment.** Use `wrangler` targeting account `shafi.origin@gmail.com` only: set `CLOUDFLARE_ACCOUNT_ID=004edbba5c2bcea9f103ae2111889af7` before every `wrangler` command. Never deploy to any other account visible under the token.
- **Pure Bun toolchain.** Pin Bun `1.5.0` in `package.json` `engines` and `.bun-version`. Always run `scripts/build.ts` (`bun run build`), which runs `lint-data.ts` and `bun test` before compiling split hashed JSON and bundling `src/index.html`.
- **Verification commands.**
  - `bun run lint:data`
  - `bun run typecheck`
  - `bun test`
  - `bun run build`

## Documentation and API verification

Do not rely on model memory or guesswork for external APIs, libraries, frameworks, SDKs, or CLI tools. Training data drifts behind installed versions.

### Verification hierarchy

1. Check installed versions first in `package.json` and lockfiles.
2. Query official documentation in this priority order:
   - Priority 1. Project or package CLI tools (`<tool> --help`).
   - Priority 2. Context7 MCP (`resolve-library-id` then `query-docs`).
   - Priority 3. Direct web fetch of official documentation or targeted web search.
3. Halt when documentation is unavailable instead of writing code on unverified assumptions.

### Additional standards

- Treat local type definitions and compiler errors as ground truth when docs diverge from installed code.
- Never guess CLI flags. Inspect `<command> --help` first.
- Record doc URLs, CLI commands, or queries in `context/progress-tracker.md` when introducing new external API patterns.
