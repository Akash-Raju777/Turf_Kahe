# Kahe Turf — Premium Design Spec

**Source of truth for the pilot redesign.** Values here replace `app/src/theme.ts` and drive STEPs 1–6.
All sizes in **dp/px**, durations in **ms**, colours in **hex**. Times are Asia/Kolkata. Booking is free.

**Baseline:** the current app (backup: `kahe-pilot/app-backup-before-redesign`). Every claim below was read from the actual files, with paths and line numbers.

---

## 1. Critique of the current app

1. **The login screen is the only blue screen in a green app.** `src/ui/auth/AuthBackdrop.tsx:131-165` tunes its gradient to the photo's sky (`#1372D4` → `#67B3FA`, stops `rgba(6,58,110,…)`), so the first thing a student sees contradicts the two-colour identity.
2. **Developer text reached the UI.** `login.tsx:261` "…(development — email + password required)", `verify-email.tsx:47` "This verification step was simulated.", `settings.tsx:307` "…in Phase 1…", `settings.tsx:325` "…require the Phase 2 backend." (all reworded in the pilot — see §5).
3. **The app reads as if it costs money.** "Booking fee / FREE" in the turf footer (`turf/[id].tsx:201-202`), "Booking fee" row (`booking/summary.tsx:199`), `InfoRow label="Booking fee" value="FREE"` (`booking/[id].tsx:157`). Three separate fee references in a payment-free app.
4. **Amenity and sport chip walls repeat on every surface.** `edit-turf/[id].tsx` renders all `AMENITY_OPTIONS` as one wrap grid; `turfs.tsx` repeats photo + sport chips + 3 stats + 3 buttons per turf (≈340 px per card); `admin/bookings.tsx` stacks search + 7 date chips + 4 status chips + N turf chips + N sport chips before the first row (≈8 chips visible above the list).
5. **Slot rows are heavy.** `SlotCard.tsx` carries an icon tile (34×34), a time line, a status subtitle, a `Pill`, plus four 11 px text actions (`availability.tsx`) with `hitSlop={6}` — below the 44 px target, repeated 6× per day per turf.
6. **The tab bar is cramped and will collide at large fonts.** `(tabs)/_layout.tsx:72-77` hard-codes `fontSize: 11`, four labels including the 13-character "Notifications", each tab exactly 90 px on a 360 px phone, with no `maxFontSizeMultiplier`, no `numberOfLines` and no shrink rule — at 200 % system font the labels overlap.
7. **Guests see the notification bell.** `(tabs)/index.tsx:97-102` renders the bell unconditionally, so a guest taps through to a screen whose data they cannot own.
8. **Watermark decoration.** `src/ui/BackgroundMotion.tsx` drew a football-pitch outline plus two drifting football icons behind every screen (`Screen.tsx:138`, `auth/AuthScreen.tsx:86`, `splash.tsx:166`) — removed in the pilot (§5).
9. **Status colour is unreadable as status.** `warning #3F4E45` and `error #0B3B26` are both near-green; a student cannot tell a warning from an error by colour, only by wording. Shadows are green-tinted (`rgba(7,91,53,…)`) so depth reads as a green smear on the warm canvas.
10. **Type is system-default and locally overridden.** No font family, 12 scale steps, and 27 `fontSize:` literals outside `theme.ts` (e.g. `Tiles.tsx:88` `fontSize: 10.5`, `availability.tsx` weekday `9.5`, hero `index.tsx:180` `fontSize: 27` over `typography.display`) — the scale is regularly bypassed, so hierarchy drifts screen to screen.

---

## 2. Design tokens

### 2.1 Decisions (chosen, with reason)

| Decision | Choice | Why |
|---|---|---|
| Font family | **Inter** (400 / 600 / 700) | Spec allows Inter or Poppins. Inter is narrower, so "Notifications" fits a 90 px tab and 4-line forms stay calm; it has true tabular figures for `18:00–19:00` and dates. Poppins is geometric and wide — it would worsen the exact overlap problem in critique 6. Loaded via `expo-font` + `@expo-google-fonts/inter`. |
| Weights | **400, 600, 700 only** | Spec caps at 3. 400 = body, 600 = labels/titles/buttons, 700 = display/headline. No 500/italic. |
| Page background | **Warm off-white `#F5F3EE`** | Spec asks for warm off-white; white cards on it give the quiet-luxury lift that the old green-tinted `#F1F8F3` did not. Green stays for actions and identity, not for the canvas. |
| Status colours | **Muted brick `#A33B32`, muted amber `#8A6A1F`, green `#1B7A4B`** | Spec: "muted status colors only". Fixes critique 9 (warning and error were indistinguishable). Saturated red/amber/blue are excluded. |
| Shadow colour | **Neutral `#1B1D1A`** | Green-tinted shadows read as a green smear (critique 9). Neutral grey-brown shadow is what "soft depth" means on a warm canvas. |
| Borders | **1 px hairline `#E2DFD8` only** | Spec: prefer soft shadows to borders. Cards are shadow-led; hairlines are for list separators and input outlines only. |
| Corner radius | **8 / 12 / 16 / 20 / 24** | One system, 4 px steps. Current `14` and `18` are off-grid and read arbitrary. |
| Scrim | **Neutral `rgba(23,25,26,0.45)`** | The current `rgba(3,58,33,0.62)` is heavy and green; a lighter neutral scrim keeps sheets calm and lets the page behind stay legible. |
| Admin "editable" accent | **Muted brick `#A33B32`** | Keeps the admin edit affordance distinct from read-only info without importing a bright red. |

### 2.2 Colour tokens

| Token | Hex / RGBA | Use |
|---|---|---|
| `primary` | `#075B35` | Primary button fill, active tab, links, focus border, brand |
| `primaryDark` | `#05422A` | Pressed primary |
| `primaryDeep` | `#033A21` | Photo scrim base, deepest green |
| `primaryHover` | `#0A6B3E` | Hover/pressed on secondary surfaces |
| `primaryAccent` | `#0E7A47` | Accent text on light green |
| `primaryBright` | `#12855A` | Shimmer/glint highlight only |
| `onPrimary` | `#FFFFFF` | Text on primary (8.1:1) |
| `onPrimaryMuted` | `rgba(255,255,255,0.78)` | Secondary text on primary (5.5:1) |
| `surface` | `#FFFFFF` | Cards, sheets, tab bar, inputs |
| `background` | `#F5F3EE` | Page canvas (replaces `surfaceTint`) |
| `surfaceContainerLow` | `#FAF9F5` | Raised subtle fill |
| `surfaceContainer` | `#F0EDE6` | Sunken/warm well: chip fill, tab indicator base, disabled button fill |
| `surfaceContainerHigh` | `#E7E3DA` | Deeper well, skeleton base on canvas |
| `onSurface` | `#1B1D1A` | Primary text (≈16:1) |
| `onSurfaceVariant` | `#4C534F` | Secondary text (7.8:1) |
| `onSurfaceMuted` | `#676E69` | Muted text (5.2:1 on white, 4.7:1 on canvas) |
| `onSurfaceDisabled` | `#9AA09B` | Disabled text (exempt from contrast) |
| `outline` | `#A7ADA8` | Strong hairline |
| `outlineVariant` | `#E2DFD8` | Default hairline / divider / input border |
| `border` | `#E2DFD8` | Alias of `outlineVariant` |
| `disabled` | `#D9D6CF` | Disabled fill |
| `badgeBg` | `#E1EFE7` | Soft green fill (badges, secondary button) |
| `onBadge` | `#075B35` | Text on `badgeBg` |
| `success` / `successSoft` | `#1B7A4B` / `#E6F2EA` | Confirmed, available |
| `warning` / `warningSoft` / `warn` | `#8A6A1F` / `#F5EEDD` / `#8A6A1F` | Pending, almost-full |
| `error` / `errorSoft` | `#A33B32` / `#F7E9E7` | Cancelled, blocked, failure |
| `info` / `infoSoft` | `#075B35` / `#E9F2ED` | Informational |
| `editable` / `editableSoft` | `#A33B32` / `#F7E9E7` | Admin edit affordance |
| `overlay` | `rgba(23,25,26,0.45)` | Sheet/dialog scrim |
| `overlaySoft` | `rgba(23,25,26,0.16)` | Photo scrim, hero wash |
| `shadow` / `shadowSm` / `shadowMd` / `shadowLg` | `rgba(27,29,26,0.10)` / `0.06` / `0.10` / `0.14` | Shadow colour values |
| `gradientTop` | `rgba(3,58,33,0)` | Transparent end of photo scrims (smooth only, no bands) |

Contrast evidence: `primary` on white = **8.1:1**; white on `primary` = **8.1:1**; `onSurfaceMuted` on `background` = **4.7:1**; `success` on white = **5.4:1**; `warning` on white = **5.0:1**; `error` on white = **6.5:1**.

### 2.3 Spacing — 4 pt grid (names unchanged)

| Token | xs | sm | md | lg | xl | xxl | xxxl | huge | **page** |
|---|---|---|---|---|---|---|---|---|---|
| px | 4 | 8 | 12 | 16 | 20 | 24 | 32 | 40 | **20** |

`page = 20` → content width **320 px** on a 360 px phone, 360 px on 412 px.

### 2.4 Radius — one system

