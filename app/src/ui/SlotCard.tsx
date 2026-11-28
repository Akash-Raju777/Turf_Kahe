import { Animated, Pressable, StyleProp, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "../theme";
import { formatTime } from "./format";
import { FadeSlideIn, staggerDelay, useSelectionPop } from "./motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type SlotStatus = "available" | "booked" | "blocked" | "past";

const STATUS_LABEL: Record<SlotStatus, string> = {
  available: "Available",
  booked: "Booked",
  blocked: "Blocked",
  past: "Past",
};

const STATUS_ICON: Record<SlotStatus, "ellipse-outline" | "lock-closed" | "remove-circle-outline" | "close"> = {
  available: "ellipse-outline",
  booked: "lock-closed",
  blocked: "remove-circle-outline",
  past: "close",
};

export type SlotCardProps = {
  startTime: string;
  endTime: string;
  status: SlotStatus;
  /** Block reason shown under a blocked slot. */
  reason?: string;
  selected?: boolean;
  onPress?: () => void;
  /** Position in the list, used for the staggered entrance. */
  index?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * One fixed time slot.
 *
 * The four states are separated without a second colour:
 * - available: white card, green time, open radio ring
 * - selected:  filled deep green, white text, filled tick
 * - booked:    tinted fill, muted text, lock
 * - blocked:   white card with a dashed deep-green border and the reason
 * - past:      tinted fill at reduced opacity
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
  const pop = useSelectionPop(selected, 1.015);

  const background = selected
    ? colors.primary
    : status === "booked"
      ? colors.surfaceContainerHigh
      : status === "past"
        ? colors.surfaceContainerLow
        : status === "blocked"
          ? colors.surface
          : colors.surface;

  const borderColor = selected
    ? colors.primary
    : status === "blocked"
      ? colors.primaryDeep
      : colors.outlineVariant;

  const timeColor = selected
    ? colors.onPrimary
    : status === "past" || status === "booked"
      ? colors.onSurfaceMuted
      : colors.onSurface;

  const captionColor = selected ? "rgba(255,255,255,0.78)" : colors.onSurfaceMuted;
  const statusColor = selected
    ? "rgba(255,255,255,0.92)"
    : status === "available"
      ? colors.primary
      : status === "blocked"
        ? colors.primaryDeep
        : colors.onSurfaceMuted;

  return (
    <FadeSlideIn delay={staggerDelay(index, 45)} offset={10} duration={320}>
      <AnimatedPressable
        disabled={disabled}
        onPress={onPress}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected, disabled }}
        accessibilityLabel={`${formatTime(startTime)} to ${formatTime(endTime)}, ${selected ? "Selected" : STATUS_LABEL[status]}`}
        style={[
          {
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
            minHeight: 62,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderStyle: status === "blocked" && !selected ? "dashed" : "solid",
            borderColor,
            backgroundColor: background,
            opacity: status === "past" ? 0.62 : 1,
            transform: [{ scale: pop }],
          },
          style,
        ]}
      >
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: selected
              ? "rgba(255,255,255,0.16)"
              : status === "booked"
                ? colors.surfaceContainer
                : colors.surfaceTint,
          }}
        >
          <Ionicons
            name="time-outline"
            size={17}
            color={selected ? colors.onPrimary : status === "blocked" ? colors.primaryDeep : colors.primary}
          />
        </View>

        <View style={{ flex: 1, gap: 1 }}>
          <Text
            style={[
              typography.labelLg,
              { color: timeColor, fontVariant: ["tabular-nums"], fontSize: 14.5 },
            ]}
          >
            {formatTime(startTime)} – {formatTime(endTime)}
          </Text>
          <Text style={[typography.fine, { color: selected ? "rgba(255,255,255,0.7)" : colors.onSurfaceMuted }]}>
            {status === "blocked" && reason ? reason : "1 hour · Free"}
          </Text>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <Text style={[typography.labelSm, { color: statusColor, letterSpacing: 0.2 }]}>
            {selected ? "Selected" : STATUS_LABEL[status]}
          </Text>
          {selected ? (
            <Ionicons name="checkmark-circle" size={19} color={colors.onPrimary} />
          ) : (
            <Ionicons
              name={STATUS_ICON[status]}
              size={16}
              color={status === "available" ? colors.outline : captionColor}
            />
          )}
        </View>
      </AnimatedPressable>
    </FadeSlideIn>
  );
}
