import { ActivityIndicator, Animated, Pressable, StyleProp, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, layout, radius, spacing, typography } from "../theme";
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
 * Two-colour button system, plus the admin-only editable accent.
 * - primary: deep green fill, white label
 * - secondary: white fill, green border and label
 * - outline: white fill, hairline neutral border
 * - danger: deepest green fill (destructive, never red)
 */
const PALETTE: Record<ButtonVariant, { bg: string; border: string; text: string }> = {
  primary: { bg: colors.primary, border: colors.primary, text: colors.onPrimary },
  secondary: { bg: colors.surface, border: colors.primary, text: colors.primary },
  outline: { bg: colors.surface, border: colors.outlineVariant, text: colors.onSurface },
  ghost: { bg: "transparent", border: "transparent", text: colors.primary },
  danger: { bg: colors.primaryDeep, border: colors.primaryDeep, text: colors.onPrimary },
  dangerOutline: { bg: colors.surface, border: colors.primaryDeep, text: colors.primaryDeep },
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
    ? { bg: colors.editableSoft, border: colors.editable, text: colors.editable }
    : palette;
  const inactive = disabled || loading;
  const height = size === "sm" ? layout.buttonHeightSmall : layout.buttonHeight;
  const textColor = disabled ? colors.onSurfaceDisabled : buttonPalette.text;
  const { scale, onPressIn, onPressOut } = usePressScale(0.97);

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={[
        {
          height,
          width: fullWidth ? "100%" : undefined,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: spacing.sm,
          paddingHorizontal: spacing.xl,
          borderRadius: radius.lg,
          backgroundColor: disabled ? colors.disabled : buttonPalette.bg,
          borderWidth: 1,
          borderColor: disabled ? colors.disabled : buttonPalette.border,
          transform: [{ scale }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
            color={editable ? colors.editable : variant === "primary" || variant === "danger" ? colors.onPrimary : colors.primary}
        />
      ) : icon ? (
        <Ionicons name={icon} size={size === "sm" ? 16 : 18} color={textColor} />
      ) : null}
      <Text
        numberOfLines={1}
        style={[typography.labelLg, { color: textColor, fontSize: size === "sm" ? 14 : 15 }]}
      >
        {label}
      </Text>
      {!loading && iconRight ? (
        <Ionicons name={iconRight} size={size === "sm" ? 16 : 18} color={textColor} />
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
    soft: { bg: colors.surfaceTint, icon: colors.primary, border: colors.outlineVariant },
    mint: { bg: colors.surfaceContainer, icon: colors.primary, border: colors.surfaceContainer },
    ghost: { bg: "transparent", icon: colors.primary, border: "transparent" },
    light: { bg: "rgba(255,255,255,0.94)", icon: colors.onSurface, border: "rgba(255,255,255,0.7)" },
    dark: { bg: "rgba(3,58,33,0.55)", icon: colors.onPrimary, border: "rgba(255,255,255,0.28)" },
  };
  const palette = tones[tone];
  const { scale, onPressIn, onPressOut } = usePressScale(0.92);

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
          width: 42,
          height: 42,
          borderRadius: 14,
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
        <View
          style={{
            position: "absolute",
            top: 9,
            right: 10,
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: colors.primary,
            borderWidth: 1.5,
            borderColor: colors.surface,
          }}
        />
      ) : null}
    </AnimatedPressable>
  );
}
