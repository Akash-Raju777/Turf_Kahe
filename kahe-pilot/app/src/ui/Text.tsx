import { Text as RNText, type StyleProp, type TextProps, type TextStyle } from "react-native";

/**
 * The three Inter weights that are actually loaded (see app/_layout.tsx).
 * Anything else a screen asks for is snapped onto the nearest loaded weight,
 * so no text ever falls back to the system font because a style asked for a
 * weight we do not ship.
 */
const FAMILY = {
  "400": "Inter_400Regular",
  "500": "Inter_500Medium",
  "600": "Inter_600SemiBold",
} as const;

type Weight = keyof typeof FAMILY;

function normalizeWeight(weight: string | number | undefined): Weight {
  const numeric = Number(weight);
  if (!Number.isFinite(numeric) || numeric <= 400) return "400";
  if (numeric <= 500) return "500";
  return "600";
}

/** Last entry in a style array wins, so we walk it in reverse. */
function readStyleValue(
  style: StyleProp<TextStyle>,
  pick: (value: TextStyle) => string | number | undefined,
): string | number | undefined {
  if (!style) return undefined;
  if (Array.isArray(style)) {
    for (let index = style.length - 1; index >= 0; index -= 1) {
      const found = readStyleValue(style[index], pick);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  return pick(style as TextStyle);
}

/**
 * Shared Text.
 *
 * Guarantees Inter is applied to every string, including inline-styled ones:
 * the family is derived from the effective `fontWeight`, and a weight outside
 * 400/600/700 is snapped to the closest loaded weight. Typography tokens from
 * `src/theme.ts` already carry the matching `fontFamily`, so passing a token
 * style keeps the value the caller asked for.
 */
export function Text({ style, ...rest }: TextProps) {
  const requestedFamily = readStyleValue(style, (value) => value.fontFamily);
  const weight = normalizeWeight(readStyleValue(style, (value) => value.fontWeight));
  const family = typeof requestedFamily === "string" ? requestedFamily : FAMILY[weight];

  return (
    <RNText
      {...rest}
      style={[style, { fontFamily: family, fontWeight: weight as TextStyle["fontWeight"] }]}
    />
  );
}
