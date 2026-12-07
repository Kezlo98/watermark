# Design Guidelines (Light)

The light theme keeps the same direction, type, spacing, motion and signature as the dark theme in [design-guidelines.md](design-guidelines.md). This file lists only what differs, for the Tide style. Classic light keeps the `.light` tokens: page `#FAFAFA`, card `#FFFFFF`, raised `#F4F4F5`, text `#171717`, `#525252`, `#737373`, hairline `#171717` at 8%, accent Stream `#0F766E`. The theme class `.light` on `<html>` swaps the tokens in `frontend/src/style.css`; components never branch on theme except for status text shades.

## Color

The ramp is graphite with the same cool tint as dark Tide. Tokens are in `.light[data-style="tide"]`.

| Role | Light | Token |
|------|-------|-------|
| Page | `#F6F7F8` | `--background` |
| Card, popover | `#FFFFFF` | `--card`, `--popover` |
| Raised (hover, input, active) | `#EEF0F2` | `--raised`, `--secondary`, `--muted`, `--accent` |
| Sidebar | `#EEF0F2` | `--sidebar` (active row `#FFFFFF`, `--sidebar-accent`) |
| Inset | `#E4E7EB` | `--deep` |
| Hairline | `#DDE1E6` | `--border` (inputs `#CDD2D8`, hover `#B9BFC7`) |
| Primary text | `#14171A` | `--foreground` |
| Secondary text | `#4B535C` | `--foreground-secondary` |
| Muted text and icons | `#5F6770` | `--muted-foreground` |

- Lag signature darkens to hold contrast on white: data blue and primary `#1A6DAA` (5.5:1 on white, white on it 5.5:1), lag orange `#A55A08` (5.2:1 on white, 4.8:1 on the page), danger `#B3261E`. Pink `#E5608F` stays the logo only.
- Components that need readable status text use the `*-foreground` status classes in light and the plain ones in dark (`text-status-rebalancing-foreground dark:text-status-rebalancing`). Healthy is `#157A3A` in Tide light (5.0:1 on white).
- Every accent preset has its light shade in `.light[data-accent]`; the **Tide** preset is `#1A6DAA` and **Stream** is `#0F766E` (explicit `.light[data-style="tide"][data-accent="stream"]` block). White text on any of them reaches 4.5:1.

## Depth

Light themes have neutral, small shadows: `0 1px 2px rgba(0,0,0,0.05)` on cards (already part of `glass-panel`). Floating menus and dialogs use the popover surface with a hairline ring. No colored shadows, no glow.

## Gauge

The gauge track is the hairline color (`--gauge-track`), the end-offset tick is primary text (`--gauge-mark`), and the committed fill is the accent. Lag gaps use the light lag orange and danger above.

## Scrollbars

Dark mode styles the scrollbar to a hairline-colored thumb. Light mode uses the native scrollbar.

## Checks before shipping a light screen

- Muted text is for meta only; body text is primary or secondary.
- Raised surfaces are visible against the page: the active nav row (white) reads against the sidebar (`#EEF0F2`) through its hairline.
- Keyboard focus shows the accent ring on every control.
- Switching style, theme and accent in Preferences changes tokens only, with no layout shift.