| Token | sm | md | lg | xl | xxl | full |
|---|---|---|---|---|---|---|
| px | 8 | 12 | **16** | **20** | 24 | 9999 |

(`lg` 14→16, `xl` 18→20: 4 px steps only.)

### 2.5 Typography — Inter, 3 weights

| Token | Size / Line | Weight | Tracking | Role |
|---|---|---|---|---|
| `display` | 32 / 38 | 700 | −0.8 | Hero number, opener headline |
| `headlineLg` | 26 / 32 | 700 | −0.5 | Screen hero title |
| `headlineMd` | 22 / 28 | 700 | −0.3 | Section-opening headline |
| `titleLg` | 18 / 24 | 600 | −0.2 | Card title, sheet title |
| `titleMd` | 16 / 22 | 600 | −0.1 | Row title, input label |
| `bodyLg` | 16 / 24 | 400 | 0 | Lead paragraph |
| `bodyMd` | 15 / 22 | 400 | 0 | Default body |
| `bodySm` | 13 / 18 | 400 | 0 | Supporting text |
| `labelLg` | 16 / 20 | 600 | 0 | Button label |
| `labelMd` | 14 / 18 | 600 | 0 | Tab label, chip label, field label |
| `labelSm` | 12 / 16 | 600 | +0.4 | Eyebrow (uppercase) |
| `labelTab` **(new)** | 11 / 14 | 600 | +0.1 | Bottom tab label only |
| `fine` | 12 / 16 | 400 | 0 | Footnotes, helper text |

All weights map to `400` / `600` / `700`. `fontVariant: ["tabular-nums"]` on every time, date, count and booking ID.

### 2.6 Shadows — 3 levels + one raised variant

| Token | Offset | Blur | Opacity | Colour | Android `elevation` |
|---|---|---|---|---|---|
| `sm` | `{0, 1}` | 3 | 0.06 | `#1B1D1A` | 2 |
| `md` | `{0, 6}` | 18 | 0.10 | `#1B1D1A` | 6 |
| `lg` | `{0, 16}` | 36 | 0.14 | `#1B1D1A` | 10 |
| `raised` **(new)** | `{0, −8}` | 24 | 0.10 | `#1B1D1A` | 12 |

`sm` = chips/small tiles, `md` = cards, `lg` = dialogs/hero, `raised` = bottom action bar / bottom sheets (shadow cast upward).

### 2.7 Layout

| Token | px | Token | px |
|---|---|---|---|
| `screenPadding` | 20 | `touchTarget` | 48 |
| `buttonHeight` | 52 | `minTouchTarget` | 48 |
| `buttonHeightSmall` **was 44** | **48** | `inputHeight` **(new)** | 52 |
| `ctaHeight` | 56 | `headerHeight` **(new)** | 56 |
| `tabBarHeight` **(new)** | 56 | `slotRowHeight` **(new)** | 64 |
| `dateCellWidth` **(new)** | 56 | `dateCellHeight` **(new)** | 72 |

### 2.8 Motion

| Token | Value | Meaning |
|---|---|---|
| `curve` | `"cubic"` | shared easing name |
| `easeIn` **(new)** | `cubic-bezier(0.4, 0, 1, 1)` | exits |
| `easeOut` **(new)** | `cubic-bezier(0, 0, 0.2, 1)` | entrances, presses |
| `easeStandard` **(new)** | `cubic-bezier(0.2, 0, 0, 1)` | screen transitions |
| `fast` | 160 ms | press, fade, chip toggle |
| `base` | 240 ms | entrance, screen transition |
| `slow` | 400 ms | hero, sheet settle |
| `stagger` | 40 ms | per-item delay in lists |
| `staggerCap` | 200 ms | max cumulative delay |
| `pressScale` | 0.98 | buttons/rows |
| `pressScaleSoft` **(new)** | 0.99 | cards |
| `pressDuration` **(new)** | 120 ms | press down/up |
| `shimmerDuration` **(new)** | 1400 ms | skeleton sweep |
| `sheetSpring` **(new)** | `{ damping: 26, stiffness: 280, mass: 0.9 }` | bottom sheet |
| `successCheck` **(new)** | 420 ms | booking-confirmed tick |
| `reducedDuration` **(new)** | 120 ms | opacity-only replacement under reduced motion |
| `landingDuration` / `landingStagger` / `landingPressScale` / `landingFloatDuration` | 300 / 80 / 0.97 / 1800 | opener only (unchanged keys) |

**Reduced motion rule (all steps):** every animation collapses to opacity 0→1 over `reducedDuration` with `Easing.linear`; no scale, no translate, no shimmer sweep, no stagger (all items fade together), sheet appears with opacity only, success check renders in its final state.

### 2.9 TypeScript object (drop-in replacement for `src/theme.ts`)

```ts
export const colors = {
  primary: "#075B35",
  primaryDark: "#05422A",
  primaryDeep: "#033A21",
  primaryHover: "#0A6B3E",
  primaryAccent: "#0E7A47",
  primaryBright: "#12855A",
  onPrimary: "#FFFFFF",
  onPrimaryMuted: "rgba(255,255,255,0.78)",

  surface: "#FFFFFF",
  background: "#F5F3EE",
  surfaceContainerLow: "#FAF9F5",
  surfaceContainer: "#F0EDE6",
  surfaceContainerHigh: "#E7E3DA",

  onSurface: "#1B1D1A",
  onSurfaceVariant: "#4C534F",
  onSurfaceMuted: "#676E69",
  onSurfaceDisabled: "#9AA09B",

  outline: "#A7ADA8",
  outlineVariant: "#E2DFD8",
  border: "#E2DFD8",
  disabled: "#D9D6CF",

  badgeBg: "#E1EFE7",
  onBadge: "#075B35",

  success: "#1B7A4B",
  successSoft: "#E6F2EA",
  warning: "#8A6A1F",
  warningSoft: "#F5EEDD",
  warn: "#8A6A1F",
  error: "#A33B32",
  errorSoft: "#F7E9E7",
  info: "#075B35",
  infoSoft: "#E9F2ED",

  editable: "#A33B32",
  editableSoft: "#F7E9E7",

  overlay: "rgba(23,25,26,0.45)",
  overlaySoft: "rgba(23,25,26,0.16)",
  shadow: "rgba(27,29,26,0.10)",
  shadowSm: "rgba(27,29,26,0.06)",
  shadowMd: "rgba(27,29,26,0.10)",
  shadowLg: "rgba(27,29,26,0.14)",
  gradientTop: "rgba(3,58,33,0)",
} as const;

export const spacing = {
  xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 40, page: 20,
} as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, full: 9999 } as const;

export const typography = {
  display:     { fontSize: 32, lineHeight: 38, fontWeight: "700", letterSpacing: -0.8 },
  headlineLg:  { fontSize: 26, lineHeight: 32, fontWeight: "700", letterSpacing: -0.5 },
  headlineMd:  { fontSize: 22, lineHeight: 28, fontWeight: "700", letterSpacing: -0.3 },
  titleLg:     { fontSize: 18, lineHeight: 24, fontWeight: "600", letterSpacing: -0.2 },
  titleMd:     { fontSize: 16, lineHeight: 22, fontWeight: "600", letterSpacing: -0.1 },
  bodyLg:      { fontSize: 16, lineHeight: 24, fontWeight: "400", letterSpacing: 0 },
  bodyMd:      { fontSize: 15, lineHeight: 22, fontWeight: "400", letterSpacing: 0 },
  bodySm:      { fontSize: 13, lineHeight: 18, fontWeight: "400", letterSpacing: 0 },
  labelLg:     { fontSize: 16, lineHeight: 20, fontWeight: "600", letterSpacing: 0 },
  labelMd:     { fontSize: 14, lineHeight: 18, fontWeight: "600", letterSpacing: 0 },
  labelSm:     { fontSize: 12, lineHeight: 16, fontWeight: "600", letterSpacing: 0.4 },
  labelTab:    { fontSize: 11, lineHeight: 14, fontWeight: "600", letterSpacing: 0.1 },
  fine:        { fontSize: 12, lineHeight: 16, fontWeight: "400", letterSpacing: 0 },
} as const;

export const shadows = {
  sm:     { shadowColor: "#1B1D1A", shadowOffset: { width: 0, height: 1 },  shadowOpacity: 0.06, shadowRadius: 3,  elevation: 2 },
  md:     { shadowColor: "#1B1D1A", shadowOffset: { width: 0, height: 6 },  shadowOpacity: 0.10, shadowRadius: 18, elevation: 6 },
  lg:     { shadowColor: "#1B1D1A", shadowOffset: { width: 0, height: 16 }, shadowOpacity: 0.14, shadowRadius: 36, elevation: 10 },
  raised: { shadowColor: "#1B1D1A", shadowOffset: { width: 0, height: -8 }, shadowOpacity: 0.10, shadowRadius: 24, elevation: 12 },
} as const;

export const layout = {
  screenPadding: 20,
  buttonHeight: 52,
  buttonHeightSmall: 48,
  ctaHeight: 56,
  minTouchTarget: 48,
  touchTarget: 48,
  inputHeight: 52,
  headerHeight: 56,
  tabBarHeight: 56,
  slotRowHeight: 64,
  dateCellWidth: 56,
  dateCellHeight: 72,
  landingLogoWidth: 160,
  landingLogoHeight: 56,
  landingContentWidth: 400,
  landingBallSize: 148,
  landingBallIconSize: 124,
} as const;

export const motion = {
  curve: "cubic",
  easeIn: [0.4, 0, 1, 1],
  easeOut: [0, 0, 0.2, 1],
  easeStandard: [0.2, 0, 0, 1],
  fast: 160,
  base: 240,
  slow: 400,
  stagger: 40,
  staggerCap: 200,
  pressScale: 0.98,
  pressScaleSoft: 0.99,
  pressDuration: 120,
  shimmerDuration: 1400,
  sheetSpring: { damping: 26, stiffness: 280, mass: 0.9 },
  successCheck: 420,
  reducedDuration: 120,
  landingDuration: 300,
  landingStagger: 80,
  landingPressScale: 0.97,
  landingFloatDuration: 1800,
} as const;
```

