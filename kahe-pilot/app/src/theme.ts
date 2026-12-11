/**
 * Shared KAHE Turf design tokens.
 *
 * REVISION 2 — WHITE & GREEN
 * --------------------------
 * Two colours only: pure white and deep Karpagam Green #075B35.
 *
 * - Page and cards are pure white. Every soft surface, chip, divider, pressed
 *   state and disabled state is a *tint* of the one green on white (4 / 8 /
 *   12 / 20 / 40 / 60 %) — see `tints`.
 * - Text is green-black #0B1F16 with green-tinted mid tones. No neutral grey,
 *   no warm grey, no cream, no sand, no blue, no amber.
 * - Lines are a faint green hairline; depth comes from a very soft shadow
 *   tinted with the deep green, not from borders.
 * - Exactly one red exists: `error` / `errorDark` / `errorSoft`, reserved for
 *   errors and destructive actions (cancel, block, delete) and always shown
 *   with an icon and a label.
 * - Photos sit inside the palette behind a deep-green scrim.
 *
 * Source of truth: kahe-pilot/DESIGN_SPEC.md (Revision 2). Every screen and
 * component takes colour, spacing, radius, type, depth and motion from here
 * rather than inventing values locally.
 *
 * Typography: Inter, loaded in app/_layout.tsx — exactly three weights
 * (400 / 500 / 600). 400 reads, 500 acts, 600 heads. `fontFamily` is set per
 * token so the loaded face is used on both platforms; `fontWeight` is kept as
 * documentation and as the fallback when the font has not loaded yet.
 */

/** The one green. Every other colour in the system derives from it. */
export const GREEN = "#075B35" as const;

/**
 * The tint ladder: `GREEN` mixed into pure white at 4 / 8 / 12 / 20 / 40 / 60
 * percent. These six values are the entire surface, divider, chip, pressed and
 * disabled vocabulary of the app.
 */
export const tints = {
  step4: "#F5F8F7",
  step8: "#EBF2EF",
  step12: "#E1EBE7",
  step20: "#CDDED7",
  step40: "#9CBDAE",
  step60: "#6A9D86",
} as const;

