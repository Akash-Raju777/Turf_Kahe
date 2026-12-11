/**
 * Premium interactive card with smooth press feedback and hover-like states.
 * Provides clear affordance that the card is tappable without being heavy-handed.
 */

import { type ReactNode } from "react";
import { Animated, Pressable, type StyleProp, type ViewStyle } from "react-native";
import { colors, motion, radius, shadows, spacing } from "../theme";
import { usePressScale } from "./motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type InteractiveCardProps = {
  children: ReactNode;
  onPress: () => void;
  /** Card elevation level */
  elevation?: "flat" | "sm" | "md" | "elevated";
  /** Corner radius */
  cornerRadius?: keyof typeof radius;
  /** Disable interaction */
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/**
 * Interactive card with premium press feedback:
 * - Scale down to 0.97 on press (smooth, not bouncy)
 * - Subtle shadow lift on press
 * - Green tint overlay on press
 * - Reduced opacity when disabled
 *
 * Usage:
 * ```tsx
 * <InteractiveCard onPress={() => navigate()} elevation="md">
 *   <TurfDetails />
 * </InteractiveCard>
 * ```
 */
export function InteractiveCard({
  children,
  onPress,
  elevation = "md",
  cornerRadius = "xl",
  disabled = false,
  style,
  accessibilityLabel,
}: InteractiveCardProps) {
  const { scale, onPressIn, onPressOut } = usePressScale(motion.pressScale);

  const shadowStyle =
    elevation === "flat"
      ? {}
      : elevation === "sm"
        ? shadows.sm
        : elevation === "elevated"
          ? shadows.elevated
          : shadows.md;

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius[cornerRadius],
          overflow: "hidden",
          ...shadowStyle,
          transform: [{ scale }],
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {({ pressed }) => (
        <>
          {/* Press overlay - subtle green tint */}
          {pressed && !disabled ? (
            <Animated.View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: colors.pressedOverlay,
                zIndex: 1,
              }}
            />
          ) : null}
          {children}
        </>
      )}
    </AnimatedPressable>
  );
}

/**
 * Elevated floating action button with premium interaction.
 * Always at the bottom of screen with safe area padding.
 */
export function FloatingActionButton({
  label,
  icon,
  onPress,
  disabled = false,
}: {
  label: string;
  icon?: ReactNode;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { scale, onPressIn, onPressOut } = usePressScale(0.95);

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        position: "absolute",
        bottom: spacing.xl,
        left: spacing.page,
        right: spacing.page,
        height: 56,
        borderRadius: radius.xl,
        backgroundColor: disabled ? colors.disabled : colors.primary,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.sm,
        paddingHorizontal: spacing.xl,
        ...shadows.raised,
        transform: [{ scale }],
      }}
    >
      {icon}
      <Animated.Text
        style={{
          fontSize: 16,
          fontWeight: "600",
          color: colors.onPrimary,
          fontFamily: "Inter_600SemiBold",
        }}
      >
        {label}
      </Animated.Text>
    </AnimatedPressable>
  );
}
