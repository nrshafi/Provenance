# Code standards

> Template instructions. Fill in the rules and exact verification commands for this project's stack during initialization. Mark unused sections `N/A`. Remove this block once approved.

## General principles

- Keep modules, functions, and types small and focused on one responsibility.
- Fix root causes instead of stacking patches or silent fallbacks.
- Keep unrelated concerns separated across system boundaries defined in `context/architecture.md`.
- Prefer explicit, readable code over clever abstractions or premature generalization.
- Delete dead code, unused imports, and temporary debug output before finishing a unit.

## Language and typing rules

- Primary language rules. [e.g. Strict compiler/typechecker flags, null safety, immutability defaults]
- Boundary validation. Validate and parse all external input (user input, files, env vars, network payloads) at entry points before domain logic runs.
- Error handling. [e.g. Return explicit errors or typed results; never swallow exceptions silently; include actionable context]

## Framework and runtime conventions

- [Convention one specific to the chosen framework, OS SDK, or runtime]
- [Convention two]
- [Convention three]

## Interfaces, APIs, and state (optional)

Status: [Active | N/A]

- Request or command handlers validate input and enforce permissions before mutating state.
- Return predictable, consistent output shapes and error codes.
- Keep side effects (network, disk, clock, randomness) isolated behind clear boundaries so core logic stays testable.

## Data and storage rules (optional)

Status: [Active | N/A]

- [Rule one, e.g. Use parameterized queries or typed query builders; never interpolate raw strings into SQL]
- [Rule two, e.g. Keep schema migrations deterministic and versioned]
- [Rule three, e.g. Store large blobs or generated files on disk/object storage rather than inside relational tables]

## UI and styling rules (optional)

Status: [Active | N/A]

- Use the semantic tokens and layout rules from `context/ui-context.md` instead of hardcoded values.
- Keep presentation logic separate from business logic and persistence.

## Testing standards

- Write tests for core domain logic, boundary validation, and regression fixes.
- Prefer fast deterministic tests; mock only external I/O boundaries when needed.
- [Any project-specific test layout or naming convention]

## Verification commands

Run these commands to verify each unit. Replace placeholders with exact commands for this project or mark `N/A` if a check does not exist.

- Install dependencies. `[command or N/A]`
- Format check. `[command or N/A]`
- Lint. `[command or N/A]`
- Typecheck. `[command or N/A]`
- Build. `[command or N/A]`
- Test. `[command or N/A]`

## File organization

- `[folder/]` holds [what belongs here]
- `[folder/]` holds [what belongs here]
- `[folder/]` holds [what belongs here]
- `[folder/]` holds [what belongs here]
