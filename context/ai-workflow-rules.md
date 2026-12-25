# AI workflow rules

> Template instructions. Confirm project-specific split rules, protected files, and verification commands during initialization. Remove this block once approved.

## Approach

Build this project incrementally using a spec-driven workflow. The files in `context/` define what to build, how to build it, and current progress. Implement against those specs rather than inventing unspecified features.

## Scoping rules

- Work on one cohesive feature unit at a time.
- Prefer small, verifiable increments over wide speculative rewrites.
- Do not mix unrelated refactors, formatting sweeps, or extra features into a unit.

## When to split work

Split an implementation step if it combines any of the following:

- Changes across unrelated system boundaries (for example UI layout changes and storage schema migrations).
- Multiple independent commands, screens, or endpoints.
- Unspecified behavior that first needs a decision in `context/`.

If a change cannot be verified end to end quickly, split it into smaller units.

## Handling missing or ambiguous requirements

- Do not invent product behavior omitted from `context/`.
- When a requirement is ambiguous, clarify it with the user and update the relevant context file before implementing.
- Log unresolved non-blocking questions under `Open questions` in `context/progress-tracker.md`.

## Protected files and paths

Do not modify these paths unless the user explicitly asks:

- [e.g. Generated vendor or UI primitive directories]
- [e.g. Lockfiles outside intentional dependency updates]
- [e.g. Secret or local environment files such as `.env*`]
- Third-party dependency internals.

## Git and change hygiene

- Keep working changes scoped to the active unit.
- Never revert, reset, or overwrite unrelated uncommitted changes in the working tree.
- Never run destructive git commands (such as `git reset --hard`, `git clean -fd`, force pushes, or branch deletion) without explicit user approval.
- Never commit secrets, API keys, tokens, or private local config files.
- [Commit preference, e.g. Commit only when requested, or make small focused commits per verified unit]

## Keeping context in sync

Update the relevant context file before continuing whenever implementation changes:

- Feature scope or core user flow (`context/project-overview.md`)
- Stack, module boundaries, storage, auth, or invariants (`context/architecture.md`)
- Design tokens, layout, or interface conventions (`context/ui-context.md`)
- Code conventions or verification commands (`context/code-standards.md`)

## Before moving to the next unit

Verify every item below before marking a unit complete:

1. The unit works end to end within its defined scope.
2. No invariant in `context/architecture.md` was violated.
3. All active verification commands in `context/code-standards.md` (format, lint, typecheck, build, test) pass.
4. No unintended edits or stray debug artifacts remain in the diff.
5. `context/progress-tracker.md` records the completed unit, date/time, any architectural decisions, and doc citations.
