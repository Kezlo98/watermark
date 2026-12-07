# Design Guidelines

Watermark is a desktop Kafka client for developers and operators who inspect clusters, topics and consumer lag every day. The interface is exact, nocturnal and unhurried under load. Its world is the tide gauge: Kafka's high watermark is the high-water mark.

The dark theme is the default. The light theme is in [design-light-guidelines.md](design-light-guidelines.md). Tokens live in `frontend/src/style.css`; this file explains how to use them.

## Color

Every surface comes from one graphite ramp. Color lives in the accent, in status, and in the lag signature, never in backgrounds.

| Role | Dark | Token |
|------|------|-------|
| Sidebar (deepest) | `#0F0F10` | `--sidebar` |
| Page | `#141415` | `--background` |
| Card, popover | `#19191B` | `--card`, `--popover` |
| Raised (active row, input, hover) | `#232325` | `--secondary`, `--muted`, `--accent`, `--sidebar-accent` |
| Hairline | `#EDEDED` at 8% | `--border` (inputs 12%, hover 16%) |
| Primary text | `#EDEDED` | `--foreground` |
| Secondary text | `#A1A1A6` | `--foreground-secondary` (`text-foreground-secondary`) |
| Muted text and icons | `#85858B` | `--muted-foreground` |

Rules:

- Three text roles only: primary, secondary, muted. Muted is for meta and captions.
- Depth comes from surface steps and hairlines. No shadows in dark, no glass, no blur, no grain.
- No gradients, no gradient text, no colored glows or colored shadows.
- Semantic colors only carry meaning and are toned to sit in the ramp: healthy `#4CC38A`, warning `#D9A441`, danger `#E5484D`, info `#62A8C7`. Use `status-*` and `semantic-*` classes, never raw Tailwind palette colors.

### Accent

One accent, used rarely: the primary action, the selection, the focus ring, the committed-offset fill and one key figure. The default is **Stream** teal `#3AAFA9`. Presets in Preferences switch it (Stream, Ocean, Indigo, Violet, Rose, Coral, Amber, Lime, Phosphor, Graphite); a stored choice is kept.

- A preset overrides only `--primary` and `--primary-foreground` (`:root[data-accent]` for dark, `.light[data-accent]` for light). Ring, sidebar primary and the brand icon tone follow through `var(--primary)`.
- Text on the accent reaches 4.5:1. Dark accents take near-black ink, light shades take white.
- Anything that must follow the accent uses `text-primary`, `bg-primary` or `currentColor`, never a hex.

## Typography

| Use | Face | Size / weight |
|-----|------|---------------|
| Interface | Geist Variable | 14 body, 13 secondary, 12 meta |
| Figures, offsets, ids, code | Geist Mono Variable | tabular, 12 to 14 |
| Page title | Geist | 20 to 24, 500 |
| Section title (`SectionTitle`) | Geist | 14, 500, secondary text |
| Field label (`FieldLabel`) | Geist | 14, 500, secondary text |
| Card figure (`MetricCard`) | Geist Mono | 30, 500 |

- Weights 400 and 500 only. No 700 to 900, no italic emphasis.
- Sentence case everywhere. No uppercase and no wide tracking on labels. Keycaps (`kbd`) are the one small exception in size, not in case.
- Numbers use `tabular-nums` and one format per screen (`1,204,311`).
- Fonts are bundled through `@fontsource-variable/geist` and `@fontsource-variable/geist-mono`. No CDN imports.
- The Monaco viewers read the code font from the settings store (`codeFont`, default Geist Mono Variable).

## Spacing and layout

- 4px grid: 4, 8, 12, 16, 20, 24, 32, 40, 48.
- Sidebar 264 wide, top bar 56 tall, page padding 24 to 32, content capped around 1440 to 1600.
- Navigation rows are 36 tall with 2 between them; icons share one column, the label starts on one line.
- Space inside a group is smaller than space between groups. Sibling cards share one padding (20).
- Radius: keycap and tag 4 to 6, control and row 8 to 10, card 12, panel and dialog 12 to 16. Inner radius is outer minus padding, never below 4.

## Components

- **Surfaces**: `glass-panel` is a plain card (card color, hairline, 12px radius; a 1px neutral shadow in light only). `glass-sidebar` is the deepest surface with a hairline.
- **Buttons**: default is the accent fill; `secondary` is raised with a hairline; `outline` and `ghost` stay neutral. Height 32 (36 large). Press scales to 0.98.
- **Navigation active state**: raised surface step with a hairline and primary text. No tinted background, no dot, no side bar.
- **Tabs**: active is primary text with a 2px accent underline.
- **Icons**: `Icon`, Phosphor, `regular` weight everywhere, 16px by default. Tone follows the text role: default, muted, brand (accent), plus success, warning, danger, info for status only.
- **Status**: `StatusBadge` is a 6px dot plus text. It pulses only for rebalancing, the one state in motion.
- **Stat cards**: `MetricCard` is a label, a large tabular figure and a change with its reference. No icon tile, no sparkline.
- **Empty states**: a muted icon, a headline, one sentence, at most one action.
- **Search**: placeholder "Search", with a keycap for the shortcut.

## Signature: the watermark gauge

`WatermarkGauge` shows where a consumer stands against the log: the **log end offset** is a hairline tick, the **committed offset** is the filled accent segment, and the **lag** is the visible gap between them. The gap takes the warning or danger tone from `lagLevel(lag)` in `lib/lag.ts` (warn from 1,000, critical above 10,000).

- Use it only where lag or offsets are shown. Nowhere else.
- It is a `role="meter"` with a text value ("Lag 12,400").
- Lag thresholds live in `lib/lag.ts`. Do not repeat the numbers in components.

## Motion

- One easing curve, `cubic-bezier(0.22, 1, 0.36, 1)` (Tailwind default here). Hover and press 120 to 180ms, menus and tooltips 160 to 220ms, entrances 300 to 500ms.
- Transition named properties (`transition-colors`, `transition-[transform,opacity]`). Never `transition-all`; never animate width, height or layout.
- Rise on enter is 6 to 12px. No hover scale on cards, no bounce, no looping motion on anything that is not live. Skeletons may pulse while loading.

## Logo

A flat water drop with a horizontal high-water line, drawn with `currentColor` (`components/layout/logo-mark.tsx`) so it follows the accent. The wordmark "Watermark" is Geist 500. No gradient, no glow, no tile.

## Do not

- Add a gradient, glow, glass, blur or grain.
- Tint a surface with the accent or a semantic color.
- Use uppercase tracked labels, emoji, "New" badges, greeting headlines or exclamation marks.
- Put a hex value in a component when a token exists.
- Use the gauge, or any lag color, as decoration.

## Cluster color tags

Clusters can be tagged red, orange, green or purple in Settings. The tag is a small dot beside the cluster name in the selector. The connected state is a status dot, not a tinted bar.
