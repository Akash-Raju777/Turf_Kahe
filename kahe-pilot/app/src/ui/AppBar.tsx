import type { ReactNode } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing, typography } from "../theme";
import { usePressScale } from "./motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type AppBarProps = {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
  centerTitle?: boolean;
  variant?: "light" | "green" | "plain";
};

/** Student app header: white/plain surface, optional back affordance. */
export function AppBar({
  title,
  subtitle,
  onBack,
  right,
  centerTitle = false,
  variant = "light",
}: AppBarProps) {
  const insets = useSafeAreaInsets();
  const green = variant === "green";
  const bg = variant === "green" ? colors.primary : variant === "plain" ? "transparent" : colors.surface;
  const backPress = usePressScale(0.92);

  return (
    <View
      style={{
        backgroundColor: bg,
        paddingTop: insets.top + spacing.sm,
        paddingBottom: spacing.md,
        paddingHorizontal: spacing.lg,
        borderBottomWidth: variant === "light" ? 1 : 0,
        borderBottomColor: colors.outlineVariant,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
      }}
    >
      {onBack ? (
        <AnimatedPressable
          onPress={onBack}
          onPressIn={backPress.onPressIn}
          onPressOut={backPress.onPressOut}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => ({
            width: 36,
            height: 36,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: green ? "rgba(255,255,255,0.14)" : colors.surfaceTint,
            opacity: pressed ? 0.7 : 1,
            transform: [{ scale: backPress.scale }],
          })}
        >
          <Ionicons name="arrow-back" size={18} color={green ? colors.onPrimary : colors.onSurface} />
        </AnimatedPressable>
      ) : null}

      <View style={{ flex: 1, alignItems: centerTitle ? "center" : "flex-start" }}>
        {title ? (
          <Text
            numberOfLines={1}
            style={[typography.titleLg, { color: green ? colors.onPrimary : colors.onSurface }]}
          >
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text
            numberOfLines={2}
            style={[
              typography.bodySm,
              {
                color: green ? "rgba(255,255,255,0.78)" : colors.onSurfaceMuted,
                marginTop: 2,
              },
            ]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {right ? <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>{right}</View> : null}
    </View>
  );
}

export type AdminHeaderProps = {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  onBack?: () => void;
  right?: ReactNode;
  children?: ReactNode;
};

/** Admin header: deep green, information-dense and clearly operational. */
export function AdminHeader({
  title,
  subtitle,
  eyebrow = "KAHE TURF ADMIN",
  onBack,
  right,
  children,
}: AdminHeaderProps) {
  const insets = useSafeAreaInsets();
  const backPress = usePressScale(0.92);

  return (
    <View
      style={{
        backgroundColor: colors.primary,
        paddingTop: insets.top + spacing.sm,
        paddingHorizontal: spacing.page,
        paddingBottom: spacing.xl,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        {onBack ? (
          <AnimatedPressable
            onPress={onBack}
            onPressIn={backPress.onPressIn}
            onPressOut={backPress.onPressOut}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => ({
              width: 36,
              height: 36,
              borderRadius: 11,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(255,255,255,0.14)",
              opacity: pressed ? 0.7 : 1,
              transform: [{ scale: backPress.scale }],
            })}
          >
            <Ionicons name="arrow-back" size={18} color={colors.onPrimary} />
          </AnimatedPressable>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={[typography.labelSm, { color: "rgba(223,243,229,0.85)", letterSpacing: 1.1 }]}>
            {eyebrow}
          </Text>
          <Text
            numberOfLines={1}
            style={[typography.headlineMd, { color: colors.onPrimary, marginTop: 3 }]}
          >
            {title}
          </Text>
        </View>
        {right ? <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>{right}</View> : null}
      </View>

      {subtitle ? (
        <Text style={[typography.bodySm, { color: "rgba(255,255,255,0.78)", marginTop: 4 }]}>{subtitle}</Text>
      ) : null}

      {children ? <View style={{ marginTop: spacing.lg }}>{children}</View> : null}
    </View>
  );
}