export const colors = {
  // Brand greens — the single hue family used across the app.
  primary: "#075B35",
  primaryDark: "#05422A",
  primaryDeep: "#033A21",
  primaryHover: "#0A6B3E",
  primaryAccent: "#0E7A47",
  primaryBright: "#12855A",

  // White, and the white-alpha family used for type, lines and fills that sit
  // on top of a green surface (hero, identity card, glass buttons).
  onPrimary: "#FFFFFF",
  /** Secondary text on green — 5.5:1 on `primary`. */
  onPrimaryMuted: "rgba(255,255,255,0.78)",
  /** Standard secondary text on green — 7.1:1 on `primary`. */
  onPrimaryText: "rgba(255,255,255,0.92)",
  /** Translucent white fill for chips, avatars and pressed states on green. */
  onPrimarySoft: "rgba(255,255,255,0.16)",
  /** Faintest white fill — ghost controls and glass avatars on green. */
  onPrimaryFaint: "rgba(255,255,255,0.14)",
  /** Hairline border on green. */
  onPrimaryLine: "rgba(255,255,255,0.28)",
  /** Stronger white hairline on green. */
  onPrimaryLineStrong: "rgba(255,255,255,0.35)",
  /** Near-opaque white sheet that floats over a photograph. */
  onPrimarySheet: "rgba(255,255,255,0.96)",
  /** White veil used as a blur/dialog backdrop. */
  veil: "rgba(255,255,255,0.86)",
  /** Skeleton sweep highlight and its transparent ends. */
  shimmer: "rgba(255,255,255,0.65)",
  shimmerClear: "rgba(255,255,255,0)",

  // Surfaces — pure white everywhere. Hierarchy comes from type, space and a
  // soft green-tinted shadow, not from a second background colour.
  surface: "#FFFFFF",
  background: "#FFFFFF",
  surfaceContainerLow: tints.step4,
  surfaceContainer: tints.step8,
  surfaceContainerHigh: tints.step12,

  // Text — green-black and green mid tones.
  // Contrast on white: onSurface 17.2:1, onSurfaceVariant 9.7:1,
  // onSurfaceMuted 4.7:1 (all ≥ 4.5:1).
  onSurface: "#0B1F16",
  onSurfaceVariant: "#2C4A3D",
  onSurfaceMuted: "#5B7A6D",
  /** Disabled/inert text only — 3.6:1, WCAG-exempt because the control is off. */
  onSurfaceDisabled: "#6E8E81",

  // Lines. Prefer space and shadow; a hairline is the fallback.
  outline: tints.step60,
  outlineVariant: tints.step12,
  border: tints.step12,
  disabled: tints.step8,

  // Badges and soft-green fills (also the secondary button).
  badgeBg: tints.step12,
  badgeBgPressed: tints.step20,
  onBadge: "#075B35",

  /** Green wash behind a pressed ghost/text control. */
  pressedOverlay: "rgba(7,91,53,0.08)",

  /**
   * Semantic states. Success, warning and info are all the one green,
   * separated by tint depth (12 % / 20 % / 8 %) plus icon and label — the
   * palette has no second hue to spend on them. Error is the single red.
   */
  success: "#075B35",
  successSoft: tints.step12,
  warning: "#075B35",
  warningSoft: tints.step20,
  warn: "#075B35",
  error: "#A33B32",
  errorDark: "#8C3129",
  errorSoft: "#F8EFEF",
  info: "#075B35",
  infoSoft: tints.step8,

  // Admin edit affordance. Green, because editing is not destructive; the red
  // is reserved for delete/block/cancel which use `error` + an icon.
  editable: "#075B35",
  editableSoft: tints.step12,

  // Scrims and depth — all deep green, never neutral grey.
  /** Dialog / sheet / menu backdrop. */
  overlay: "rgba(3,58,33,0.50)",
  /** Light green wash used to calm a surface. */
  overlaySoft: "rgba(7,91,53,0.16)",
  /** Stacked gradient layers for the flat-green backdrop (non-photo fallback). */
  backdropLayer1: "rgba(3,58,33,0.30)",
  backdropLayer2: "rgba(3,58,33,0.28)",
  /** Base wash + Home hero scrim over a photograph, so white type holds. */
  heroScrim: "rgba(3,58,33,0.42)",
  /** Bottom-heavy scrim on a full-bleed photo. */
  scrimTop: "rgba(3,58,33,0.55)",
  scrimBottom: "rgba(3,58,33,0.72)",
  scrimClear: "rgba(3,58,33,0)",
  scrimVeil: "rgba(3,58,33,0.18)",
  scrimTint: "rgba(3,58,33,0.30)",

  // Shadow colour — deep green at low opacity, so shadows read as depth and
  // not as a grey smear on white.
  shadow: "rgba(3,58,33,0.10)",
  shadowSm: "rgba(3,58,33,0.06)",
  shadowMd: "rgba(3,58,33,0.10)",
  shadowLg: "rgba(3,58,33,0.14)",

  /** Transparent end of photo scrims — always a smooth gradient, no bands. */
  gradientTop: "rgba(3,58,33,0)",
} as const;

/** Spatial system: refined rhythm, slightly more generous than before. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  section: 32,
  page: 20,
  cardPadding: 20,
} as const;

/** One corner-radius system: 8 / 12 / 16 / 20 / 24, plus pill. */
export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
} as const;

/**
 * Typography scale — Inter, three weights only (400 / 500 / 600).
 * 400 reads, 500 acts (labels, buttons, tabs), 600 heads (titles, headlines).
 * Every time, date, count and booking ID in the app should also set
 * `fontVariant: ["tabular-nums"]` so columns do not shimmer.
 */
