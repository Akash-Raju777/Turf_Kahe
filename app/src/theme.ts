/**
 * Shared KAHE Turf design tokens.
 *
 * STRICT TWO-COLOUR SYSTEM (with an admin edit accent)
 * ------------------------
 * The application is built from exactly two colours:
 *   1. Deep Karpagam Green  #075B35
 *   2. Pure White           #FFFFFF
 *
 * Every other value below is either a lighter/darker step of that same green,
 * a green-tinted neutral for text, or white with reduced opacity. There is no
 * blue, purple, orange, yellow, pink or red anywhere in the app — semantic
 * states (blocked, cancelled, warning) are expressed with deep green, neutral
 * text and surface tints instead of hue.
 *
 * Screens must take colours, spacing, radii, type, elevation and motion from
 * here rather than inventing values locally.
 */

export const colors = {
  // Brand greens — the single hue family used across the app.
  primary: "#075B35",
  primaryDark: "#064D2C",
  primaryDeep: "#033A21",
  primaryHover: "#0A6B3E",
  primaryAccent: "#0E7A47",
  primaryBright: "#17A05C",
  onPrimary: "#FFFFFF",

  // Surfaces — white, plus white tinted with the primary green.
  surface: "#FFFFFF",
  surfaceTint: "#F1F8F3",
  surfaceContainerLow: "#F7FBF8",
  surfaceContainer: "#E1F0E6",
  surfaceContainerHigh: "#EAF3EC",

  // Text — green-tinted neutrals for readable hierarchy on white.
  onSurface: "#12211A",
  onSurfaceVariant: "#37463D",
  onSurfaceMuted: "#5C6B62",
  onSurfaceDisabled: "#8B968F",

  // Lines and disabled surfaces.
  outline: "#A6B4AB",
  outlineVariant: "#E4ECE6",
  border: "#E4ECE6",
  disabled: "#D3DED7",

  // Badges.
  badgeBg: "#E1F0E6",
  onBadge: "#075B35",

  /**
   * Semantic states. Kept in the green/neutral family on purpose: the two-colour
   * rule wins over conventional red/amber/blue feedback colours, so states are
   * separated by tint depth, weight, icon and wording.
   */
  success: "#0E7A47",
  successSoft: "#E4F3EA",
  warning: "#3F4E45",
  warningSoft: "#EFF4F0",
  warn: "#3F4E45",
  error: "#0B3B26",
  errorSoft: "#E8F0EA",
  info: "#075B35",
  infoSoft: "#EAF3ED",

  // Admin-only edit affordance. Editable controls use this red accent so they
  // are visually distinct from read-only information across the admin area.
  editable: "#C62828",
  editableSoft: "#FDECEC",

  // Scrims and elevation.
  overlay: "rgba(3,58,33,0.62)",
  overlaySoft: "rgba(3,58,33,0.18)",
  shadow: "rgba(7,91,53,0.10)",
  shadowSm: "rgba(7,91,53,0.06)",
  shadowMd: "rgba(7,91,53,0.08)",
  shadowLg: "rgba(7,91,53,0.16)",

  /**
   * Cinematic surfaces used by the launch splash and the onboarding panel.
   * Every value here is a transparent or lifted step of the same green — no new
   * hue is introduced. `gradientTop` is primaryDeep at zero alpha, so the photo
   * collage melts into the panel instead of ending on a hard edge.
   */
  gradientTop: "rgba(3,58,33,0)",
  gradientBottom: "#033A21",
  glassBorder: "rgba(255,255,255,0.16)",
  glassFill: "rgba(255,255,255,0.10)",
  /** White at reduced strength — for dots, captions and Skip on the dark panel. */
  onPrimaryDim: "rgba(255,255,255,0.32)",
} as const;

/** 4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 spacing scale. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  page: 20,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 14,
  xl: 18,
  xxl: 24,
  full: 9999,
} as const;

/**
 * Typography scale.
 *
 * The project ships no font files, so the platform sans (Roboto on Android,
 * San Francisco on iOS) is used deliberately: it is native, fast and needs no
 * extra download. The scale is tuned so headings are strong but never
 * everything-is-bold: 700 for display/headlines, 600 for titles and labels,
 * 400–500 for body and supporting text.
 */
export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: "700" as const, letterSpacing: -0.7 },
  headlineLg: { fontSize: 23, lineHeight: 29, fontWeight: "700" as const, letterSpacing: -0.4 },
  headlineMd: { fontSize: 20, lineHeight: 26, fontWeight: "700" as const, letterSpacing: -0.3 },
  titleLg: { fontSize: 17, lineHeight: 23, fontWeight: "600" as const, letterSpacing: -0.15 },
  titleMd: { fontSize: 15.5, lineHeight: 21, fontWeight: "600" as const, letterSpacing: -0.1 },
  bodyLg: { fontSize: 16, lineHeight: 24, fontWeight: "400" as const },
  bodyMd: { fontSize: 14, lineHeight: 21, fontWeight: "400" as const },
  bodySm: { fontSize: 12.5, lineHeight: 18, fontWeight: "400" as const },
  labelLg: { fontSize: 15, lineHeight: 20, fontWeight: "600" as const, letterSpacing: -0.1 },
  labelMd: { fontSize: 13, lineHeight: 18, fontWeight: "600" as const },
  labelSm: { fontSize: 11, lineHeight: 15, fontWeight: "600" as const, letterSpacing: 0.6 },
  fine: { fontSize: 11.5, lineHeight: 16, fontWeight: "400" as const },
} as const;

export const shadows = {
  sm: {
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  md: {
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.09,
    shadowRadius: 14,
    elevation: 4,
  },
  lg: {
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 6,
  },
} as const;

export const layout = {
  screenPadding: spacing.page,
  buttonHeight: 52,
  buttonHeightSmall: 44,
  minTouchTarget: 44,
  /** Onboarding primary action — spec requires a taller, fully rounded pill. */
  ctaHeight: 56,
  /** Every tappable control clears the 48px accessibility minimum. */
  touchTarget: 48,
} as const;

/**
 * Motion tokens. Durations are short on purpose so animation never delays a
 * navigation or blocks a tap; the shared curve keeps movement consistent.
 */
export const motion = {
  /** Standard easing curve for entrances. */
  curve: "cubic" as const,
  fast: 180,
  base: 260,
  slow: 420,
  /** Extra delay added per item in a staggered list. */
  stagger: 55,
  /** Maximum total stagger so long lists never feel slow. */
  staggerCap: 320,
  /** Press-down scale for cards and rows. */
  pressScale: 0.98,
} as const;
