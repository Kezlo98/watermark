# Design Guidelines (Light)

The light theme keeps the same direction, type, spacing, motion and signature as the dark theme in [design-guidelines.md](design-guidelines.md). This file lists only what differs. The theme class `.light` on `<html>` swaps the tokens in `frontend/src/style.css`; components never branch on theme except for status text shades.

## Color

The ramp is graphite, as grey as the dark one.

| Role | Light | Token |
|------|-------|-------|
| Page | `#FAFAFA` | `--background` |
| Card, popover | `#FFFFFF` | `--card`, `--popover` |
| Raised (hover, input, sidebar) | `#F4F4F5` | `--secondary`, `--muted`, `--accent`, `--sidebar` |
| Active nav row | `#FFFFFF` | `--sidebar-accent` |
| Hairline | `#171717` at 8% | `--border` (inputs 12%, hover 16%) |
| Primary text | `#171717` | `--foreground` |
| Secondary text | `#525252` | `--foreground-secondary` |
| Muted text and icons | `#737373` | `--muted-foreground` |

- Semantic colors darken so they hold contrast on white: healthy `#16A34A` (text `#15803D`), warning `#B7791F` (text `#92400E`), danger `#DC2626` (text `#991B1B`), info `#0E7490`. Components that need readable text use the `*-foreground` status classes in light and the plain ones in dark (`text-status-healthy-foreground dark:text-status-healthy`).
- The accent is a darker shade of the dark one so white text on it, and the accent as ink on white, both reach 4.5:1. Stream is `#0F766E`. Every preset has its light shade in `.light[data-accent]`.

## Depth

Light themes have neutral, small shadows: `0 1px 2px rgba(0,0,0,0.05)` on cards (already part of `glass-panel`). Floating menus and dialogs use the popover surface with a hairline ring. No colored shadows, no glow.

## Gauge

The gauge track is the hairline color (`--gauge-track`), the end-offset tick is primary text (`--gauge-mark`), and the committed fill is the accent. Warning and danger gaps use the same tones as in dark.

## Scrollbars

Dark mode styles the scrollbar to a hairline-colored thumb. Light mode uses the native scrollbar.

## Checks before shipping a light screen

- Muted text is for meta only; body text is primary or secondary.
- Raised surfaces are visible against the page: the active nav row (white) reads against the sidebar (`#F4F4F5`) through its hairline.
- Keyboard focus shows the accent ring on every control.
- Switching theme and accent in Preferences changes tokens only, with no layout shift.
