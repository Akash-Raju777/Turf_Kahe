import { useEffect, useState } from "react";
import { Animated, Easing, Text, View } from "react-native";
import { colors, motion, spacing, typography } from "../../theme";
import { useReducedMotion } from "../motion";

/**
 * Registration progress: one continuous track that eases forward as steps are
 * completed, plus a numbered dot for each step.
 */
export function Stepper({
  step,
  total,
  title,
  caption,
}: {
  step: number;
  total: number;
  title: string;
  caption: string;
}) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(step / total));

  useEffect(() => {
    if (reduced) {
      progress.setValue(step / total);
      return;
    }
    Animated.timing(progress, {
      toValue: step / total,
      duration: motion.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, reduced, step, total]);

  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });

  return (
    <View style={{ gap: spacing.md, paddingHorizontal: spacing.xl, paddingTop: spacing.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <View
          style={{
            flex: 1,
            height: 3,
            borderRadius: 2,
            backgroundColor: colors.surfaceContainer,
            overflow: "hidden",
          }}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 1, max: total, now: step }}
        >
          <Animated.View
            style={{ width, height: "100%", borderRadius: 2, backgroundColor: colors.primary }}
          />
        </View>
        <Text style={[typography.labelSm, { color: colors.onSurfaceMuted, letterSpacing: 0.8 }]}>
          {step}/{total}
        </Text>
      </View>

      <View style={{ flexDirection: "row", gap: 6 }}>
        {Array.from({ length: total }, (_, index) => {
          const done = index + 1 <= step;
          return (
            <View
              key={index}
              style={{
                width: done ? 18 : 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: done ? colors.primary : colors.surfaceContainer,
              }}
            />
          );
        })}
      </View>

      <View style={{ gap: 3 }}>
        <Text style={[typography.labelSm, { color: colors.primary, letterSpacing: 1.2 }]}>
          STEP {step} OF {total}
        </Text>
        <Text style={[typography.headlineMd, { color: colors.onSurface }]}>{title}</Text>
        <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]}>{caption}</Text>
      </View>
    </View>
  );
}