**Key discipline:** every existing export name is preserved (`colors`, `spacing`, `radius`, `typography`, `shadows`, `layout`, `motion` and all their members). New members are additive, so no call site breaks.

---

## 3. Component specs

Common rules for every component: type from `typography`, colour from `colors`, spacing from `spacing`, radius from `radius`, shadow from `shadows`, duration from `motion`. Icons: **Ionicons only, 20 px default (22 px in the tab bar and app bar), one stroke weight, every icon-only control carries `accessibilityLabel`**. Press feedback: `scale = motion.pressScale` over `motion.pressDuration` on the UI thread, or `pressScaleSoft` for cards; disabled under reduced motion.

### 3.1 Buttons (`AppButton`)

| Prop state | Primary | Secondary | Text |
|---|---|---|---|
| Height / radius | 52 / `radius.md` (small: 48) | 52 / `radius.md` (small: 48) | 48 hit area / `radius.md` |
| Fill | `primary` | `badgeBg` | transparent |
| Label | `labelLg`, `onPrimary` | `labelLg`, `onBadge` | `labelLg`, `primary` |
| Icon | 18 px, gap 8 | 18 px, gap 8 | 18 px, gap 8 |
| Padding | H 20 | H 20 | H 16 |
| Pressed | fill `primaryDark`, scale 0.98, 120 ms | fill `#D3E9DC`, scale 0.98 | fill `rgba(23,25,26,0.06)`, scale 0.98 |
| Disabled | fill `disabled`, label `onSurfaceDisabled`, no shadow | same | label `onSurfaceDisabled` |
| Loading | fill unchanged, 18 px spinner (`onPrimary`) replaces icon, label kept, `accessibilityState.busy` | spinner `onBadge` | — |

Danger variant: fill `error`, label `onPrimary`, pressed `#8C3129`. Danger-outline: transparent, 1 px `error` border, label `error`.
Width: fills its container; in a bottom action bar the single primary action is full width (max 320 content px).
**Focus:** 2 px `primary` outline at 2 px offset (Android/iOS `accessibilityFocus` + visible border on inputs).

### 3.2 Input (`TextField` / `AuthField`)

| Property | Value |
|---|---|
| Height | 52 (`layout.inputHeight`), radius `md` |
| Fill / border | `surface` / 1 px `outlineVariant` |
| Padding | H 16, label above at `labelMd` `onSurfaceVariant`, gap 8 |
| Text / placeholder | `bodyMd` `onSurface` / `bodyMd` `onSurfaceMuted` |
| Icon | leading 20 px `onSurfaceMuted`, gap 8 |
| **Focused** | border **1.5 px `primary`**, label `primary`, no glow |
| **Error** | border **1.5 px `error`**, label `error`, message below `fine` `error`, gap 6 |
| **Disabled** | fill `surfaceContainer`, text `onSurfaceDisabled` |
| **Read-only** | fill `surfaceContainerLow`, no border change |
| Multiline | min height 96, padding V 12, top-aligned |
| Keyboard | `keyboardType` per field; button above keyboard (`tabBarHideOnKeyboard` already on) |

Search field: same box, height 48, leading search icon, trailing clear 44×44 when non-empty.

### 3.3 Card

| Property | Value |
|---|---|
| Fill / radius | `surface` / `radius.lg` (16) |
| Padding | 16 (dense lists: 12) |
| Depth | `shadows.sm` resting; **no border** (hairline only for flat list rows) |
| Pressed (if tappable) | scale 0.99, 120 ms, fill `surfaceContainerLow` |
| Divider | 1 px `outlineVariant`, inset 16 |
| Section gap | 16 (`spacing.lg`), page sections 24 (`spacing.xxl`) |

### 3.4 Turf card

| Property | Value |
|---|---|
| Size | **240 × 260** in the horizontal rail (content 320, so 80 px of the next card peeks) |
| Radius | `radius.lg`, overflow hidden, `shadows.md` |
| Photo | full width, height **132**, `resizeMode: cover` |
| Status pill | absolute, top 8 / left 8, `StatusBadge` |
| Body | padding 16, gap 8 |
| Title | `titleLg` `onSurface` (1 line, ellipsis) |
| Meta | `bodySm` `onSurfaceMuted` — sport + slot count |
| Price line | `labelSm` `primary`: **"Free for KAHE students"** (never a number) |
| Availability | `bodySm` — "6 slots today" / "Closed today" |
| Pressed | scale 0.99, 120 ms |

### 3.5 Chip

| Property | Value |
|---|---|
| Height / radius | 36 / `radius.full`, padding H 14, gap 6 |
| Label | `labelMd`, 13 px icon |
| Default | fill `surfaceContainer`, label `onSurfaceVariant` |
| Selected | fill `primary`, label `onPrimary` |
| Disabled | fill `surfaceContainer`, label `onSurfaceDisabled`, opacity 0.6 |
| Pressed | scale 0.97, 120 ms |
| **Touch target** | height 36 + `hitSlop` 6 top/bottom = **48 px** effective; never below |

### 3.6 Segmented control

| Property | Value |
|---|---|
| Height / radius | **48** / `radius.md`, padding 4, fill `surfaceContainer` |
| Segment | flex 1, min width 96, radius `sm`, gap 4 |
| Selected | fill `surface`, `shadows.sm`, label `labelMd` 600 `onSurface` |
| Unselected | transparent, label `labelMd` 400 `onSurfaceMuted` |
| Transition | background + label crossfade **160 ms `easeOut`** (no sliding thumb — one less thing to animate, and it stays correct when labels differ in width) |
| Disabled segment | label `onSurfaceDisabled` |

### 3.7 Date selector

| Property | Value |
|---|---|
| Cell | **56 × 72**, radius `md`, gap 8, horizontal scroll, no scrollbar |
| Weekday | `labelSm` `onSurfaceMuted`, uppercase, 11 px |
| Day number | `titleLg` `onSurface`, tabular |
| Month (first of month) | `fine` `onSurfaceMuted` |
| Selected | fill `primary`, all text `onPrimary` |
| Today | 1 px `primary` border, text `primary` |
| Past / closed | text `onSurfaceDisabled`, opacity 0.5, not pressable |
| Pressed | scale 0.97, 120 ms |

### 3.8 Time-slot row (`SlotRow`)

| Property | Value |
|---|---|
| Height / radius | **64** / `radius.md`, padding H 16, gap 12 |
| Left | time range `titleMd` tabular `onSurface` (e.g. `18:00 – 19:00`), below it duration `bodySm` `onSurfaceMuted` ("60 min") |
| Right | status `labelMd` + 20 px icon, or a 20 px `primary` check-circle when selected |
| Available | fill `surface`, 1 px `outlineVariant`, status text `primary` |
| **Selected** | fill `infoSoft`, **1.5 px `primary` border**, trailing check-circle `primary` |
| Unavailable / past | fill `surfaceContainer`, no border, time `onSurfaceDisabled`, status `onSurfaceDisabled`, not pressable |
| Blocked / maintenance | fill `errorSoft`, status `error` + lock icon |
| Pressed | scale 0.99, 120 ms |
| Radio circles | **removed** — selection is border + tint + check, which also survives 200 % font scale |

### 3.9 Status badge

| Property | Value |
|---|---|
| Height / radius | 24 / `radius.full`, padding H 10, gap 4 |
| Label | `labelSm` (12/600) |
| Variants | confirmed → `successSoft` / `success`; pending → `warningSoft` / `warning`; cancelled/failed → `errorSoft` / `error`; info → `infoSoft` / `info`; neutral → `surfaceContainer` / `onSurfaceVariant` |
| Icon | optional 12 px, same colour as label |

### 3.10 Bottom tab bar

| Property | Value |
|---|---|
| Height | 56 + bottom safe-area inset; fill `surface`; top border 1 px `outlineVariant`; `elevation: 0` |
| Item | `flex: 1`, `minWidth: 0`, centred, paddingTop 6 |
| Icon | 22 px; active `primary`, inactive `onSurfaceMuted`; active pill 48×28 `radius.full` `badgeBg` behind icon |
| Label | `labelTab` (11/14/600), `numberOfLines={1}`, `ellipsizeMode="tail"`, `maxFontSizeMultiplier={1.3}` |
| **No-overlap rule (360 px)** | 4 items × exactly 90 px; each label is clipped to its own 90 px box, so labels **cannot** overlap — worst case at 130 % font scale is a tail ellipsis, never a collision. Content below the bar scales freely; only the bar chrome is capped, which is the standard trade-off. |
| Labels | Home · Bookings · Notifications · Profile |
| Guest | bell is **not** in the tab bar; guests keep all four tabs read-only |

