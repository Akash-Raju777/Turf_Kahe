import { Animated, Pressable, StyleProp, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, motion, radius, spacing, typography } from "../theme";
import { formatTime } from "./format";
import { FadeSlideIn, staggerDelay, usePressScale, useSelectionPop } from "./motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type SlotStatus = "available" | "booked" | "blocked" | "past";

const STATUS_LABEL: Record<SlotStatus, string> = {
  available: "Available",
  booked: "Booked",
  blocked: "Blocked",
  past: "Past",
};

export type SlotCardProps = {
  startTime: string;
  endTime: string;
  status: SlotStatus;
  /** Block reason shown under a blocked slot. */
  reason?: string;
  selected?: boolean;
  onPress: () => void;
  /** Position in the list, used for the staggered entrance. */
  index?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * One fixed time slot (DESIGN_SPEC.md §3.8).
 *
 * 64 px row, no radio circle: selection is told apart by a tinted fill, a
 * 1.5 px primary border and a check-circle, which all survive 200 % system
 * font scale. States — available / selected / booked / past / blocked — each
 * get their own fill, border and status word, so colour is never the only
 * signal.
 */
export function SlotCard({
  startTime,
  endTime,
  status,
  reason,
  selected = false,
  onPress,
  index = 0,
  style,
}: SlotCardProps) {
  const disabled = status !== "available";
  const pop = useSelectionPop(selected, 1.01);
  const { scale, onPressIn, onPressOut } = usePressScale(motion.pressScaleSoft);

  const background = selected
    ? colors.infoSoft
    : status === "blocked"
      ? colors.errorSoft
      : status === "booked" || status === "past"
        ? colors.surfaceContainer
        : colors.surface;

  const borderColor = selected
    ? colors.primary
    : status === "available"
      ? colors.outlineVariant
      : "transparent";

  const timeColor = selected
    ? colors.onSurface
    : status === "booked" || status === "past"
      ? colors.onSurfaceDisabled
      : colors.onSurface;

  const statusColor = selected
    ? colors.primary
    : status === "available"
      ? colors.primary
      : status === "blocked"
        ? colors.error
        : colors.onSurfaceDisabled;

  return (
    <FadeSlideIn delay={staggerDelay(index, 50)} offset={8} duration={motion.base}>
      <AnimatedPressable
        disabled={disabled}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected, disabled }}
        accessibilityLabel={`${formatTime(startTime)} to ${formatTime(endTime)}, ${selected ? "Selected" : STATUS_LABEL[status]}`}
        style={[
          {
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.lg,
            minHeight: 68,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            borderRadius: radius.lg,
            borderWidth: selected ? 2 : 1,
            borderColor,
            backgroundColor: background,
            opacity: status === "past" ? 0.5 : 1,
            overflow: "hidden",
            transform: [{ scale: disabled ? 1 : Animated.multiply(scale, pop) }],
          },
          style,
        ]}
      >
        {({ pressed }) => (
          <>
            {pressed && !disabled ? (
              <Animated.View
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: colors.pressedOverlay,
                }}
              />
            ) : null}
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={[
                  typography.titleMd,
                  { color: timeColor, fontVariant: ["tabular-nums"] },
                ]}
              >
                {formatTime(startTime)} – {formatTime(endTime)}
              </Text>
              <Text style={[typography.bodySm, { color: selected ? colors.onSurfaceVariant : colors.onSurfaceMuted }]}>
                {status === "blocked" && reason ? reason : "60 min"}
              </Text>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={[typography.labelMd, { color: statusColor }]}>
                {selected ? "Selected" : STATUS_LABEL[status]}
              </Text>
              {selected ? (
                <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
              ) : status === "available" ? (
                <Ionicons name="time-outline" size={20} color={colors.primary} />
              ) : status === "blocked" ? (
                <Ionicons name="lock-closed" size={20} color={colors.error} />
              ) : (
                <Ionicons name="close" size={20} color={colors.onSurfaceDisabled} />
              )}
            </View>
          </>
        )}
      </AnimatedPressable>
    </FadeSlideIn>
  );
}
