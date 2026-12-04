import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { colors } from "../theme";
import { useReducedMotion } from "./motion";

type AmbientBackgroundProps = {
  /** Light screens use green pools; green shells use soft white pools. */
  tone?: "light" | "green";
};

/** Quiet, UI-thread sport motion for standard and auth screens. */
export function AmbientBackground({ tone = "light" }: AmbientBackgroundProps) {
  const reduced = useReducedMotion();
  const drift = useSharedValue(0);
  const shimmer = useSharedValue(0);
  const light = tone === "green" ? colors.onPrimary : colors.primary;

  useEffect(() => {
    if (reduced) {
      drift.value = 0;
      shimmer.value = 0;
      return;
    }

    drift.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 13000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 13000, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
    shimmer.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 7000, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 7000, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      false
    );

    return () => {
      cancelAnimation(drift);
      cancelAnimation(shimmer);
    };
  }, [drift, reduced, shimmer]);

  const fieldStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: -14 + drift.value * 28 },
      { translateY: 8 - drift.value * 18 },
      { rotate: `${-3 + shimmer.value * 6}deg` },
    ],
  }));
  const ballStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: -8 + drift.value * 24 },
      { translateY: -6 + shimmer.value * 24 },
      { rotate: `${-10 + drift.value * 28}deg` },
      { scale: 0.96 + shimmer.value * 0.08 },
    ],
  }));
  const secondBallStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: 10 - drift.value * 28 },
      { translateY: 6 - shimmer.value * 18 },
      { rotate: `${18 - drift.value * 36}deg` },
    ],
  }));

  const lineColor = tone === "green" ? colors.onPrimary : colors.primary;
  const opacity = tone === "green" ? 0.05 : 0.04;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[styles.field, { borderColor: lineColor, opacity }, fieldStyle]}
      >
        <View style={[styles.midline, { backgroundColor: lineColor }]} />
        <View style={[styles.centerCircle, { borderColor: lineColor }]} />
      </Animated.View>
      <Animated.View
        style={[styles.football, { opacity: opacity + 0.005 }, ballStyle]}
      >
        <Ionicons name="football-outline" size={128} color={light} />
      </Animated.View>
      <Animated.View
        style={[styles.footballSmall, { opacity: opacity - 0.01 }, secondBallStyle]}
      >
        <Ionicons name="football-outline" size={74} color={light} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    position: "absolute",
    width: 310,
    height: 190,
    borderRadius: 20,
    borderWidth: 1.5,
    top: 92,
    right: -118,
  },
  midline: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: "50%",
    width: 1,
  },
  centerCircle: {
    position: "absolute",
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 1.5,
    left: "50%",
    top: "50%",
    marginLeft: -31,
    marginTop: -31,
  },
  football: {
    position: "absolute",
    top: 120,
    right: 24,
  },
  footballSmall: {
    position: "absolute",
    bottom: 60,
    left: 16,
  },
});