### 3.11 Header (`AppBar` / `AdminHeader`)

| Property | Value |
|---|---|
| Height | 56 + top safe-area inset, padding H 20 |
| Back button | 44×44, radius `md`, icon 22 `onSurface` |
| Title | `titleLg` `onSurface`; subtitle `bodySm` `onSurfaceMuted` (1 line) |
| Right actions | 44×44 icon buttons, gap 4 |
| Surface | transparent over `background` — **no border, no shadow** (quiet luxury: the header belongs to the page) |
| Long titles | `numberOfLines={1}` ellipsis; right actions never shrink |

### 3.12 Bottom action bar

| Property | Value |
|---|---|
| Fill / border | `surface`, top hairline 1 px `outlineVariant`, `shadows.raised` |
| Padding | H 20, top 12, bottom 12 + safe-area inset |
| Children | one full-width primary button (52) or a pair: `flex: 1` gap 8 |
| Optional leading block | e.g. "Free for KAHE students" in `labelSm` `primary` above the button, gap 8 — **never "Booking fee"** |
| Keyboard | hidden while the keyboard is open (`tabBarHideOnKeyboard` + `keyboardVerticalOffset` handled by the screen) |

### 3.13 Empty state

| Property | Value |
|---|---|
| Layout | centred, vertical padding 40, gap 16, max width 280 |
| Icon well | 72×72 circle, fill `surfaceContainer`, icon 32 `onSurfaceMuted` |
| Title | `titleLg` `onSurface` |
| Body | `bodyMd` `onSurfaceMuted`, centred |
| Action | Secondary button, height 48, min width 160 |

### 3.14 Error state

Same skeleton as 3.13; icon well fill `errorSoft`, icon `error`; title `titleLg`; body `bodyMd` `onSurfaceMuted` showing the real reason; action = Primary "Try again" (48). Retry never covered by the toast.

### 3.15 Skeleton

| Property | Value |
|---|---|
| Fill | `surfaceContainerHigh` on canvas, `#EFEEEA` on white cards |
| Radius | `md` for rows, `lg` for cards |
| Heights | text 16, row 64, card 230, turf card 240×260, hero 196 |
| Shimmer | 1400 ms linear infinite left→right sweep, highlight `rgba(255,255,255,0.65)`, travel 100 % |
| Reduced motion | **static fill**, no sweep |
| Rule | skeleton mirrors the real layout exactly (same heights, same gaps) so nothing jumps on load |

### 3.16 Toast (`Banner`)

| Property | Value |
|---|---|
| Position | top, below header, H 20, or above the bottom action bar |
| Size | width = content (320), min height 48, radius `md`, padding 14/16, `shadows.md` |
| Content | 20 px icon + `bodyMd` text (gap 10), optional 44×44 dismiss |
| Tones | success `successSoft`/`success`, error `errorSoft`/`error`, warning `warningSoft`/`warning`, info `infoSoft`/`info` |
| Enter | fade + rise 8 px, **240 ms `easeOut`** |
| Exit | opacity only, **160 ms `easeIn`** |
| Auto-dismiss | 4000 ms (errors: 6000 ms), pause on press |
| Reduced motion | opacity 120 ms, no rise |

### 3.17 Bottom sheet (`InfoSheet`)

| Property | Value |
|---|---|
| Size | full width, max height 88 %, radius top `xxl` (24), padding H 20, paddingTop 12 |
| Grabber | 36×4, radius 2, fill `disabled`, centred, marginTop 4 |
| Title | `titleLg`; subtitle `bodySm` `onSurfaceMuted` |
| Scrim | `overlay` = `rgba(23,25,26,0.45)`; tap to dismiss |
| Enter | `withSpring(sheetSpring)` translateY 100 %→0, settle ≈ 400 ms |
| Exit | `withTiming` 240 ms `easeIn` |
| Reduced motion | opacity only 120 ms, no translate |
| Close control | 44×44, top-right, `accessibilityLabel="Close"` |

### 3.18 Modal (`ConfirmDialog`)

| Property | Value |
|---|---|
| Size | width `min(300, screen − 48)`, radius `xxl` (24), padding 24, fill `surface`, `shadows.lg` |
| Title | `titleLg`, gap 8 |
| Body | `bodyMd` `onSurfaceMuted` |
| Inputs (reason) | Input spec 3.2, min height 64 |
| Actions | stacked, gap 8, each height 48; destructive first? **No — confirm (primary) last visually but focused first**; cancel = Text/Secondary |
| Scrim | `overlay` |
| Enter | scale 0.96→1 + fade, **200 ms `easeOut`** |
| Exit | fade, **140 ms `easeIn`** |
| Reduced motion | opacity only 120 ms |

## 4. Screen-by-screen layout

**Universal frame** (all screens): status bar (content follows the photo/sheet behind it) → `AppBar` **56 px** + top inset → content with `paddingH: 20` (content width **320** at 360 px, **372** at 412 px) → optional `BottomActionBar` (**52–56 px** button + 12 padding + bottom inset) or `tabBar` (**56 px** + inset). Vertical rhythm: section gap **24**, block gap **16**, row gap **12**, inline gap **8**. Every screen uses `background #F5F3EE` with white cards unless it is photo-backed.

### 4.1 Opener (signed-out entry)

Two openers exist today: `landing.tsx` (real entry — `index.tsx:26` routes here) and `(auth)/splash.tsx` (reached only by the login back button, `login.tsx:132`). **Both are kept** and given one visual language.

1. Full-bleed photo (`opener-bg`), `resizeMode: cover`, slow breath scale 1.00→1.045 over 6000 ms.
2. Green wash `rgba(4,50,30,0.42)` full-bleed (never blue-tuned).
3. Top scrim: top 30 %, `rgba(4,50,30,0.55) → 0` (keeps the status bar and header legible).
4. Bottom scrim: bottom 55 %, `0 → rgba(4,50,30,0.78)`.
5. Header row: `paddingH 20`, top `inset + 8` — brand pill (44 high, logo 36 in a white circle) left; "Campus sports" `labelSm` badge right (32 high, `paddingH 12`).
6. `flex: 1` spacer.
7. Eyebrow `labelSm` white 78 %, tracking 1.4: **"KAHE SPORTS ARENA"**.
8. Headline `display` 32/38/700 white, `marginTop 8`, max width 300: **"Your campus turf, ready when you are."**
9. Subtitle `bodyLg` white 78 %, `marginTop 8`, max width 300.
10. CTA `marginTop 24`: full-width primary, height **56**, radius `md`: **"Get started"**; secondary text link below (48 hit area, white): **"I already have an account"**.
11. Link row `marginTop 16`, gap 20, `fine` white 78 %: **Terms** · **Privacy Policy** — both open the real `InfoSheet` (today they are `Alert` stubs, `landing.tsx:137,141`).
12. Footnote `fine` white 60 %, `marginBottom inset + 24`: **"3 campus turfs · Live slot availability"** (count derived from data, not hard-coded).

### 4.2 Onboarding

**Does not exist** — no route, file or reference anywhere in the app (the only "onboarding" hits are in `server/` docs, with no client consumer). Per your addendum nothing is created. Reserved slot in this spec: if it is ever added it is a 3-card carousel, 20 px page padding, card 280×420, dots 8 px (active 20×8 pill), one primary CTA "Next" → "Start booking", and it renders after the opener only when the server's onboarding flag is unseen.

### 4.3 Login (`(auth)/login.tsx`, sheet layout)

1. Photo band: height **42 %** of screen (min 240), green-washed photo (§5.1) + top scrim.
2. Header over photo: back 44×44 radius `md`; brand row `BrandMark 52` + "KAHE Campus Turf" `labelMd` + "Official campus sports booking" `fine` white 78 %.
3. White sheet, top radius **24**, `paddingH 20`, `paddingTop 24`.
4. Headline `headlineLg` 26/32/700: **"Welcome back"**; subtitle `bodyMd` muted `marginTop 4`.
5. Fields `marginTop 24`, gap **16**: College Email, Password (input spec §3.2, 52 high).
6. "Forgot password?" right-aligned `labelMd` `primary`, 48 hit area.
7. Error `Banner` when present, `marginTop 12`.
8. Actions `marginTop 16`, gap 12: primary **"Sign in"** (52); conditional staff link `fine` muted: **"Sports Office staff sign in"** (48 hit area).
9. "New to KAHE Turf? **Create an account**" row, gap 6, `bodyMd`.
10. Hairline divider `marginTop 24`.
11. Guest pill: height **48** (was 44), `paddingH 16`, radius `full`, fill `surfaceContainer`, label `labelMd` `onSurfaceVariant`: **"Explore as guest"**.
12. Shield row: icon 14 + `fine` muted **"Verified @kahe.edu accounts only"**, `paddingBottom inset + 16`.

### 4.4 Register (`(auth)/register.tsx`, 4 steps)

