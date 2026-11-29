# Design

A modern take on old terminals: dark only, black and white with one lavender accent. Adapted from the owner's Joylang project. If a change needs something this file doesn't cover, add it here in the same change.

## Never

- Light mode or a `prefers-color-scheme` block.
- Cards, filled tiles, pills, box shadows, gradients, rounded-rectangle buttons.
- New accent colors. Lavender is the only one; red only for errors.
- Grey text below 4.5:1 contrast on black (`--dim` is the floor; `--faint` is for lines only).
- Native `<select>` dropdowns. Show small choice sets as underlined words over real radio inputs (`picker()` in `app.js`).
- Unicode arrows and symbols that render unevenly in JetBrains Mono (`←→↑↓`). Use words or ASCII `->`.
- Endless animations except the logo cursor.
- Third-party requests (fonts, CDNs, analytics).

## Tokens (`styles.css`)

| Token | Value | Use |
|---|---|---|
| `--background` | `#000000` | page |
| `--foreground` | `#fafafa` | main text |
| `--accent-lav` | `#a78bfa` | primary underline, active state, focus, progress |
| `--dim` | `#8b8b94` | secondary text |
| `--faint` | `#52525b` | lines, secondary underlines |
| `--line` | `#27272a` | window rules, separators |
| `--destructive` | `#f87171` | errors, wrong answers |

## Type

JetBrains Mono for everything; VT323 for the logo and headlines. Both self-hosted (Latin subset) in `fonts/`. Interface text is lowercase; explanatory sentences use sentence case.

## Shapes and components

- **The 2px underline is the only accent shape.** Buttons, links, tabs, pickers and quiz options are underlined words. Primary action: lavender underline; secondary: `--faint`, white on hover.
- **Windows**: a 1px `--line` top rule and a dim title row (`#01 tracks` left, meta right). No box.
- **Labels**: small dim text with a 2px underline (lavender for the key section).
- **Progress**: rows of short 2px bars, lavender when done.
- **Diagrams**: preformatted ASCII between two 1px rules.
- **Checkboxes**: real inputs drawn as small outlined squares, filled lavender when checked.

## Layout

Desktop: tracks window left, content right. Below 900px: one column, content first, sticky header, menu button. Tap targets at least 44px on phones.

## Motion

Windows fade up on load; revealed ideas rise in; buttons nudge on press. `prefers-reduced-motion` cuts all of it.

## Accessibility

- Global 2px lavender `:focus-visible` outline; never remove it.
- Semantic elements first; ARIA only where needed.
- The smoke test runs axe (serious and critical issues fail the build).
