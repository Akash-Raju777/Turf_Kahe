import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { AppButton } from "./Buttons";
import { FadeSlideIn, useReducedMotion, useSkeletonPulse } from "./motion";
import { colors, motion, radius, shadows, spacing, typography } from "../theme";
import type { IoniconName } from "./format";

/**
 * Skeleton block: a soft opacity pulse plus a left-to-right shimmer sweep, so
 * loading never shows a blank screen and never looks frozen. Under reduced
 * motion the sweep and the pulse are dropped entirely and the block renders
 * static (DESIGN_SPEC.md §3.15).
 */
export function Skeleton({
  height = 16,
  width = "100%",
  style,
}: {
  height?: number;
  width?: number | `${number}%`;
  style?: StyleProp<ViewStyle>;
}) {
  const pulse = useSkeletonPulse();
  const reduced = useReducedMotion();
  const [sweep] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration: motion.shimmerDuration,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, sweep]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          height,
          width,
          overflow: "hidden",
          borderRadius: radius.md,
          backgroundColor: colors.surfaceContainerHigh,
          opacity: reduced ? 1 : pulse,
        },
        style,
      ]}
    >
      {reduced ? null : (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [
                {
                  translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-220, 520] }),
                },
              ],
            },
          ]}
        >
          <LinearGradient
            colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.65)", "rgba(255,255,255,0)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      )}
    </Animated.View>
  );
}

export function SkeletonCard() {
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: spacing.sm,
        ...shadows.sm,
      }}
    >
      <Skeleton height={14} width="45%" />
      <Skeleton height={12} width="70%" />
      <Skeleton height={12} width="55%" />
    </View>
  );
}

/** Shared busy indicator: deep green spinner plus a quiet label. */
export function LoadingIndicator({ label = "Loading…", size = "large" }: { label?: string; size?: "small" | "large" }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm }}>
      <ActivityIndicator size={size} color={colors.primary} />
      <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted }]}>{label}</Text>
    </View>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl }}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  icon = "calendar-outline",
  title,
  body,
  actionLabel,
  onAction,
  style,
}: {
  icon?: IoniconName;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        {
          alignItems: "center",
          paddingVertical: spacing.huge,
          paddingHorizontal: spacing.lg,
          gap: spacing.lg,
        },
        style,
      ]}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.surfaceContainer,
        }}
      >
        <Ionicons name={icon} size={32} color={colors.onSurfaceMuted} />
      </View>
      <Text style={[typography.titleLg, { color: colors.onSurface, textAlign: "center" }]}>{title}</Text>
      {body ? (
        <Text
          style={[
            typography.bodyMd,
            { color: colors.onSurfaceMuted, textAlign: "center", maxWidth: 280 },
          ]}
        >
          {body}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <AppButton
          label={actionLabel}
          onPress={onAction}
          variant="secondary"
          size="sm"
          fullWidth={false}
          style={{ marginTop: spacing.xs, minWidth: 160, paddingHorizontal: spacing.xxl }}
        />
      ) : null}
    </View>
  );
}

export function ErrorState({
  title = "Couldn't load this",
  message,
  onRetry,
  retryLabel = "Try again",
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <View
      style={{
        alignItems: "center",
        paddingVertical: spacing.huge,
        paddingHorizontal: spacing.lg,
        gap: spacing.lg,
      }}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.errorSoft,
        }}
      >
        <Ionicons name="cloud-offline-outline" size={32} color={colors.error} />
      </View>
      <Text style={[typography.titleLg, { color: colors.onSurface, textAlign: "center" }]}>{title}</Text>
      <Text
        style={[
          typography.bodyMd,
          { color: colors.onSurfaceMuted, textAlign: "center", maxWidth: 300 },
        ]}
      >
        {message ?? "Please check your connection and try again."}
      </Text>
      {onRetry ? (
        <AppButton
          label={retryLabel}
          onPress={onRetry}
          variant="primary"
          size="sm"
          icon="refresh"
          fullWidth={false}
          style={{ marginTop: spacing.xs, minWidth: 160, paddingHorizontal: spacing.xl }}
        />
      ) : null}
    </View>
  );
}

type BannerTone = "success" | "error" | "info" | "warning";

const BANNER: Record<BannerTone, { bg: string; fg: string; icon: IoniconName }> = {
  success: { bg: colors.successSoft, fg: colors.success, icon: "checkmark-circle" },
  error: { bg: colors.errorSoft, fg: colors.error, icon: "alert-circle" },
  info: { bg: colors.infoSoft, fg: colors.info, icon: "information-circle" },
  warning: { bg: colors.warningSoft, fg: colors.warn, icon: "warning" },
};

/**
 * Toast / inline banner (DESIGN_SPEC.md §3.16): soft fill, matching text and
 * icon, 48 px minimum height, no border, and a 240 ms fade-and-rise entrance
 * that collapses to a plain fade under reduced motion. Callers own the
 * lifetime — an error banner stays until the caller clears it.
 */
export function Banner({
  tone,
  message,
  children,
  style,
}: {
  tone: BannerTone;
  message?: string;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = BANNER[tone];
  return (
    <FadeSlideIn offset={8} duration={motion.base}>
      <View
        accessible
        accessibilityLiveRegion="polite"
        style={[
          {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: spacing.sm,
            minHeight: 48,
            backgroundColor: palette.bg,
            borderRadius: radius.md,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            ...shadows.sm,
          },
          style,
        ]}
      >
        <Ionicons name={palette.icon} size={18} color={palette.fg} style={{ marginTop: 1 }} />
        <View style={{ flex: 1 }}>
          {message ? (
            <Text style={[typography.bodyMd, { color: palette.fg }]}>{message}</Text>
          ) : null}
          {children}
        </View>
      </View>
    </FadeSlideIn>
  );
}