Frame: `AuthHeader` "Create your account" (back 44×44) → white sheet (top radius 24) → **Stepper** (`marginTop 16`: track 3 px, fill `primary`, dots 18×6 / 6×6, "STEP n OF 4" `labelSm` `primary`, step title `headlineMd`, caption `bodySm`) → scroll body `paddingH 20`, `paddingTop 16`, gap **16** → pinned footer (top hairline, `paddingTop 12` + inset): primary **52** + optional ghost "Back" 48.

| Step | Fields (order, each 52 high, gap 16) |
|---|---|
| 1 · Student details | Full name, College email, Roll number; info box (fill `infoSoft`, radius `md`, padding 12, icon 16, `fine`): "Use your college email — it's how we verify you." |
| 2 · Academic details | Department, Degree, Programme, Admission year (select fields, same input spec); Academic year + Semester side by side (`flex:1`, gap 12); Graduation year; **replace** the provisional-list note with `fine` muted: "Choose the closest match — the Sports Office can correct it later." |
| 3 · Account security | Password; strength bar 4 segments (4 high, radius 2, gap 6, fill by strength); "Strength: …" `fine`; Confirm password; 3 rule rows (icon 16 + `bodySm`); hint `fine` |
| 4 · Review | Flat card, 8 `InfoRow`s (label `bodySm` muted / value `bodyMd`, dividers inset 16), each row `paddingV 8`; Checkbox agreement; mail info box (`infoSoft`) |

Footer CTA: "Continue" (steps 1–3) → **"Create account"** (step 4). Success overlay: white full-screen, `SuccessMark 104`, title `headlineLg` **"Account created"**, caption `bodyMd`, auto-advance after 1500 ms.

### 4.5 Verify email (`(auth)/verify-email.tsx`)

1. `AuthHeader` "One last step" (back → login).
2. Envelope mark: well 96 high, pulse ring 88, card 76 radius 24, icon 32 — pulse disabled under reduced motion.
3. Headline `headlineLg`: **"Check your college inbox"** `marginTop 16`.
4. Body `bodyMd` muted: "We sent a verification link to {masked email}."
5. Masked-email pill `marginTop 12` (radius `full`, `paddingH 12`, `paddingV 8`, icon 14).
6. Actions `marginTop 20`, gap 12: banner (success **"Email verified."** / error) → primary **"I've verified"** → secondary **"Resend email"** → text link **"Use a different account"** (48).
7. Hairline + footnote `fine` muted: "Links expire after 24 hours."

### 4.6 Forgot password (`(auth)/forgot-password.tsx`)

Centre layout, sheet max width 320, radius 24, padding 24: back header → `BrandMark 48` → headline `headlineLg` **"Reset your password"** → body `bodyMd` muted → email input (52) → error banner → primary **"Send reset link"** (52) → footnote `fine`.
**Unreachable branch (reported, not changed):** the "sent" receipt (icon well 38×38 radius 12, `labelSm` eyebrow, "Back to login" button) can never render because `message` is only ever `""`. Restyled in place; logic untouched.

### 4.7 Guest mode

- **Entry:** login → "Explore as guest" pill → `/(tabs)` (local session).
- **Home:** greeting **"Hello, Guest"**; **no bell** (§5.7); avatar opens Profile.
- **Profile (guest):** green card — eyebrow `labelSm` **"GUEST MODE"**, title `headlineMd` "You're exploring as a guest", body `bodyMd` explaining that booking needs a verified college email, primary **"Sign in"** (52), `fine` note "Signing in replaces this guest session. Student bookings are always free." Guests keep Help/Privacy/Terms/About rows (today they are hidden — add them to the guest branch, same card, same rows).
- **Bookings / Notifications (guest):** read-only lists with their normal empty states; no pull-to-refresh.
- **Slot picker:** browsing allowed; CTA reads **"Sign in to book"**; `GuestPrompt` modal (card radius 24, padding 20, icon well 46, title `headlineMd`, body `bodyMd`, primary "Sign in" 52 + outline "Keep browsing" 48).
- **Summary / booking details / edit profile:** redirect (unchanged behaviour).

### 4.8 Home (`(tabs)/index.tsx`)

1. `AppBar`: title `titleLg` **"Hello, {name}"**, subtitle `bodySm` "Book your turf and play."; right: bell 44×44 (signed-in only, badge dot 8) + `Avatar 42`.
2. Hero card `marginTop 16`, `paddingH 20`: radius **24**, height **196**, photo + scrim `rgba(23,25,26,0.34)` (was 0.62 green), `shadows.md`.
   - `PulseDot 5` + eyebrow `labelSm` white 85 % "KAHE CAMPUS SPORTS".
   - Headline `headlineLg` white: **"Book your turf"** (was `display` with a hard-coded 27).
   - Body `bodySm` white 78 %, max width 260.
   - Primary button inset 20, height 52, radius `md`: **"Check availability"**.
3. Section header `marginTop 24`: **"Upcoming booking"** + text action "See all".
4. Booking card (white, radius 16, padding 16): time `titleMd` tabular, turf `titleMd`, status badge, 48×44 "Details" action; empty → inline `EmptyState` (compact: icon 48, title `titleMd`, body `bodySm`).
5. Section header `marginTop 24`: **"Our turfs"**.
6. Horizontal rail: cards **240×260**, gap 12, `paddingH 20`, 80 px peek (§3.4).
7. Quick info row (3 tiles, `flex:1`, gap 8): icon 20, `labelSm` label, `bodySm` value — **"Free booking / No payment needed"** stays (it is policy, not a price).
8. Bottom padding: `inset + 24` above the tab bar (56).

### 4.9 Turf details (`turf/[id].tsx`)

1. `AppBar` back + title "Turf details".
2. Gallery: full-bleed width × **220**, `pagingEnabled`, dots 8 px (active 20×8) bottom-centre over a soft scrim; photo press → gallery is scroll-only (no modal needed).
3. `paddingH 20`: title `headlineMd` + `bodySm` muted location; sport chips row (chip spec, gap 8).
4. **Price line** `labelSm` `primary`: **"Free for KAHE students"**.
5. Section **"About"** `titleMd` + `bodyMd` description.
6. Section **"Facilities"**: 3-column grid (icon 20 + `fine` label, gap 12), max 6, then text button **"Show all"** (48) expanding the remainder in place — one list only (§5.4).
7. Section **"Opening hours"**: 7-day strip (day `labelSm` + state dot) or `InfoRow`s, `bodyMd`.
8. Section **"Rules"**: `Bullet` list `bodySm`.
9. Bottom padding `inset + 96` (clears the action bar).
10. **BottomActionBar:** single full-width primary **"Book this turf"** (52) — the fee block is gone (§5.3); disabled state reads "Turf closed".

### 4.10 Slot picker (`booking/slot-picker.tsx`)

1. `AppBar` "Pick a time" + subtitle `bodySm` "{turf} · {sport}".
2. Turf summary row: white, radius 16, padding 12, photo 54 radius 12, name `titleMd`, meta `bodySm` "1 hour · Free for KAHE students".
3. Section **"Choose a date"** `titleMd` + caption `fine` "Book up to {n} days ahead": date cells **56×72**, gap 8, horizontal scroll (§3.7).
4. Section **"Available times"** + caption `fine` "Fixed one-hour slots".
5. Slot list: `SlotRow` 64 px, gap 8 (§3.8) — no radio circles, no icon tiles.
6. Loading: 4 skeletons 64 high radius 12; closed day → `Banner` warning; none → `EmptyState` "No slots on this day".
7. **BottomActionBar:** selected summary `bodySm` muted ("Tue 14 Oct · 18:00 – 19:00") + primary **"Continue"** (52) — guests see **"Sign in to book"**.

### 4.11 Booking summary (`booking/summary.tsx`)

1. `AppBar` "Review your booking".
2. Summary card (radius 16, padding 16): photo 64 radius 12 + name `titleLg` + sport `bodySm`; divider; `InfoRow`s Date / Time / Duration / Sport (`bodyMd` labels muted, values `titleMd` tabular).
3. **Price card** (fill `infoSoft`, radius 16, padding 16): icon well 40×40 radius 14, `bodySm` muted **"Price"**, value `headlineMd` `primary` **"Free for KAHE students"**, right column `fine` muted "No payment · Student booking".
4. Section **"Booking rules"** + `fine` "Please read before confirming": 4 bullets `bodySm`.
5. Agreement card: Checkbox (44 hit) + `bodyMd` "I agree to the turf rules and cancellation policy."; border becomes `primary` when checked.
6. Bottom padding `inset + 96`.
7. **BottomActionBar:** primary **"Confirm booking"** (52) with check icon; error banner above it when present.

### 4.12 Booking confirmed (`booking/confirmed/[id].tsx`)

1. `Screen` `paddingTop 24`, centred.
2. `SuccessMark 92` — check path draws in **420 ms** spring, final state immediate under reduced motion.
3. Title `headlineLg` **"You're booked"** `marginTop 16`; body `bodyMd` muted, max width 300: "Your turf slot is reserved."
4. Booking-ID card (fill `infoSoft`, radius 16, padding 16, `marginTop 20`): eyebrow `labelSm` "BOOKING ID", value `headlineMd` tabular, selectable.
5. Details card `marginTop 16`: photo 56 radius 12 + name `titleLg` + sport `bodySm` + `StatusBadge`; divider; InfoRows Date / Time / Duration.
6. Actions `marginTop 20`, gap 8: primary **"View my bookings"** (52) + outline **"Back to home"** (48).
7. Footnote `fine` muted `marginTop 16`: **"Free for KAHE students — no payment is taken."**

