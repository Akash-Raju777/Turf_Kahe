import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { colors } from "../../theme";
import { useReducedMotion } from "../motion";

/**
 * The brand light behind the head of the auth sheets: one soft bloom and two
 * hairline rings that turn very slowly. It is the same language as the launch
 * screen, so the sign-in page feels like the same app and not a photo template.
 */
export function AuthHeaderScene({ size }: { size: number }) {
  const reduced = useReducedMotion();
  const spin = useSharedValue(0);
  const breath = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      spin.value = 0;
      breath.value = 0.5;
      return;
    }
    spin.value = withRepeat(withTiming(1, { duration: 64000, easing: Easing.linear }), -1, false);
    breath.value = withRepeat(
      withTiming(1, { duration: 6400, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    return () => {
      cancelAnimation(spin);
      cancelAnimation(breath);
    };
  }, [breath, reduced, spin]);

  const bloomStyle = useAnimatedStyle(() => ({
    opacity: 0.72 + breath.value * 0.28,
    transform: [{ scale: 0.96 + breath.value * 0.05 }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.52 + breath.value * 0.2,
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));

  const side = Math.round(size);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center" }]}>
      <Animated.View style={[{ position: "absolute", top: -side * 0.3, width: side, height: side }, bloomStyle]}>
        <Svg width={side} height={side}>
          <Defs>
            <RadialGradient id="authHeadGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={colors.onPrimary} stopOpacity={0.24} />
              <Stop offset="0.46" stopColor={colors.onPrimary} stopOpacity={0.08} />
              <Stop offset="1" stopColor={colors.onPrimary} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={side / 2} cy={side / 2} r={side / 2} fill="url(#authHeadGlow)" />
        </Svg>
      </Animated.View>

      <Animated.View
        style={[
          { position: "absolute", top: -side * 0.19, width: side * 0.82, height: side * 0.82 },
          ringStyle,
        ]}
      >
        <Svg width={side * 0.82} height={side * 0.82} viewBox="0 0 100 100">
          <Circle cx="50" cy="50" r="48.6" stroke={colors.onPrimary} strokeOpacity={0.9} strokeWidth={0.22} fill="none" />
          <Circle cx="50" cy="50" r="33" stroke={colors.onPrimary} strokeOpacity={0.5} strokeWidth={0.2} fill="none" />
          <Circle cx="50" cy="1.6" r="0.9" fill={colors.onPrimary} fillOpacity={0.7} />
        </Svg>
      </Animated.View>
    </View>
  );
}
