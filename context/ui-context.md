# UI and interface context

> Template instructions. This file is optional. If the project is a headless service, library, or script without a visual or interactive interface, set `Status: N/A` below with a one-line reason and leave the rest blank. For CLI or TUI projects, keep only the CLI/TUI output conventions and mark visual sections `N/A`. Remove this block once approved.

Status: [Active | N/A (reason)]

## Visual direction and theme

[Describe the visual tone, supported modes such as light, dark, or system-follow, density, and platform native conventions.]

## Design tokens

Define semantic tokens (CSS custom properties, theme structs, Compose/Material tokens, or palette constants). Avoid hardcoded raw color values in components.

| Role | Token name | Light value | Dark value |
| --- | --- | --- | --- |
| Background | `[token]` | `[value or N/A]` | `[value or N/A]` |
| Surface | `[token]` | `[value or N/A]` | `[value or N/A]` |
| Primary text | `[token]` | `[value or N/A]` | `[value or N/A]` |
| Muted text | `[token]` | `[value or N/A]` | `[value or N/A]` |
| Accent | `[token]` | `[value or N/A]` | `[value or N/A]` |
| Border | `[token]` | `[value or N/A]` | `[value or N/A]` |
| Error | `[token]` | `[value or N/A]` | `[value or N/A]` |
| Success | `[token]` | `[value or N/A]` | `[value or N/A]` |

## Typography and scale

| Role | Font or system family | Token or style |
| --- | --- | --- |
| Primary UI text | [e.g. System UI / Inter] | `[token or scale]` |
| Monospace / code | [e.g. JetBrains Mono / system mono] | `[token or scale]` |

## Spacing, radius, and motion

- Spacing scale. [e.g. 4px base grid]
- Corner radius. [e.g. Small controls, cards, overlays]
- Motion. [e.g. Fast state transitions, respect reduced-motion preferences]

## Component system and icons

- Component primitives. [e.g. Native OS controls, custom primitives, Material 3, or component library path]
- Icons. [e.g. Icon set, stroke weight, standard sizes]

## Layout patterns

- [Primary screen or window layout]
- [Navigation pattern]
- [Dialogs, drawers, or empty/loading/error states]

## Accessibility and interaction

- Keyboard navigation. [Focus order, shortcuts, escape handling]
- Contrast and sizing. [Minimum contrast targets, touch or click target sizes]
- Responsive or window bounds. [Minimum viewport or window width, overflow rules]

## CLI or TUI output conventions (optional)

Status: [Active | N/A]

- Output streams. [Write primary output to stdout and diagnostics or errors to stderr]
- Formatting. [Plain text, JSON flag support, exit codes, NO_COLOR support]