### 4.13 My Bookings (`(tabs)/bookings.tsx`)

1. `AppBar` "Your bookings" / "Upcoming and past sessions".
2. Segmented control (48 high) — **Upcoming · Past · Cancelled** (§3.6).
3. List `paddingH 20`, gap 12, `paddingBottom inset + 24`.
4. Booking card: photo 56 radius 12, turf `titleMd`, date/time `bodySm` tabular, `StatusBadge`, chevron 20; pressed scale 0.99; row min height **72**.
5. Entrance: opacity + rise 8, stagger `min(i×40, 200)` ms.
6. Empty per tab (§6), loading = 3 card skeletons, error = `ErrorState`.
7. Cancel flow: `ConfirmDialog` (§3.18) — "Cancel this booking?" / "Keep booking" / confirm "Yes, cancel".

### 4.14 Booking details (`booking/[id].tsx`)

1. `AppBar` "Booking details".
2. Main card: `StatusBadge` + booking ID `fine` tabular (selectable); divider; photo 72 radius 16 + name `titleLg` + sport `bodySm` + `fine` `primary` "Free for KAHE students"; divider; InfoRows Date / Time / Duration / **Price → "Free for KAHE students"** (replaces "Booking fee / FREE").
3. Cancelled card (fill `surfaceContainer`, radius 16, padding 16) when applicable: "Booking cancelled" `titleMd` + reason `bodySm`.
4. Section **"Turf rules"**: muted card, 4 bullets `bodySm`.
5. "Free cancellation" card (fill `successSoft`): `bodySm` explaining the window.
6. **BottomActionBar:** danger-outline **"Cancel booking"** (48) → `ConfirmDialog`.

### 4.15 Notifications (`(tabs)/notifications.tsx`)

1. `AppBar` "Notifications" / "Booking updates".
2. List `paddingH 20`, gap 8, row min height **72**, radius 16.
3. Row: icon well 40×40 radius 12 (tone fill), title `titleMd` (unread 600 / read 400), body `bodySm` muted (2 lines max), time `fine` tabular right, unread dot 7×7 `primary`.
4. Read row fill `surface`, unread row fill `surfaceContainerLow`.
5. **No scrim anywhere behind this screen** (§5.9).
6. Empty: "You're all caught up" (§6). Loading: 4 row skeletons. Guest: read-only, no refresh.

### 4.16 Profile (`(tabs)/profile.tsx`)

1. `AppBar` "Profile" / "Your KAHE student account".
2. Identity card (fill `primary`, radius 16, padding 16): `Avatar 62` + name `titleLg` white + roll/email `bodySm` white 78 %; programme `bodyMd` white; pills row (radius `full`, `paddingH 8`, `paddingV 4`, fill `rgba(255,255,255,0.16)`, label `fine` white).
3. Section **"Academic details"**: flat card, 4 `InfoRow`s + dividers inset 64, `paddingV 8`.
4. Section **"Account"**: College email row + Email status row (48 min) with pill.
5. Section **"App"** (flat card, rows 56 min, dividers inset 64): Edit profile → Profile edit; Your bookings; Notifications.
6. Section **"Information"**: Help & support · Privacy policy · Terms & conditions · About (each opens `InfoSheet`).
7. Section: **"Sign out"** danger row (48) → `ConfirmDialog`.
8. Footnote `fine` muted, gap 4: **"Free for KAHE students — no payment is taken in this app."** / "Karpagam Academy of Higher Education · Sports Office".
9. Guest branch: green card (§4.7) + the same Information rows.

### 4.17 Profile edit (`profile/edit.tsx`)

1. `AppBar` "Edit profile" — subtitle `bodySm` **"Update the details we have on file"** (replaces "Only permitted fields").
2. Card: label `labelMd` + Full name input (52) + hint `fine` "Use the name on your college record."
3. Read-only card (flat, `paddingH 16`, `paddingV 8`): Roll number · Programme · Department · Admission year (`InfoRow`, dividers inset 64).
4. Info box (fill `surfaceContainer`, radius `md`, padding 12, icon 16): "Need a change we don't allow? Contact the Sports Office."
5. Primary **"Save changes"** (52), disabled until the name changes and is ≥ 3 chars; success toast "Profile updated."

### 4.18 Help / Privacy / Terms / About sheets

One `InfoSheet` (§3.17) rendering `src/content.ts` `INFO_DOCS`:
- Sheet: top radius 24, `paddingH 20`, `paddingTop 12`, grabber 36×4, header title `titleLg` + subtitle `bodySm` muted + close 44×44, scroll body `paddingTop 12`, `paddingBottom inset + 20`.
- Sections: heading `titleMd` (gap 8 above body) + body `bodyMd` muted, `marginBottom 16`; paragraph max width 320.
- About includes **"Version 1.0.0"** `fine`.
- Landing footer links open these same sheets (replacing the `Alert` stubs).

### 4.19 Staff: Dashboard (`(admin)/index.tsx`)

1. `AdminHeader`: eyebrow `labelSm` "KAHE SPORTS OFFICE", greeting `headlineMd`, date + "N active bookings today" `bodySm`, refresh 44×44.
2. Stats row `paddingH 20`, gap 8: 3 `StatTile` (`flex:1`, white, radius 16, padding 12): value `headlineMd` tabular, label `fine` muted.
3. Section **"Quick actions"** `marginTop 24`: tiles `flexBasis: 47%`, wrap, gap 8 (2 per row, 3rd full-width via `flexBasis: 100%` when odd — no orphan): icon well 32 radius 10, title `labelMd`, caption `fine` muted.
4. Section **"Today's schedule"** + "See all": flat card, rows `paddingV 12`, time column `minWidth 64` tabular, name `bodyMd`, `StatusBadge` right; empty → `fine` muted line.
5. Section **"Turfs"** + "Manage": card per turf (padding 12): name `titleMd` + status `Pill`, `ProgressBar` 6 high radius 3, "x of y slots" `fine`.
6. Bottom padding `inset + 24` above `AdminNavBar`.

### 4.20 Staff: Bookings (`(admin)/bookings.tsx`)

