# Agent instructions

This repository uses a spec-driven context layout under `context/`. Follow these rules regardless of which coding agent or editor you run in.

## Required reading order

Read these files in order before writing code or making architectural decisions:

1. `context/project-overview.md` (product definition, goals, features, and scope)
2. `context/architecture.md` (stack, module boundaries, data flow, and invariants)
3. `context/ui-context.md` (visual design and interaction rules; skip if marked `N/A`)
4. `context/code-standards.md` (language, style, testing, and verification commands)
5. `context/ai-workflow-rules.md` (scoping, git hygiene, and completion gates)
6. `context/progress-tracker.md` (current status, completed units, decisions, and next steps)

Update `context/progress-tracker.md` after each meaningful implementation change. If implementation changes scope, architecture, or standards, update the relevant context file before continuing.

## Project initialization (template mode)

Check whether the repository is still in template mode before writing code. Template mode is active if `context/progress-tracker.md` has `Status: Template (uninitialized)` or if context files still contain `[placeholder]` markers.

When template mode is active, run this startup sequence in order:

1. Inspect the workspace first. Check existing source files, git status, and dependency manifests (such as `package.json`, `go.mod`, `pyproject.toml`, `Cargo.toml`, `CMakeLists.txt`, or Gradle files) so you do not ask for facts already present in the repo.
2. Interview the user in focused rounds. Group related questions, suggest sensible defaults, and ask only what is missing across these areas:
   - Project goal, target users, core workflow, scope boundaries, and success criteria.
   - Target platform, tech stack, architecture boundaries, persistence or storage, auth or security model, and external integrations.
   - User interface needs (visual tokens, layout, accessibility, or CLI output rules), or confirm `context/ui-context.md` should be marked `N/A`.
   - Code conventions, build/lint/typecheck/test commands, protected paths, and git preferences.
3. Populate every file in `context/`. Replace all `[placeholder]` values with concrete project details. Mark unused optional files or sections explicitly as `N/A` with a short reason instead of leaving blank placeholders or inventing unneeded components.
4. Set `Status: Initialized, awaiting approval` in `context/progress-tracker.md`, summarize the filled context files plus any open questions, and stop.
5. Wait for explicit user approval before writing production code, scaffolding application files, or running state-changing commands. Once approved, set `Status: In progress` in `context/progress-tracker.md` and start the first unit.

## Documentation and API verification

Do not rely on model memory or guesswork for external APIs, libraries, frameworks, SDKs, or CLI tools. Training data drifts behind installed versions.

### Verification scope

- Mandatory for all third-party libraries, frameworks, SDKs, external APIs, and CLI tools.
- Core language standard library features do not require lookups unless checking version-specific behavior.

### Verification hierarchy

1. Check installed versions first. Inspect the project's dependency manifest or lockfile to confirm exact installed major and minor versions before looking up docs.
2. Query official documentation in this priority order:
   - Priority 1. Project or package CLI tools (for example `<tool> --help` or `<tool> docs`).
   - Priority 2. A documentation MCP server (such as Context7) or local documentation index, if configured. If none is available and recurring lookups are needed, recommend adding one.
   - Priority 3. Direct web fetch of official documentation or a targeted web search.
3. Halt when documentation is unavailable. If you cannot verify an external API through the methods above, stop and notify the user instead of writing code on unverified assumptions.

### Additional verification standards

- Treat local type definitions, headers, schemas, or generated stubs as ground truth when documentation diverges from installed code. Run the language type checker or compiler to confirm.
- Never guess CLI flags. Run `<command> --help` or inspect official docs before executing unfamiliar flags.
- Inspect the official migration guide before touching features tied to a recent major-version upgrade of any dependency.
- Record the doc URL, CLI command, or query in `context/progress-tracker.md` whenever you introduce a new external API pattern or dependency configuration.
