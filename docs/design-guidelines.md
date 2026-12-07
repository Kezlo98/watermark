# Design guidelines

Watermark is a desktop Kafka client for developers and operators who inspect clusters, topics and consumer lag every day. The interface is exact, calm and honest under load. Its world is the tide gauge: Kafka's high watermark is the high-water mark.

**Tide** is the default style. **Classic** (the earlier Geist and teal look) stays selectable in Preferences, Appearance, Style. The dark theme is the default; the light theme is in [design-light-guidelines.md](design-light-guidelines.md). Tokens live in `frontend/src/style.css`; this file explains how to use them. Sections below describe Tide; [Classic style](#classic-style) lists what differs.

## How styles are applied

- `style` in the settings store is `"tide" | "classic"`, persisted in `localStorage` as `watermark-style`, applied as `data-style` on `<html>` (the same pattern as `data-accent`). `index.html` ships `data-style="tide"` so the first paint has no flash.
- Tide tokens live in `:root[data-style="tide"]` (dark) and `.light[data-style="tide"]` (light). `:root` and `.light` hold Classic and also apply when no style is set.
- Accent presets override only `--primary` and its ink, on top of either style. With no stored accent the default follows the style (Tide: **Tide** blue, Classic: **Stream** teal). A stored choice is kept across style switches.

## Color

Every surface comes from one graphite ramp. Color lives in the accent, in status, and in the lag signature, never in backgrounds.

| Role | Dark | Token |
|------|------|-------|
| Sidebar | `#101315` | `--sidebar` |
| Inset (code, deepest wells) | `#0D0F11` | `--deep` |
| Page | `#14171A` | `--background` |
| Card | `#1A1E22` | `--card` |
| Raised (popover, active row, input, hover) | `#1F2328` | `--raised`, `--popover`, `--secondary`, `--muted`, `--accent`, `--sidebar-accent` |
| Hairline | `#2A2F35` | `--border` (hover `#3A4048`) |
| Primary text | `#E9ECEF` | `--foreground` |
| Secondary text | `#A3AAB2` | `--foreground-secondary` (`text-foreground-secondary`) |
| Muted text and icons | `#858C95` | `--muted-foreground` |

Rules:

- Three text roles only: primary, secondary, muted. Muted is for meta and captions.
- Depth comes from surface steps and hairlines. No shadows in dark, no glass, no blur, no grain.
- No gradients, no gradient text, no colored glows or colored shadows.
- Use `status-*` and `semantic-*` classes, never raw Tailwind palette colors.

### Lag signature

Two colors tell the lag story everywhere a number about consumption appears.

| Meaning | Dark | Token | Tailwind |
|---------|------|-------|----------|
| Blue: consumed, data, primary action | `#5AB0E8` | `--data`, `--primary` | `text-primary`, `bg-primary`, `text-semantic-cyan` |
| Orange: lag, unread, warning | `#F5A65B` | `--lag` | `text-semantic-orange`, `text-status-rebalancing` |
| Pink: brand | `#E5608F` | `--brand` | none |
| Danger | `#F26D6D` | `--semantic-red` | `text-semantic-red`, `text-status-dead` |

- Blue is the part already consumed, orange is the part still unread. A bar, a chart and a headline all use the same pairing.
- Pink is the logo drop and nothing else. It never appears on buttons, links, charts or status.
- The primary CTA uses `--primary` (blue in Tide), never pink, so it never sits near the destructive red.
- Orange means lag. Do not use it for decoration or for unrelated warnings when a lag figure is on screen.
- Stale groups (no members, Empty or Dead) are muted and never counted in totals or headlines. Active groups carry the signature colors.

### Accent

One accent, used rarely: the primary action, the selection, the focus ring, the consumed fill and one key figure. Presets in Preferences switch it (Tide, Stream, Ocean, Indigo, Violet, Rose, Coral, Amber, Lime, Phosphor, Graphite).

- A preset overrides only `--primary` and `--primary-foreground` (`:root[data-accent]` for dark, `.light[data-accent]` for light). Ring, sidebar primary and the brand icon tone follow through `var(--primary)`.
- Stream is the Classic base, so Tide has explicit `[data-style="tide"][data-accent="stream"]` blocks to win over Tide's blue.
- Text on the accent reaches 4.5:1. Dark accents take near-black ink, light shades take white.
- Anything that must follow the accent uses `text-primary`, `bg-primary` or `currentColor`, never a hex.

## Typography

| Use | Face | Size / weight |
|-----|------|---------------|
| Interface | IBM Plex Sans | 14 body, 13 secondary, 12 meta |
| Figures, offsets, ids, code | IBM Plex Mono | tabular, 12 to 14 |
| Page title | IBM Plex Sans | 20 to 24, 600 |
| Section title (`SectionTitle`) | IBM Plex Sans | 14, 500 to 600, secondary text |
| Field label (`FieldLabel`) | IBM Plex Sans | 14, 500, secondary text |
| Card figure (`MetricCard`) | IBM Plex Mono | 30, 500 |

- Weights 400, 500 and 600 only. No 700 to 900, no italic emphasis.
- Sentence case everywhere. No uppercase and no wide tracking on labels. Keycaps (`kbd`) are the one small exception in size, not in case.
- Numbers use `tabular-nums` and one format per screen (`1,204,311`).
- Fonts are bundled through `@fontsource/ibm-plex-sans` and `@fontsource/ibm-plex-mono` (400, 500, 600), plus Geist for Classic. No CDN imports.
- Fonts come from `--font-sans` and `--font-mono`, set per style. `font-sans`, `font-body`, `font-display` and `font-mono` follow them, so components never name a family.
- The Monaco viewers read the code font from the settings store (`codeFont`, default Geist Mono Variable).

### Narrative headlines

Pages open with a sentence that states the finding, in the lag colors, instead of a label. Example: "3 groups are falling behind, 1.2M messages unread". The sentence uses real numbers from active groups only, orange for the lag part, and a calm "Everything is caught up" when nothing lags. No greeting, no exclamation marks.



- 4px grid: 4, 8, 12, 16, 20, 24, 32, 40, 48.
- Sidebar 264 wide, top bar 56 tall, page padding 24 to 32, content capped around 1440 to 1600.
- Navigation rows are 36 tall with 2 between them; icons share one column, the label starts on one line.
- Space inside a group is smaller than space between groups. Sibling cards share one padding (20).
- Radius: keycap and tag 4 to 6, control and row 8 to 10, card 12, panel and dialog 12 to 16. Inner radius is outer minus padding, never below 4.

## Components

- **Surfaces**: `glass-panel` is a plain card (card color, hairline, 12px radius; a 1px neutral shadow in light only). `glass-sidebar` is the deepest surface with a hairline.
- **Buttons**: default is the accent fill (`--primary`, never `--brand`); `secondary` is raised with a hairline; `outline` and `ghost` stay neutral. Height 32 (36 large). Press scales to 0.98. One accent-filled (default) button per view for its main action (Create topic, Produce message, Fetch, Save); everything else is `outline` or `ghost`. Always use `ui/button`, not a styled `<button>`.
- **Navigation active state**: raised surface step with a hairline and primary text. No tinted background, no dot, no side bar.
- **Tabs**: active is primary text with a 2px accent underline.
- **Icons**: `Icon`, Phosphor, `regular` weight everywhere, 16px by default. Tone follows the text role: default, muted, brand (accent), plus success, warning, danger, info for status only.
- **Status**: `StatusBadge` is a 6px dot plus text. It pulses only for rebalancing, the one state in motion.
- **Stat cards**: `MetricCard` is a label, a large tabular figure and a change with its reference. No icon tile, no sparkline.
- **Empty states**: a muted icon, a headline, one sentence, at most one action.
- **Search**: placeholder "Search", with a keycap for the shortcut.

## Gauge

`WatermarkGauge` shows where a consumer stands against the log: the **log end offset** is a hairline tick, the **committed offset** is the filled accent segment (consumed blue), and the **lag** is the visible gap between them. The gap takes the lag orange or danger tone from `lagLevel(lag)` in `lib/lag.ts` (warn from 1,000, critical above 10,000).

- Use it only where lag or offsets are shown. Nowhere else.
- It is a `role="meter"` with a text value ("Lag 12,400").
- Lag thresholds live in `lib/lag.ts`. Do not repeat the numbers in components.

## Motion

- One easing curve, `cubic-bezier(0.22, 1, 0.36, 1)` (Tailwind default here). Hover and press 120 to 180ms, menus and tooltips 160 to 220ms, entrances 300 to 500ms.
- Transition named properties (`transition-colors`, `transition-[transform,opacity]`). Never `transition-all`; never animate width, height or layout.
- Rise on enter is 6 to 12px. No hover scale on cards, no bounce, no looping motion on anything that is not live. Skeletons may pulse while loading.

## Logo

The Wave cut mark: a pink drop with a blue wave filling its lower half (`components/layout/logo-mark.tsx`, `assets/logo.svg`, also the favicon). It uses fixed brand colors (`#E5608F` drop, `#5AB0E8` wave) so it reads on dark and light surfaces and does not follow the accent. The wordmark "Watermark" is IBM Plex Sans 600. No gradient, no glow, no tile.

## Do not

- Add a gradient, glow, glass, blur or grain.
- Tint a surface with the accent or a semantic color.
- Use uppercase tracked labels, emoji, "New" badges, greeting headlines or exclamation marks.
- Put a hex value in a component when a token exists.
- Use the gauge, or any lag color, as decoration.
- Use `--brand` pink anywhere except the logo.

## Cluster color tags

Clusters can be tagged red, orange, green or purple in Settings. The tag is a small dot beside the cluster name in the selector. The connected state is a status dot, not a tinted bar.

## Classic style

Select Classic in Preferences, Appearance, Style. It is the earlier look and uses the `:root` and `.light` tokens unchanged. Layout, components, motion and the lag signature rules (consumed versus unread, stale excluded) are shared; only these differ:

| | Tide | Classic |
|---|------|---------|
| Interface and mono faces | IBM Plex Sans, IBM Plex Mono | Geist Variable, Geist Mono Variable |
| Weights | 400, 500, 600 | 400, 500 |
| Page / card / raised (dark) | `#14171A` / `#1A1E22` / `#1F2328` | `#141415` / `#19191B` / `#232325` |
| Sidebar (dark) | `#101315` | `#0F0F10` |
| Hairline (dark) | solid `#2A2F35` | `#EDEDED` at 8% |
| Text (dark) | `#E9ECEF`, `#A3AAB2`, `#858C95` | `#EDEDED`, `#A1A1A6`, `#85858B` |
| Default accent | Tide `#5AB0E8` | Stream `#3AAFA9` |
| Warning, lag | `#F5A65B` | `#D9A441` |
| Logo | Wave cut, fixed colors | same |

In Classic, `--data`, `--lag`, `--brand`, `--raised` and `--deep` map onto existing tokens (`--primary`, `--semantic-orange`, `--primary`, `--secondary`, `--sidebar`), so components written against them render in both styles. Classic's hairline is translucent, so `--border` is not a solid color there.