1. `AdminHeader` "Bookings" + dynamic subtitle `bodySm`.
2. Sticky filter block `paddingH 20`, gap 12: `SearchField` (48); **collapsible filter groups** — each row = `labelSm` label + summary chip; expanded shows one horizontal chip scroll (never a wrap wall): Date (All + 7), Status (4), Turf, Sport. Default: **only Date expanded** (today's problem: 8+ chips stacked before the first row).
3. List rows `AdminBookingRow` (min height 72, radius 16, padding 12, gap 12), gap 8, `paddingBottom inset + 24`, stagger `min(i×40,200)`.
4. Empty: `EmptyState` + **"Clear filters"** action.

### 4.21 Staff: Booking detail (`(admin)/admin-booking/[id].tsx`)

1. `AdminHeader` "Booking details" + back.
2. Status card: `StatusBadge` + ID `fine` tabular + "Created …" `fine`.
3. Student card: `Avatar 46` + name `titleLg` + email `bodySm`; divider; InfoRows Booking type → **"Student · Free"**, Sport.
4. Turf card: photo 64 radius 12 + name `titleLg` + sport `bodySm`; divider; Date / Time / Duration InfoRows.
5. Cancellation card (fill `surfaceContainer`) when applicable.
6. Edit mode (inline, replaces 3–5): 4 select fields (52) gap 12 + primary "Review changes" + text "Discard changes".
7. **BottomActionBar:** primary **"Edit booking"** (52) + danger-outline **"Cancel booking"** (48) — stacked pair, gap 8, ~112 px total (was ~120 and permanent; both stay mounted only while the booking is confirmed).

### 4.22 Staff: Turfs (`(admin)/turfs.tsx`)

1. `AdminHeader` "Turfs" + subtitle "N facilities · M open".
2. Card per turf (gap 12): photo band **118** radius top 16 with status `Pill` top-left (8/8); body padding 16: name `titleLg`, sport chips (gap 6), hours row `bodySm` (icon 16 + "{hours} · {n} fixed slots" — **count from data**).
3. Stats row: **2 figures only** (Booked today, Slots free) with top hairline, `paddingTop 8`, value `titleLg` tabular, label `fine` muted.
4. Buttons: row of two `flex:1` (Edit outline / Availability secondary, 48) + full-width text-danger **"Disable bookings"** (48).
5. Intro paragraph `bodySm` muted: **"All campus turfs are free for verified students."** (replaces the hard-coded "All three turfs…").

### 4.23 Staff: Edit turf (`(admin)/edit-turf/[id].tsx`)

1. `AdminHeader` "Edit turf" + subtitle = turf name.
2. Card **Photo**: horizontal thumbnails **108×74** radius 12, 2 px selected `primary` border, 20×20 check badge; caption `fine` "Choose from the approved campus photo set."
3. Card **Details**: Name + Description inputs (52 / multiline min 96).
4. Card **Sports**: chips (gap 8).
5. Card **Facilities**: chips (gap 8), max 6 + "Show all" (same collapse rule as §4.9).
6. Card **Opening days**: 7 weekday chips (gap 6), selected = `primary`.
7. Card **Active**: `Switch` row 56 min + `bodySm` subtitle.
8. **BottomActionBar:** primary "Save changes" (52) + text "Cancel" (48).

### 4.24 Staff: Availability (`(admin)/availability.tsx`)

1. `AdminHeader` "Availability" + back + refresh.
2. **Turf** row: horizontal chip scroll (gap 6), never wraps.
3. **Date** row: 7 cells **56×72** (§3.7) — weekday `labelSm` (was `9.5`), day `titleMd`, month `fine`.
4. Whole-day block card (fill `errorSoft`, radius 16, padding 12): lock icon 20 + reason `bodySm` + text action **"Reopen this date"** (48).
5. Section **"Time slots"** + caption `fine` + action **"Add slot"** (48).
6. Slot card (white, radius 16, padding 12): time range `titleMd` tabular + status `bodySm`; right: **one 44×44 overflow button** opening a sheet with the four actions (Block/Reopen · Weekly open/close · Edit timing · Delete) — replaces four 11 px inline links.
7. Slot editor sheet (§3.17): Start / End inputs (52, 24-hour), helper `fine`, primary "Save slot".
8. Bottom padding `inset + 24` above `AdminNavBar`.

### 4.25 Staff: Students (`(admin)/students.tsx`)

1. `AdminHeader` "Students" + subtitle counts `bodySm`.
2. `SearchField` (48).
3. Section header + card per student (padding 12, gap 8): row `Avatar 42` + name `titleMd` + meta `bodySm` + status `Pill`; detail lines `bodySm` muted (2 max); reason line `error` when present; **action row collapses to one primary + one overflow 44×44** (Verify / Flag / Academic / Pause / Restore live in the overflow sheet) — today 3 buttons wrap per card.
4. Academic editor modal (§3.18): year chips, semester chips, reason input multiline min 64, primary "Save".
5. Bottom padding `inset + 24`.

### 4.26 Staff: Settings (`(admin)/settings.tsx`)

1. `AdminHeader" "More & settings".
2. Section **"Operations"** (flat card, rows 56, dividers inset 64): Availability & time slots · Booking rules · Students & access.
3. Section **"Account"**: Notifications · Admin profile · **Sign out** (danger).
4. Section **"Recent activity"**: flat card, rows `paddingV 12`: action `bodyMd`, actor/entity `fine` tabular, reason `bodySm` muted, time `fine` right; max 10; empty → `fine` "No activity yet."
5. Footer `fine` centred: **"Booking is free for students. Activity history is kept for the Sports Office."**
6. Sheets: Booking rules (number inputs 52, each with `fine` helper — never raw camelCase keys: map `dailyLimit` → "Bookings per day", `bookingWindowDays` → "Days you can book ahead", `openingDays` → "Days the turf is open", plus a labelled fallback), Notifications (`Bullet` list), Admin profile (`InfoRow` list).

---

## 5. Fixes for the known problems

| # | Problem | Fix (exact) | Files |
|---|---|---|---|
| 1 | **Clashing blue login background** | Photo backdrop stops being sky-blue-tuned. Replace the 5-stop `rgba(6,58,110,…)` gradient with one neutral dark-green wash + two scrims over the photo: base wash `rgba(4,50,30,0.42)` full-bleed; top scrim `rgba(4,50,30,0.55) → rgba(4,50,30,0)` across the top 30 %; bottom scrim `rgba(4,50,30,0) → rgba(4,50,30,0.72)` across the bottom 55 % (locations `[0, 1]`, single `LinearGradient`, no stacked boxes, no banding). Photo keeps a 1.00→1.055 drift. Non-photo backdrop becomes flat `primaryDeep`. White sheet on top unchanged. | `src/ui/auth/AuthBackdrop.tsx` |
| 2 | **Developer text on login / elsewhere** | `login.tsx:261` → **"Sports Office staff sign in"**; `verify-email` notice → **"Email verified."**; `settings.tsx:307` → **"These settings are enforced by the booking service. Existing bookings keep their stored slot times."**; `settings.tsx:325` → **"Students see these updates in the app."**; `edit-turf` photo caption → **"Choose from the approved campus photo set."** Behaviour untouched in all five. | done in pilot |
| 3 | **"Booking fee FREE" bar** | Turf details footer loses the fee block → single full-width **"Book this turf"** primary button; the free line moves into the page body as `labelSm` `primary` **"Free for KAHE students"**. Summary: row label "Booking fee" → **"Price"**, value → **"Free for KAHE students"**. Booking details `InfoRow`: label **"Price"**, value **"Free for KAHE students"**, icon `pricetag-outline` kept. No number, no "FREE" shout, no fee wording anywhere. | `turf/[id].tsx:199-218`, `booking/summary.tsx:199`, `booking/[id].tsx:157` |
| 4 | **Repeated amenity lists** | Home turf cards carry **no** amenity chips (photo, name, sport, free line, slots). Turf details shows amenities **once** as a 3-column icon grid (icon 20 + `fine` label, gap 12), max 6 items, with **"Show all"** expanding the rest in place — never a second full list elsewhere on the screen. Admin turf cards keep sport chips but drop the duplicated stats row to two figures (booked today, slots free). | `src/ui/Tiles.tsx`, `turf/[id].tsx`, `(admin)/turfs.tsx` |
| 5 | **Heavy slot rows** | New `SlotRow` (§3.8): 64 px, time + duration on the left, status + icon on the right, **no radio circle**, no icon tile, no pill. Selection = 1.5 px primary border + `infoSoft` fill + check-circle. Unavailable rows lose their border entirely. Admin availability slots drop from 4 inline 11 px text links to **one overflow menu** (44×44) per row with the four actions inside a sheet. | `src/ui/SlotCard.tsx`, `(admin)/availability.tsx` |
| 6 | **Cramped tab bar** | §3.10: 56 px bar, `flex:1` + `minWidth:0` (90 px per tab at 360), `labelTab` 11/14/600, `numberOfLines={1}` + ellipsis + `maxFontSizeMultiplier={1.3}`, labels Home / Bookings / Notifications / Profile, active pill behind the icon only. | `app/(tabs)/_layout.tsx` |
| 7 | **Notification bell shown to guests** | Bell renders only when `state.status === "authenticated" && role !== "admin"`. Guests see the greeting + avatar only; the Notifications tab stays browsable read-only (it already is), so nothing is removed from a signed-in student. | `app/(tabs)/index.tsx:97-102` |
| 8 | **Watermark shapes** | `AmbientBackground` unmounted from `Screen`, `AuthScreen`, `splash` and dropped from `ui/index.ts` (done). `BackgroundMotion.tsx` is now unimported — delete the file only on your confirmation. | done in pilot |
| 9 | **Dimmed overlay behind notifications** | Scrim token changes from `rgba(3,58,33,0.62)` to **`rgba(23,25,26,0.45)`** everywhere (dialogs, sheets, `SelectField`, `GuestPrompt`). The heavy 62 % green wash over the Home hero photo is reduced to **`overlaySoft` at 0.34** (`rgba(23,25,26,0.34)`) so the photo stays alive under the greeting and bell. ⚠️ *I could not find an overlay rendered behind the Notifications screen itself (`notifications.tsx` has no scrim) — if "behind notifications" meant something else, tell me which screen and I will re-target this row.* | `theme.ts`, `Dialogs.tsx`, `SelectField.tsx`, `GuestPrompt.tsx`, `(tabs)/index.tsx:169` |
| 10 | **Guest prompt / dim** | `GuestPrompt` keeps its scrim at the new `overlay` value; copy unchanged. | `src/ui/auth/GuestPrompt.tsx` |
| 11 | **Provisional-list note shown to students** | `register.tsx:561` renders "Provisional KAHE department and programme list. Replace with the official list when the college supplies it." → **"Choose the closest match — the Sports Office can correct it later."** Behaviour unchanged. | `src/academic/catalogue.ts` (or the call site) |
| 12 | **Placeholder Terms/Privacy alerts** | `landing.tsx:137,141` `Alert.alert("Terms", "Terms will be available here.")` → open the real `InfoSheet` with `INFO_DOCS.terms` / `INFO_DOCS.privacy`, exactly as Profile does. | `landing.tsx` |
| 13 | **Internal-sounding subtitles** | `profile/edit.tsx:61` AppBar subtitle "Only permitted fields" → **"Update the details we have on file"**. | `profile/edit.tsx` |
| 14 | **Hard-coded counts** | "3 Turfs • Live Slots" (`splash.tsx`), "3 Campus Turfs" / "6 Daily Slots" (`index.tsx` QUICK_INFO) → derive from `getApi().getTurfs()` and settings, or drop the number: **"Campus turfs · Live slot availability"**. | `(auth)/splash.tsx`, `(tabs)/index.tsx` |
| 15 | **Guests locked out of Help/Privacy/Terms/About** | Profile's guest branch returns before the Information rows → render the same four `MenuRow`s in the guest branch so a guest can read the policies before signing up. | `(tabs)/profile.tsx` |

**Also fixed while in there (same rules):** hard-coded `fontSize` overrides removed in `Tiles.tsx:88,158,164,279` (10.5/12.5/12 → tokens), hero `fontSize: 27` → `headlineLg`, availability weekday `9.5` → `labelSm`, dashboard time column `width: 58` → `minWidth: 64` with tabular numerals.

---

## 6. Microcopy

Rules: sentence case, no exclamation marks, no jargon, max 2 lines for any empty/error body, verbs first on buttons.

### Buttons

| Context | Label |
|---|---|
| Primary CTA | "Book this turf" / "Check availability" / "Confirm booking" / "Save changes" / "Sign in" / "Create account" |
| Secondary | "Choose another date" / "View details" / "Edit details" |
| Text | "Show all" / "Clear filters" / "Try again" / "Cancel" |
| Destructive | "Cancel booking" → dialog confirm "Yes, cancel booking" |
| Disabled | label stays the same verb, colour only communicates disabled |
| Free line | **"Free for KAHE students"** (replaces every fee/FREE string) |

### Headings

| Screen | Heading |
|---|---|
| Opener | "Your campus turf, ready when you are." |
| Login | "Welcome back" |
| Register | "Create your account" (steps: "Student details" / "College email" / "Verify" / "Review") |
| Verify email | "Check your college inbox" |
| Forgot password | "Reset your password" |
| Home | "Hello, {first name}" (subtitle: "Book your turf and play.") |
| Turf details | turf name only |
| Slot picker | "Pick a time" |
| Summary | "Review your booking" |
| Confirmed | "You're booked" |
| My Bookings | "Your bookings" |
| Notifications | "Notifications" |
| Profile | "Profile" |

### Empty states

| Screen | Title | Body |
|---|---|---|
| Home (no turfs) | "No turfs yet" | "Campus facilities will appear here as soon as they are open for booking." |
| Slots (day full) | "No slots on this day" | "Try another date — the next open day is shown in the date strip." |
| Bookings (upcoming) | "Nothing booked yet" | "When you book a slot it will show up here." |
| Bookings (past) | "No past bookings" | "Completed sessions will collect here after you play." |
| Bookings (cancelled) | "No cancellations" | "Cancelled bookings will appear here." |
| Notifications | "You're all caught up" | "Booking confirmations and changes will appear here." |
| Search (no match) | "No matches" | "Try a different name, date or turf." |

### Errors

| Situation | Message |
|---|---|
| Generic load failure | "We couldn't load this right now." + "Try again" |
| Session expired | "Your session ended. Please sign in again." |
| Slot just taken | "That slot was just booked. Pick another time." |
| Cancel succeeded | "Booking cancelled." |
| Daily limit reached | "You've reached your booking limit for today." |
| Booking window closed | "Bookings open {n} days ahead." |
| Wrong email domain | "Use your @kahe.edu college email." |
| Password reset | "Password reset is unavailable." (current behaviour; see note below) |
| Network | "Check your connection and try again." |

**Known unreachable state (reported, logic untouched):** `forgot-password.tsx` sets `message` only to `""`, so the "Check your inbox" branch (`:49-107`) can never render. Restyle only — no logic change.

### Other strings

| Where | New copy |
|---|---|
| Register academic note | "Choose the closest match — the Sports Office can correct it later." |
| Profile edit subtitle | "Update the details we have on file" |
| Landing Terms / Privacy | open the real sheets (no alert, no placeholder sentence) |
| Opener footnote | "Campus turfs · Live slot availability" |
| Home quick info | "Free booking · No payment needed" (kept) |
| Profile footer | "Free for KAHE students — no payment is taken in this app." |
| Confirmed footnote | "Free for KAHE students — no payment is taken." |
| Admin rules note | "Booking is free for students. Activity history is kept for the Sports Office." |
| Admin settings sheet | "Students see these updates in the app." (replaces the Phase 2 line) |
| Staff sign-in link | "Sports Office staff sign in" |
| Verify email notice | "Email verified." |

---

## 7. Motion table

| Element | Trigger | Animation | Duration | Easing |
|---|---|---|---|---|
| Screen enter | navigation | opacity 0→1 + translateY 8→0 | 240 ms | `easeStandard` |
| Screen exit | navigation back | opacity 1→0 | 160 ms | `easeIn` |
| List row entrance | first render | opacity + translateY 8, staggered `min(i×40, 200)` ms | 240 ms | `easeOut` |
| Button press | press in/out | scale 1→0.98→1 | 120 ms | `easeOut` |
| Card press | press in/out | scale 1→0.99→1 | 120 ms | `easeOut` |
| Chip select | tap | fill + label crossfade | 160 ms | `easeOut` |
| Segmented select | tap | thumb/label crossfade | 160 ms | `easeOut` |
| Input focus | focus | border colour/width | 160 ms | `linear` |
| Skeleton shimmer | while loading | left→right highlight sweep | 1400 ms loop | `linear` |
| Pull to refresh | gesture release | native spinner | native | native |
| Success check (booking confirmed) | screen mount | path draw 0→100 % + scale 0.9→1 settle | 420 ms | `spring(damping 18, stiffness 240)` |
| Success toast | after confirm | opacity + rise 8 px | 240 ms | `easeOut` |
| Bottom sheet | open | translateY 100 %→0 | ≈400 ms | `sheetSpring` (damping 26, stiffness 280, mass 0.9) |
| Bottom sheet | dismiss | translateY 0→100 % | 240 ms | `easeIn` |
| Modal | open | scale 0.96→1 + fade | 200 ms | `easeOut` |
| Modal | dismiss | fade | 140 ms | `easeIn` |
| Toast auto-dismiss | 4000 ms | fade | 160 ms | `easeIn` |
| Tab indicator pill | tab change | opacity crossfade | 160 ms | `easeOut` |
| Hero photo drift | screen mount | scale 1→1.055 | 6000 ms | `linear`, once |
| **Reduced motion (all)** | `useReducedMotion()` | **opacity only, no translate/scale/sweep/stagger** | **120 ms** | `linear` |

Everything above runs on the UI thread (Reanimated shared values / worklets) where it is transform- or path-based; opacity-only transitions may use the native driver. Haptics: **not used** (the brief does not ask for them; `expo-haptics` stays installed but unused).

---

## 8. Accessibility checklist

- [ ] **Contrast ≥ 4.5:1 for all text** — verified: primary/white 8.1, onSurface 16, onSurfaceVariant 7.8, onSurfaceMuted 5.2 (white) / 4.7 (canvas), success 5.4, warning 5.0, error 6.5, onPrimaryMuted 5.5. Re-check any new pairing before shipping.
- [ ] **Touch targets ≥ 48 px** — buttons 52/48, icon buttons 44×44 + `hitSlop` 4 (=48), chips 36 + `hitSlop` 6 (=48), date cells 56×72, slot rows 64, tab items 90×56, switch rows 48.
- [ ] **Icon labels** — every icon-only control has `accessibilityLabel`; decorative images use `accessible={false}`; status is never colour-only (icon + text always accompany colour).
- [ ] **200 % font scale** — content uses tokens and wraps; the tab bar caps at 1.3× with single-line ellipsis (chrome, not content); buttons grow vertically (`minHeight`, not fixed `height`) so labels wrap instead of clipping; inputs use `minHeight: 52`.
- [ ] **Focus order** follows visual order; focus visible as a 2 px `primary` ring.
- [ ] **Reduced motion** honoured globally (§2.8 rule) — verified by toggling system "Remove animations".
- [ ] **Screen reader labels** on booking rows read as one sentence: "Turf 1, today 18:00 to 19:00, confirmed".
- [ ] **Tabular numerals** on all times/dates/IDs so columns don't shimmer.
- [ ] **Dynamic type on Android** — test at 1.0 / 1.3 / 2.0 font scale on a 360 px device (360×800) and a 412 px device.
- [ ] **Keyboard open** — primary action stays reachable above the keyboard on login, register, edit profile, edit turf, slot editor.

---

## 9. Open questions and gaps in this brief

Listed rather than guessed, per instruction:

1. **Onboarding** is requested in the deliverables but **does not exist** in the app. Per the addendum nothing is created; §4.2 documents the reserved shape only. *Confirm: leave it out.* — **assumed yes.**
2. **"The dimmed overlay behind notifications"** — `notifications.tsx` renders no scrim. The two candidate targets are the Home hero's 62 % green wash (`(tabs)/index.tsx:169`) and the 62 % sheet/dialog scrim (`colors.overlay`). This spec fixes **both** (hero → 0.34 neutral, scrim → 0.45 neutral). *If you meant a third thing, name the screen.*
3. **Two openers** exist (`landing.tsx` is the real entry; `(auth)/splash.tsx` is reachable only as login's back target). Both are kept and restyled identically (§4.1) — nothing is removed, per the addendum. *Optional follow-up: point login's back button at `/landing` and retire the duplicate.*
4. **Haptics** — the brief does not mention them, so STEP 4 ships none (`expo-haptics` stays installed, unused).
5. **Dev-only gallery route** — path not specified; chosen `app/(dev)/gallery.tsx`, registered only when `__DEV__` and redirected to `/(tabs)` in release builds. *Say the word if you want a different path.*
6. **Font packages** — `expo-font` + `@expo-google-fonts/inter` must be added with `npx expo install` (Inter is named by the brief; nothing ships Inter today). Stated as a new dependency in the STEP 6 report.
7. **`BackgroundMotion.tsx`** (watermark) is now unimported but not deleted — awaiting your confirmation.
