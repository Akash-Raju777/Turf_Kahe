import { useState, useEffect } from "react";
import { ActivityIndicator, Animated, Pressable, StyleProp, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { colors, layout, motion, radius, spacing, typography } from "../theme";
import { usePressScale } from "./motion";
import type { IoniconName } from "./format";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "dangerOutline";
type ButtonSize = "sm" | "md";

export type AppButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IoniconName;
  iconRight?: IoniconName;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Marks an admin control that changes stored data with the edit accent. */
  editable?: boolean;
};

/**
 * Button system (DESIGN_SPEC.md §3.1).
 * - primary: deep green fill, white label, pressed darkens
 * - secondary: soft green fill, green label
 * - outline: white fill, hairline neutral border
 * - ghost: transparent, green label, neutral wash when pressed
 * - danger: muted brick fill (destructive)
 * Heights are 52 (md) / 48 (sm); radius is the shared 12.
 */
const PALETTE: Record<
  ButtonVariant,
  { bg: string; pressedBg: string; border: string; text: string; spinner: string }
> = {
  primary: {
    bg: colors.primary,
    pressedBg: colors.primaryDark,
    border: colors.primary,
    text: colors.onPrimary,
    spinner: colors.onPrimary,
  },
  secondary: {
    bg: colors.badgeBg,
    pressedBg: colors.badgeBgPressed,
    border: colors.badgeBg,
    text: colors.onBadge,
    spinner: colors.onBadge,
  },
  outline: {
    bg: colors.surface,
    pressedBg: colors.surfaceContainerLow,
    border: colors.outlineVariant,
    text: colors.onSurface,
    spinner: colors.primary,
  },
  ghost: {
    bg: "transparent",
    pressedBg: colors.surfaceContainerLow,
    border: "transparent",
    text: colors.primary,
    spinner: colors.primary,
  },
  danger: {
    bg: colors.error,
    pressedBg: colors.errorDark,
    border: colors.error,
    text: colors.onPrimary,
    spinner: colors.onPrimary,
  },
  dangerOutline: {
    bg: colors.surface,
    pressedBg: colors.errorSoft,
    border: colors.error,
    text: colors.error,
    spinner: colors.error,
  },
};

export function AppButton({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  iconRight,
  loading = false,
  disabled = false,
  fullWidth = true,
  style,
  accessibilityLabel,
  accessibilityHint,
  editable = false,
}: AppButtonProps) {
  const palette = PALETTE[variant];
  const buttonPalette = editable
    ? { bg: colors.editableSoft, pressedBg: colors.editableSoft, border: colors.editable, text: colors.editable, spinner: colors.editable }
    : palette;
  const inactive = disabled || loading;
  const [pressed, setPressed] = useState(false);
  const height = size === "sm" ? layout.buttonHeightSmall : layout.buttonHeight;
  const textColor = disabled ? colors.onSurfaceDisabled : buttonPalette.text;
  const fill = disabled
    ? colors.disabled
    : pressed && !inactive
      ? buttonPalette.pressedBg
      : buttonPalette.bg;
  const borderColor = disabled ? colors.disabled : pressed && !inactive ? fill : buttonPalette.border;
  const { scale, onPressIn, onPressOut } = usePressScale(motion.pressScale);
  const iconSize = size === "sm" ? 16 : 18;

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={() => {
        setPressed(true);
        onPressIn();
      }}
      onPressOut={() => {
        setPressed(false);
        onPressOut();
      }}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={[
        {
          minHeight: height,
          width: fullWidth ? "100%" : undefined,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: spacing.sm,
          paddingHorizontal: spacing.xl,
          borderRadius: radius.md,
          backgroundColor: fill,
          borderWidth: 1,
          borderColor,
          transform: [{ scale }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={buttonPalette.spinner} />
      ) : icon ? (
        <Ionicons name={icon} size={iconSize} color={textColor} />
      ) : null}
      <Text
        numberOfLines={1}
        style={[size === "sm" ? typography.labelMd : typography.labelLg, { color: textColor }]}
      >
        {label}
      </Text>
      {!loading && iconRight ? (
        <Ionicons name={iconRight} size={iconSize} color={textColor} />
      ) : null}
    </AnimatedPressable>
  );
}

/** Deep green fill, white label. */
export function PrimaryButton(props: Omit<AppButtonProps, "variant">) {
  return <AppButton {...props} variant="primary" />;
}

/** White fill with a green border and label. */
export function SecondaryButton(props: Omit<AppButtonProps, "variant">) {
  return <AppButton {...props} variant="secondary" />;
}

type IconButtonTone = "soft" | "ghost" | "light" | "dark" | "mint";

export type IconButtonProps = {
  name: IoniconName;
  onPress: () => void;
  tone?: IconButtonTone;
  size?: number;
  accessibilityLabel: string;
  badge?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function IconButton({
  name,
  onPress,
  tone = "soft",
  size = 20,
  accessibilityLabel,
  badge = false,
  disabled = false,
  style,
}: IconButtonProps) {
  const tones: Record<IconButtonTone, { bg: string; icon: string; border: string }> = {
    soft: { bg: colors.background, icon: colors.primary, border: colors.outlineVariant },
    mint: { bg: colors.surfaceContainer, icon: colors.primary, border: colors.surfaceContainer },
    ghost: { bg: "transparent", icon: colors.primary, border: "transparent" },
    light: { bg: colors.onPrimarySheet, icon: colors.onSurface, border: colors.shimmer },
    dark: { bg: colors.scrimTop, icon: colors.onPrimary, border: colors.onPrimaryLine },
  };
  const palette = tones[tone];
  const { scale, onPressIn, onPressOut } = usePressScale(motion.pressScale);
  const badgeBounce = useSharedValue(1);

  useEffect(() => {
    if (badge) {
      // Bounce animation when badge appears
      badgeBounce.value = 0;
      badgeBounce.value = withSequence(
        withSpring(1.3, { damping: 8, stiffness: 200 }),
        withSpring(1, { damping: 10, stiffness: 180 })
      );
      // Then subtle pulse
      setTimeout(() => {
        badgeBounce.value = withRepeat(
          withSequence(
            withTiming(1.08, { duration: 800 }),
            withTiming(1, { duration: 800 })
          ),
          -1,
          true
        );
      }, 400);
    } else {
      badgeBounce.value = 1;
    }
  }, [badge, badgeBounce]);

  const badgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgeBounce.value }],
  }));

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={[
        {
          width: 44,
          height: 44,
          borderRadius: radius.md,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: palette.bg,
          borderWidth: 1,
          borderColor: palette.border,
          opacity: disabled ? 0.55 : 1,
          transform: [{ scale }],
        },
        style,
      ]}
    >
      <Ionicons name={name} size={size} color={disabled ? colors.onSurfaceDisabled : palette.icon} />
      {badge ? (
        <Reanimated.View
          style={[
            {
              position: "absolute",
              top: 10,
              right: 11,
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: colors.primary,
              borderWidth: 1.5,
              borderColor: colors.surface,
            },
            badgeStyle,
          ]}
        />
      ) : null}
    </AnimatedPressable>
  );
}
