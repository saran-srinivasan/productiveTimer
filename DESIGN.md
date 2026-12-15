# Focus Ledger — Design System v2 "Pulse"

Binding spec. v1 ("paper ledger") was rejected as dull/depressing. v2 must feel **energetic, premium, sporty and alive** — think a pro training app crossed with a sharp productivity tool. Useful first: every screen answers "what do I do next?" in one glance.

Primary device: **iPhone 14 in Safari (390×844 CSS px, notch, home indicator)**, especially the gym ledger. Desktop must still be great.

## 1. Principles

1. **Dark first, color with purpose.** Near-black canvas; each pillar owns a vivid gradient. Color = meaning, never decoration.
2. **Numbers are heroes.** Big condensed scoreboard numerals for timers, weights, reps, streaks.
3. **One primary action per screen**, thumb-reachable on mobile (bottom half).
4. **Feels physical.** Press states (scale .97), smooth 200ms transitions, satisfying completion moments (ring fill, check pop). Respect `prefers-reduced-motion`.
5. **Kill list:** ALL-CAPS paragraphs, military jargon, emoji-as-icons, `alert/confirm`, static inline styles, hover-only affordances, tiny tap targets, gray-on-gray low contrast.

## 2. Tokens (`src/styles/tokens.css`)

Dark is default (`:root`). Light via `[data-theme="light"]`; `system` follows `prefers-color-scheme`.

| Token | Dark (default) | Light |
|---|---|---|
| `--bg` | `#0A0A0F` | `#F5F5F8` |
| `--surface` | `#14141C` | `#FFFFFF` |
| `--surface-2` | `#1C1C27` | `#EEEEF3` |
| `--surface-3` | `#262634` | `#E4E4EC` |
| `--line` | `rgba(255,255,255,.08)` | `rgba(14,14,20,.08)` |
| `--line-strong` | `rgba(255,255,255,.16)` | `rgba(14,14,20,.16)` |
| `--ink` | `#F5F5F7` | `#0E0E14` |
| `--ink-2` | `#B4B4C3` | `#4A4A5A` |
| `--ink-3` | `#7A7A8C` | `#80808F` |
| `--train` (blaze, hero pillar) | `#FF6A3D` | `#F0501E` |
| `--focus` (electric blue) | `#4D8DFF` | `#2563EB` |
| `--habit` (mint) | `#2EE6A6` | `#0FA572` |
| `--plan` (sun) | `#FFC93C` | `#C98A00` |
| `--danger` | `#FF4D5E` | `#E11D48` |
| `--success` | `#2EE6A6` | `#0FA572` |
| `--accent` | = `--train` | = `--train` |

Gradients: `--grad-train: linear-gradient(135deg,#FF8A3D,#FF2E63)`, `--grad-focus: linear-gradient(135deg,#5AB0FF,#4D5BFF)`, `--grad-habit: linear-gradient(135deg,#2EE6A6,#14B8D9)`, `--grad-plan: linear-gradient(135deg,#FFD54A,#FF9F1C)`. Each pillar also has `--<pillar>-soft` (≈14% alpha) and `--<pillar>-glow` (shadow color ≈35% alpha, used only on the single primary CTA / active ring — never everywhere).

Canvas atmosphere: body gets two very soft, large radial color washes (train top-left, focus top-right, ≤10% alpha) fixed to the top of the page only via a `::before` on the app shell (NOT `background-attachment: fixed` — iOS ignores it and it janks).

Type (Google Fonts):
- `--font-display: "Bricolage Grotesque"` (600/700/800) — page titles, card titles, greeting. Sentence case, tight tracking (-0.02em).
- `--font-body: "Geist"` (400/500/600).
- `--font-num: "Barlow Condensed"` (600/700) — big numbers: timers, weight/reps, stat values, streaks. Always `font-variant-numeric: tabular-nums`.
- `--font-mono: "Geist Mono"` — small meta numbers only.
- Scale: 12 / 13 / 15 (base) / 17 / 20 / 24 / 32 / 44 / 64 / 96.

