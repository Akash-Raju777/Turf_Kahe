import type { ReactNode } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, motion, radius, spacing, tints, typography } from "../theme";
import { usePressScale } from "./motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type AppBarProps = {
  title?: string;
  subtitle?: string;
  /** Small uppercase brand line that sits above the title. */
  eyebrow?: string;
  /** Tail of the title painted in brand green, e.g. the first name. */
  accent?: string;
  onBack?: () => void;
  right?: ReactNode;
  centerTitle?: boolean;
  variant?: "light" | "green" | "plain";
  /**
   * Draw a soft mint wash behind the bar that fades into the page, and lift the
   * title to headline size. Used by the home screen only.
   */
  wash?: boolean;
};

/**
 * Student app header (DESIGN_SPEC.md §3.11): 56 px row plus the top inset,
 * padding H 20, a 44×44 back button, and no border or shadow — the header
 * belongs to the page rather than sitting on top of it.
 */
export function AppBar({
  title,
  subtitle,
  eyebrow = "KAHE CAMPUS",
  accent,
  onBack,
  right,
  centerTitle = false,
  variant = "light",
  wash = true,
}: AppBarProps) {
  const insets = useSafeAreaInsets();
  const green = variant === "green";
  const bg = variant === "green" ? colors.primary : "transparent";
  const washed = wash && !green;
  const backPress = usePressScale(motion.pressScale);

  return (
    <View
      style={{
        backgroundColor: washed ? undefined : bg,
        paddingTop: insets.top + (washed ? spacing.xs : 0),
        paddingHorizontal: spacing.page,
        paddingBottom: washed ? spacing.md : 0,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        minHeight: 56,
      }}
    >
      {washed ? (
        <LinearGradient
          colors={[tints.step12, colors.surface]}
          locations={[0, 1]}
          pointerEvents="none"
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        />
      ) : null}

      {onBack ? (
        <AnimatedPressable
          onPress={onBack}
          onPressIn={backPress.onPressIn}
          onPressOut={backPress.onPressOut}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: radius.md,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: green ? colors.onPrimarySoft : colors.surfaceContainer,
            opacity: pressed ? 0.7 : 1,
            transform: [{ scale: backPress.scale }],
          })}
        >
          <Ionicons name="arrow-back" size={22} color={green ? colors.onPrimary : colors.onSurface} />
        </AnimatedPressable>
      ) : null}

      <View style={{ flex: 1, alignItems: centerTitle ? "center" : "flex-start", minWidth: 0 }}>
        {eyebrow ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: green ? colors.onPrimary : colors.primaryBright,
              }}
            />
            <Text
              numberOfLines={1}
              style={{
                fontSize: 10.5,
                lineHeight: 13,
                letterSpacing: 1.3,
                fontFamily: "Inter_500Medium",
                color: green ? colors.onPrimaryMuted : colors.onSurfaceMuted,
              }}
            >
              {eyebrow.toUpperCase()}
            </Text>
          </View>
        ) : null}

        {title ? (
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[typography.titleLg, { color: green ? colors.onPrimary : colors.onSurface }]}
          >
            {title}
            {accent ? (
              <Text style={{ color: green ? colors.onPrimary : colors.primary }}>{accent}</Text>
            ) : null}
          </Text>
        ) : null}

        {subtitle ? (
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[
              typography.bodySm,
              {
                color: green ? colors.onPrimaryMuted : colors.onSurfaceMuted,
                marginTop: washed ? 3 : 2,
              },
            ]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {right ? <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>{right}</View> : null}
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

/** Staff header: deep green, information-dense and clearly operational. */
export function AdminHeader({
  title,
  subtitle,
  eyebrow = "KAHE SPORTS OFFICE",
  onBack,
  right,
  children,
}: AdminHeaderProps) {
  const insets = useSafeAreaInsets();
  const backPress = usePressScale(motion.pressScale);

  return (
    <View
      style={{
        backgroundColor: colors.primary,
        paddingTop: insets.top + spacing.sm,
        paddingHorizontal: spacing.page,
        paddingBottom: spacing.xl,
        borderBottomLeftRadius: radius.xxl,
        borderBottomRightRadius: radius.xxl,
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
              width: 44,
              height: 44,
              borderRadius: radius.md,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: colors.onPrimarySoft,
              opacity: pressed ? 0.7 : 1,
              transform: [{ scale: backPress.scale }],
            })}
          >
            <Ionicons name="arrow-back" size={22} color={colors.onPrimary} />
          </AnimatedPressable>
        ) : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[typography.labelSm, { color: colors.onPrimaryMuted }]}>{eyebrow}</Text>
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[typography.headlineMd, { color: colors.onPrimary, marginTop: 3 }]}
          >
            {title}
          </Text>
        </View>
        {right ? <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>{right}</View> : null}
      </View>

      {subtitle ? (
        <Text numberOfLines={2} style={[typography.bodySm, { color: colors.onPrimaryMuted, marginTop: 4 }]}>
          {subtitle}
        </Text>
      ) : null}

      {children ? <View style={{ marginTop: spacing.lg }}>{children}</View> : null}
    </View>
  );
}
