import { useEffect, useRef } from "react";
import { Animated, Easing, Image, Text, View } from "react-native";
import { colors, spacing, typography } from "../../theme";
import { useReducedMotion } from "../motion";

/**
 * Branded loading state for the auth flow: a breathing KAHE mark over a light
 * that travels back and forth. Deliberately not a generic spinner.
 */
export function KaheLoader({
  label = "One moment…",
  tone = "light",
  compact = false,
}: {
  label?: string;
  tone?: "light" | "dark";
  compact?: boolean;
}) {
  const reduced = useReducedMotion();
  const breathe = useRef(new Animated.Value(0)).current;
  const travel = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) return;
    const breath = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(breathe, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    const glide = Animated.loop(
      Animated.sequence([
        Animated.timing(travel, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(travel, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ])
    );
    breath.start();
    glide.start();
    return () => {
      breath.stop();
      glide.stop();
    };
  }, [breathe, reduced, travel]);

  const track = tone === "dark" ? "rgba(255,255,255,0.28)" : colors.surfaceContainer;
  const fill = tone === "dark" ? colors.surface : colors.primary;
  const text = tone === "dark" ? "rgba(255,255,255,0.86)" : colors.onSurfaceMuted;

  return (
    <View
      style={{ alignItems: "center", gap: compact ? spacing.sm : spacing.md, paddingVertical: spacing.sm }}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
    >
      <Animated.View
        style={{
          width: compact ? 36 : 46,
          height: compact ? 36 : 46,
          borderRadius: compact ? 12 : 15,
          backgroundColor: colors.surface,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: 1,
          borderColor: tone === "dark" ? "rgba(255,255,255,0.35)" : colors.outlineVariant,
          transform: [
            { scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) },
          ],
        }}
      >
        <Image
          source={require("../../../assets/kahe-logo.png")}
          style={{ width: compact ? 26 : 34, height: compact ? 24 : 31 }}
          resizeMode="contain"
          accessible={false}
        />
      </Animated.View>

      <View
        style={{
          width: compact ? 92 : 116,
          height: 3,
          borderRadius: 2,
          backgroundColor: track,
          overflow: "hidden",
        }}
      >
        <Animated.View
          style={{
            width: "42%",
            height: "100%",
            borderRadius: 2,
            backgroundColor: fill,
            transform: [
              { translateX: travel.interpolate({ inputRange: [0, 1], outputRange: [0, compact ? 53 : 67] }) },
            ],
          }}
        />
      </View>

      <Text style={[typography.fine, { color: text, letterSpacing: 0.2 }]}>{label}</Text>
    </View>
  );
}
