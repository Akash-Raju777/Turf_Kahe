import { Image, StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { colors } from "@/src/theme";

export type SplashTone = "onGreen" | "onWhite";

export type TurfMarkProps = {
  /** `onGreen` renders white artwork for the green stage, `onWhite` green artwork for the disc. */
  tone: SplashTone;
  /** When false the lockup is shown fully resolved (used inside the disc). */
  animated: boolean;
  crest: SharedValue<number>;
  rule: SharedValue<number>;
  wordmark: SharedValue<number>;
  slogan: SharedValue<number>;
};

const CREST_WIDTH = 206;
/** Source artwork is 560 × 325. */
const CREST_HEIGHT = Math.round((CREST_WIDTH * 325) / 560);

/**
 * The launch lockup: official Karpagam crest → hairline rule → "KAHE TURF" →
 * slogan. Pure typography and the supplied logo — no bouncing ball, no court
 * line, nothing decorative that competes with the brand.
 *
 * Both tones render an identical layout, so the white → green crossfade during
 * the disc hand-off lands pixel for pixel on top of itself.
 */
export function TurfMark({
  tone,
  animated,
  crest,
  rule,
  wordmark,
  slogan,
}: TurfMarkProps) {
  const onGreen = tone === "onGreen";
  const color = onGreen ? colors.surface : colors.primary;
  const logo = onGreen ? require("../../../assets/logo-white.png") : require("../../../assets/logo-green.png");

  const crestStyle = useAnimatedStyle(() => {
    const p = animated ? crest.value : 1;
    return {
      opacity: p,
      transform: [{ translateY: (1 - p) * 16 }, { scale: 0.94 + p * 0.06 }],
    };
  });

  const ruleStyle = useAnimatedStyle(() => {
    const p = animated ? rule.value : 1;
    return {
      opacity: p * (onGreen ? 0.5 : 0.42),
      transform: [{ scaleX: p }],
    };
  });

  const textStyle = useAnimatedStyle(() => {
    const p = animated ? wordmark.value : 1;
    return {
      opacity: Math.min(1, p * 1.15),
      transform: [{ translateY: (1 - p) * 10 }, { scale: 0.95 + p * 0.05 }],
    };
  });

  const sloganStyle = useAnimatedStyle(() => {
    const p = animated ? slogan.value : 1;
    return {
      opacity: p * (onGreen ? 0.82 : 0.72),
      transform: [{ translateY: (1 - p) * 8 }],
    };
  });

  return (
    <Animated.View
      style={styles.lockup}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={crestStyle}>
        <Image
          source={logo}
          style={{ width: CREST_WIDTH, height: CREST_HEIGHT }}
          resizeMode="contain"
          accessible={false}
        />
      </Animated.View>

      <Animated.View style={[styles.rule, { backgroundColor: color }, ruleStyle]} />

      <Animated.Text style={[styles.text, { color }, textStyle]}>KAHE TURF</Animated.Text>
      <Animated.Text style={[styles.slogan, { color }, sloganStyle]}>PLAY YOUR GAME.</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  lockup: {
    alignItems: "center",
  },
  rule: {
    width: 96,
    height: 1.5,
    borderRadius: 1,
    marginTop: 22,
  },
  text: {
    marginTop: 18,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: 1.8,
    fontWeight: "800",
  },
  slogan: {
    marginTop: 7,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 2.4,
    fontWeight: "600",
  },
});
