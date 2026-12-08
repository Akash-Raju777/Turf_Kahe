import type { ReactNode } from "react";
import { ActivityIndicator, Animated, StyleProp, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppButton } from "./Buttons";
import { useSkeletonPulse } from "./motion";
import { colors, radius, spacing, typography } from "../theme";
import type { IoniconName } from "./format";

/**
 * Skeleton block with a soft opacity pulse, so loading never shows a blank
 * screen. The pulse is a single native-driver opacity loop and stops as soon
 * as the skeleton unmounts.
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
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        { height, width, borderRadius: radius.md, backgroundColor: colors.surfaceContainerHigh, opacity: pulse },
        style,
      ]}
    />
  );
}

export function SkeletonCard() {
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.outlineVariant,
        padding: spacing.lg,
        gap: spacing.sm,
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
          gap: spacing.sm,
        },
        style,
      ]}
    >
      <View
        style={{
          width: 60,
          height: 60,
          borderRadius: 30,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.surfaceContainer,
          marginBottom: spacing.xs,
        }}
      >
        <Ionicons name={icon} size={26} color={colors.primary} />
      </View>
      <Text style={[typography.titleMd, { color: colors.onSurface, textAlign: "center" }]}>{title}</Text>
      {body ? (
        <Text
          style={[
            typography.bodyMd,
            { color: colors.onSurfaceMuted, textAlign: "center", maxWidth: 280, lineHeight: 20 },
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
          style={{ marginTop: spacing.sm, paddingHorizontal: spacing.xxl }}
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
        gap: spacing.sm,
      }}
    >
      <View
        style={{
          width: 58,
          height: 58,
          borderRadius: 29,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.surfaceContainerHigh,
          marginBottom: spacing.xs,
        }}
      >
        <Ionicons name="cloud-offline-outline" size={26} color={colors.primaryDeep} />
      </View>
      <Text style={[typography.titleMd, { color: colors.onSurface, textAlign: "center" }]}>{title}</Text>
      <Text
        style={[
          typography.bodyMd,
          { color: colors.onSurfaceMuted, textAlign: "center", maxWidth: 300, lineHeight: 20 },
        ]}
      >
        {message ?? "Please check your connection and try again."}
      </Text>
      {onRetry ? (
        <AppButton
          label={retryLabel}
          onPress={onRetry}
          variant="outline"
          size="sm"
          icon="refresh"
          fullWidth={false}
          style={{ marginTop: spacing.sm, paddingHorizontal: spacing.xl }}
        />
      ) : null}
    </View>
  );
}

type BannerTone = "success" | "error" | "info" | "warning";

const BANNER: Record<BannerTone, { bg: string; fg: string; icon: IoniconName }> = {
  success: { bg: colors.successSoft, fg: colors.success, icon: "checkmark-circle" },
  error: { bg: colors.surfaceContainerHigh, fg: colors.primaryDeep, icon: "alert-circle" },
  info: { bg: colors.infoSoft, fg: colors.info, icon: "information-circle" },
  warning: { bg: colors.warningSoft, fg: colors.warn, icon: "warning" },
};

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
    <View
      accessible
      accessibilityLiveRegion="polite"
      style={[
        {
          flexDirection: "row",
          alignItems: "flex-start",
          gap: spacing.sm,
          backgroundColor: palette.bg,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.outlineVariant,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
        },
        style,
      ]}
    >
      <Ionicons name={palette.icon} size={16} color={palette.fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        {message ? (
          <Text style={[typography.bodySm, { color: palette.fg, lineHeight: 18 }]}>{message}</Text>
        ) : null}
        {children}
      </View>
    </View>
  );
}