export const typography = {
  display: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "600" as const,
    letterSpacing: -0.8,
    fontFamily: "Inter_600SemiBold",
  },
  headlineLg: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: "600" as const,
    letterSpacing: -0.5,
    fontFamily: "Inter_600SemiBold",
  },
  headlineMd: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "600" as const,
    letterSpacing: -0.3,
    fontFamily: "Inter_600SemiBold",
  },
  titleLg: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "600" as const,
    letterSpacing: -0.2,
    fontFamily: "Inter_600SemiBold",
  },
  titleMd: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "600" as const,
    letterSpacing: -0.1,
    fontFamily: "Inter_600SemiBold",
  },
  bodyLg: { fontSize: 16, lineHeight: 24, fontWeight: "400" as const, letterSpacing: 0, fontFamily: "Inter_400Regular" },
  bodyMd: { fontSize: 15, lineHeight: 22, fontWeight: "400" as const, letterSpacing: 0, fontFamily: "Inter_400Regular" },
  bodySm: { fontSize: 13, lineHeight: 18, fontWeight: "400" as const, letterSpacing: 0, fontFamily: "Inter_400Regular" },
  labelLg: { fontSize: 16, lineHeight: 20, fontWeight: "500" as const, letterSpacing: 0, fontFamily: "Inter_500Medium" },
  labelMd: { fontSize: 14, lineHeight: 18, fontWeight: "500" as const, letterSpacing: 0, fontFamily: "Inter_500Medium" },
  labelSm: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500" as const,
    letterSpacing: 0.4,
    fontFamily: "Inter_500Medium",
  },
  /** Bottom tab bar only — single line, ellipsis, capped font scale. */
  labelTab: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "500" as const,
    letterSpacing: 0.1,
    fontFamily: "Inter_500Medium",
  },
  fine: { fontSize: 12, lineHeight: 16, fontWeight: "400" as const, letterSpacing: 0, fontFamily: "Inter_400Regular" },
} as const;

/**
 * Elevated shadow system — soft lift for sophisticated cards.
 * Shadow colour is deep green so depth reads as air, not dirt.
 */
export const shadows = {
  sm: {
    shadowColor: "#033A21",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: "#033A21",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
  lg: {
    shadowColor: "#033A21",
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.16,
    shadowRadius: 40,
    elevation: 12,
  },
  /** Elevated card — the signature lift for premium surfaces. */
  elevated: {
    shadowColor: "#033A21",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 32,
    elevation: 10,
  },
  /** Casts upward — bottom action bars, bottom sheets. */
  raised: {
    shadowColor: "#033A21",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 12,
  },
} as const;

export const layout = {
  screenPadding: spacing.page,
  buttonHeight: 52,
  buttonHeightSmall: 48,
  ctaHeight: 56,
  minTouchTarget: 48,
  touchTarget: 48,
  inputHeight: 52,
  headerHeight: 56,
  tabBarHeight: 56,
  slotRowHeight: 68,
  dateCellWidth: 56,
  dateCellHeight: 72,
  heroHeight: 240,
  turfCardHeight: 240,
  galleryHeight: 240,
  landingLogoWidth: 160,
  landingLogoHeight: 56,
  landingContentWidth: 400,
  landingBallSize: 148,
  landingBallIconSize: 124,
} as const;

/**
 * Motion tokens — smooth, premium, feature-rich animations.
 * Every animation respects reduced motion (120ms fade fallback).
 */
export const motion = {
  /** Shared easing curve name for entrances. */
  curve: "cubic" as const,
  easeIn: [0.4, 0, 1, 1] as [number, number, number, number],
  easeOut: [0, 0, 0.2, 1] as [number, number, number, number],
  easeStandard: [0.2, 0, 0, 1] as [number, number, number, number],
  /** Snappy micro-interactions */
  micro: 180,
  fast: 220,
  base: 280,
  slow: 420,
  /** Stagger timing */
  stagger: 50,
  staggerCap: 250,
  /** Press feedback */
  pressScale: 0.97,
  pressScaleSoft: 0.98,
  pressDuration: 140,
  /** Hero parallax */
  parallaxScale: 1.08,
  /** Shimmer/skeleton */
  shimmerDuration: 1600,
  /** Bottom sheet */
  sheetSpring: { damping: 22, stiffness: 320, mass: 0.85 },
  /** Success animation */
  successCheck: 480,
  successScale: 1.05,
  /** Reduced motion fallback */
  reducedDuration: 120,
  /** Landing/splash */
  landingDuration: 320,
  landingStagger: 90,
  landingPressScale: 0.97,
  landingFloatDuration: 2000,
} as const;
