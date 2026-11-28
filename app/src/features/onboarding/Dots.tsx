/**
 * Three paging dots. The active dot springs wider (pill) while the inactive
 * dots settle back to a circle — a single shared-value spring keeps the whole
 * row in sync instead of animating each dot independently.
 */
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, withSpring } from "react-native-reanimated";
import { colors, radius } from "@/src/theme";

const DOT = 8;
const ACTIVE_WIDTH = 26;

export type DotsProps = {
  count: number;
  index: number;
};

export function Dots({ count, index }: DotsProps) {
  return (
    <View style={styles.row} accessibilityRole="tablist" accessibilityLabel={`Step ${index + 1} of ${count}`}>
      {Array.from({ length: count }, (_, i) => (
        <Dot key={i} active={i === index} position={i + 1} total={count} />
      ))}
    </View>
  );
}

function Dot({ active, position, total }: { active: boolean; position: number; total: number }) {
  const progress = useDerivedValue(() => withSpring(active ? 1 : 0, { damping: 16, stiffness: 220 }));

  const style = useAnimatedStyle(() => ({
    width: DOT + (ACTIVE_WIDTH - DOT) * progress.value,
    opacity: 0.35 + 0.65 * progress.value,
  }));

  return (
    <Animated.View
      style={[styles.dot, style]}
      accessibilityState={{ selected: active }}
      accessibilityLabel={`Step ${position} of ${total}`}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 20,
  },
  dot: {
    height: DOT,
    borderRadius: radius.full ?? 9999,
    backgroundColor: colors.onPrimary,
  },
});