Radius: `--r-sm 10`, `--r-md 14`, `--r-lg 20`, `--r-xl 28`, `--r-full`. Spacing: 4px grid. Elevation: cards = `--surface` + 1px `--line` + inset top highlight `inset 0 1px 0 rgba(255,255,255,.04)`; modals/sheets = `--shadow-2`.

## 3. Components (look)

- **Primary button**: pillar gradient fill (default `--grad-train`), white text, 48px tall (mobile 52px), `--r-full`, soft glow. Secondary: `--surface-2` fill. Ghost: transparent. Danger: `--danger` text/soft fill.
- **Cards**: `--r-lg`, 16–20px padding. "Hero" cards may use a pillar gradient border or a gradient wash at 10–14%.
- **Stat tile**: label (13px ink-2) + big `--font-num` value + optional delta chip.
- **Rings**: Activity-style concentric `ProgressRing`s (focus/train/habit) on Today.
- **Chips/Tabs**: pill segmented control, active = `--surface-3` + ink, or pillar soft fill.
- **Inputs**: 48px+ tall, `--surface-2`, `--r-md`, **font-size ≥ 16px always** (prevents iOS zoom).
- **Bottom sheet modals on mobile**, with grab handle, `padding-bottom: max(16px, env(safe-area-inset-bottom))`.
- **Toasts**: top on mobile (below safe-area-inset-top), pill-shaped.

## 4. Shell & IA

Same routes/IA as v1 (Today, Planner, Tasks, Goals, Projects, Focus, Training `/gym`, Habits & calendar, Insights, Reviews, Settings).
- Desktop ≥1024: left sidebar (glassy `--surface` at 80% + `backdrop-filter: blur(20px)` + `-webkit-backdrop-filter`), pillar-colored active indicator.
- Mobile <768: **floating glass tab bar** at bottom: Today · Tasks · **Training (center, raised gradient button)** · Focus · More. Height 64 + `env(safe-area-inset-bottom)`. Hidden while an input inside a workout is focused is NOT required, but it must never cover content: main gets `padding-bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom) + 16px)`.
- Mobile top bar: compact, sticky, `padding-top: env(safe-area-inset-top)`.
- Running timer / live workout mini bar docks above the tab bar.

## 5. iOS Safari requirements (non-negotiable)

- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` (no `maximum-scale`/`user-scalable=no` — accessibility).
- PWA: `apple-mobile-web-app-capable=yes`, `apple-mobile-web-app-status-bar-style=black-translucent`, `apple-mobile-web-app-title`, `apple-touch-icon` (180×180 PNG or SVG fallback), `manifest.webmanifest` (`display: standalone`, theme/background `#0A0A0F`). Works both in Safari tab and Home-Screen mode.
- Use `100dvh`/`100svh`, never bare `100vh` for full-height layouts.
- All inputs/selects/textarea font-size ≥ 16px. Numeric inputs: `inputMode="decimal"` (weight) / `inputMode="numeric"` (reps), `enterKeyHint`.
- Touch targets ≥ 44×44 (gym controls ≥ 52).
- `-webkit-tap-highlight-color: transparent` + visible custom `:active` state; `touch-action: manipulation` on buttons (no double-tap zoom delay).
- No hover-only UI; every hover affordance has a tap equivalent.
- `overscroll-behavior: contain` inside sheets/scroll areas; lock body scroll for modals without breaking iOS (position-fixed technique restoring scroll).
- Timers (rest/focus/workout duration) compute from timestamps, not counted intervals, so they stay correct after Safari backgrounds the tab; re-sync on `visibilitychange`.
- Screen Wake Lock (`navigator.wakeLock`, iOS 16.4+) during a live workout, feature-detected, re-acquired on `visibilitychange`.
- Sound: unlock AudioContext on first user gesture; vibration API is not available on iOS — don't rely on it.
- `backdrop-filter` always paired with `-webkit-backdrop-filter`.
- Dates: never parse `"YYYY-MM-DD HH:mm"` strings with `new Date()` (Safari returns Invalid Date) — use ISO `T` or manual parsing.

## 6. Accessibility

WCAG AA contrast on all text (check ink-3 on surfaces), `:focus-visible` ring 2px `--focus`, labelled icon buttons, dialogs `role="dialog" aria-modal`, live regions for timers (polite, not every second), reduced motion.
