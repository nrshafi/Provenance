# Architecture context

> Template instructions. Replace every `[placeholder]` with confirmed decisions. If an optional section does not apply (for example auth or database in a local CLI tool), set `Status: N/A` with a one-line reason and remove unused placeholders. Remove this block once approved.

## Stack

| Layer | Technology and version | Role |
| --- | --- | --- |
| Language / runtime | [e.g. Go 1.24 / TypeScript 5.8 / Python 3.12 / Kotlin] | [Primary execution runtime] |
| Framework / toolkit | [e.g. Wails v3 / React + TanStack / FastAPI / Standard library] | [Core application structure] |
| UI / interface | [e.g. Tailwind CSS / Jetpack Compose / CLI flags / N/A] | [User or caller interface] |
| Data / storage | [e.g. SQLite / PostgreSQL / Local JSON files / N/A] | [Persistence layer] |
| Build / packaging | [e.g. Bun / Vite / Go build / Gradle / PyInstaller] | [Build and release pipeline] |
| Testing | [e.g. Vitest / Go test / Pytest / JUnit] | [Automated verification] |

## System boundaries

Map top-level directories or modules to single, clear responsibilities.

- `[path/]` owns [responsibility and what stays out of this module]
- `[path/]` owns [responsibility]
- `[path/]` owns [responsibility]
- `[path/]` owns [responsibility]

## Data flow

Summarize how inputs enter the system, get processed, and produce outputs or side effects.

1. [Entry point, e.g. UI action, CLI args, HTTP request, event hook]
2. [Validation and core domain logic]
3. [Persistence, external call, or output rendering]

## Storage and persistence (optional)

Status: [Active | N/A (reason)]

- [Primary store, e.g. SQLite database] holds [metadata, records, relational state].
- [File or object store, e.g. local app data dir or blob storage] holds [media, exports, large artifacts].
- [Config or cache] holds [user settings, transient state].

## Auth, permissions, and security (optional)

Status: [Active | N/A (reason)]

- Authentication. [How identity is verified, or N/A]
- Authorization. [Ownership, roles, or OS permission model]
- Secrets and sensitive data. [Where secrets live and what must never be logged or committed]

## External integrations (optional)

Status: [Active | N/A (reason)]

- [Service, SDK, or OS API] used for [purpose], with failure behavior [retry, fallback, or fail-fast].

## Invariants

Rules the codebase must never violate. Breaking any invariant blocks unit completion.

1. [Invariant one, e.g. Core domain logic has zero dependency on UI or transport layers]
2. [Invariant two, e.g. External inputs are validated at system boundaries before use]
3. [Invariant three, e.g. Long-running work never blocks the UI thread or request handler]
4. [Invariant four]
