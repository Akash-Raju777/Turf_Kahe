import { useEffect, useState, type ReactNode } from "react";
import { Animated, Easing, Pressable, StyleProp, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BookingStatus } from "../types";
import { colors, motion, radius, shadows, spacing, typography } from "../theme";
import { usePressScale, useSelectionPop } from "./motion";
import { initials, statusLabel, type IoniconName } from "./format";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/* -------------------------------------------------------------------------- */
/* Surfaces                                                                   */
/* -------------------------------------------------------------------------- */

export function Card({
  children,
  style,
  padded = true,
  tone = "default",
  flat = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  tone?: "default" | "mint" | "green" | "muted";
  flat?: boolean;
}) {
  const background =
    tone === "mint"
      ? colors.infoSoft
      : tone === "green"
        ? colors.primary
        : tone === "muted"
          ? colors.surfaceContainerLow
          : colors.surface;

  return (
    <View
      style={[
        {
          backgroundColor: background,
          borderRadius: radius.lg,
          padding: padded ? spacing.lg : 0,
          // Depth comes from the shadow; hairlines are reserved for list rows.
          ...(flat ? null : shadows.sm),
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: colors.outlineVariant }, style]} />;
}

export function SectionHeader({
  title,
  caption,
  actionLabel,
  onAction,
  actionTone = "default",
  style,
}: {
  title: string;
  caption?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionTone?: "default" | "editable";
  style?: StyleProp<ViewStyle>;
}) {
  const actionPress = usePressScale(0.96);

  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: spacing.sm,
          marginBottom: spacing.md,
        },
        style,
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[typography.titleLg, { color: colors.onSurface }]}>{title}</Text>
        {caption ? (
          <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]}>{caption}</Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <AnimatedPressable
          onPress={onAction}
          onPressIn={actionPress.onPressIn}
          onPressOut={actionPress.onPressOut}
          hitSlop={8}
          accessibilityRole="button"
          style={{ transform: [{ scale: actionPress.scale }] }}
        >
          <Text style={[typography.labelMd, { color: actionTone === "editable" ? colors.editable : colors.primary }]}>
            {actionLabel}
          </Text>
        </AnimatedPressable>
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Chips and badges                                                           */
/* -------------------------------------------------------------------------- */

type PillTone = "mint" | "success" | "danger" | "warning" | "neutral" | "info" | "dark";

/**
 * Every tone is a muted status colour or a soft tint (DESIGN_SPEC.md §3.9).
 * States are told apart by tint, wording and icon — never by saturation.
 */
const PILL_TONES: Record<PillTone, { bg: string; fg: string }> = {
  mint: { bg: colors.infoSoft, fg: colors.info },
  success: { bg: colors.successSoft, fg: colors.success },
  danger: { bg: colors.errorSoft, fg: colors.error },
  warning: { bg: colors.warningSoft, fg: colors.warn },
  neutral: { bg: colors.surfaceContainer, fg: colors.onSurfaceVariant },
  info: { bg: colors.infoSoft, fg: colors.info },
  dark: { bg: colors.primary, fg: colors.onPrimary },
};

export function Pill({
  label,
  tone = "mint",
  icon,
}: {
  label: string;
  tone?: PillTone;
  icon?: IoniconName;
}) {
  const palette = PILL_TONES[tone];
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        alignSelf: "flex-start",
        minHeight: 24,
        backgroundColor: palette.bg,
        paddingHorizontal: spacing.md,
        paddingVertical: 3,
        borderRadius: radius.full,
      }}
    >
      {icon ? <Ionicons name={icon} size={12} color={palette.fg} /> : null}
      <Text style={[typography.labelSm, { color: palette.fg, letterSpacing: 0 }]}>{label}</Text>
    </View>
  );
}

const STATUS_TONE: Record<BookingStatus, PillTone> = {
  confirmed: "success",
  completed: "neutral",
  cancelled: "danger",
  cancelled_by_admin: "danger",
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  return <Pill label={statusLabel(status)} tone={STATUS_TONE[status] ?? "neutral"} />;
}

export function Chip({
  label,
  selected = false,
  onPress,
  icon,
  disabled = false,
  style,
  editable = false,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IoniconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  editable?: boolean;
}) {
  const { scale, onPressIn, onPressOut } = usePressScale(0.97);
  const pop = useSelectionPop(selected, 1.03);

  const body = (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          minHeight: 36,
          paddingHorizontal: spacing.lg,
          paddingVertical: 8,
          borderRadius: radius.full,
          backgroundColor: selected
            ? editable
              ? colors.editable
              : colors.primary
            : editable
              ? colors.editableSoft
              : colors.surfaceContainer,
          borderWidth: 1,
          borderColor: selected
            ? editable
              ? colors.editable
              : colors.primary
            : editable
              ? colors.editable
              : colors.surfaceContainer,
          opacity: disabled ? 0.55 : 1,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={14} color={selected ? colors.onPrimary : editable ? colors.editable : colors.primary} /> : null}
      <Text
        style={[
          typography.labelMd,
          { color: selected ? colors.onPrimary : editable ? colors.editable : colors.onSurfaceVariant, letterSpacing: 0 },
        ]}
      >
        {label}
      </Text>
    </View>
  );

  if (!onPress) return body;

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
      // 36 px visual height + 6 px vertical slop = the 48 px target (§3.5).
      hitSlop={{ top: 6, bottom: 6, left: 0, right: 0 }}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={label}
      style={{ transform: [{ scale: Animated.multiply(scale, pop) }] }}
    >
      {body}
    </AnimatedPressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Rows, stats, identity                                                      */
/* -------------------------------------------------------------------------- */

export function InfoRow({
  label,
  value,
  icon,
  emphasis = false,
}: {
  label: string;
  value: string;
  icon?: IoniconName;
  emphasis?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.md,
        paddingVertical: 9,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        {icon ? <Ionicons name={icon} size={16} color={colors.onSurfaceMuted} /> : null}
        <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]}>{label}</Text>
      </View>
      <Text
        numberOfLines={2}
        style={[
          emphasis ? typography.titleLg : typography.titleMd,
          { color: colors.onSurface, flexShrink: 1, textAlign: "right", fontVariant: ["tabular-nums"] },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

export function MenuRow({
  icon,
  label,
  description,
  onPress,
  tone = "default",
  right,
  accessibilityLabel,
  editable = false,
}: {
  icon: IoniconName;
  label: string;
  description?: string;
  onPress: () => void;
  tone?: "default" | "danger";
  right?: ReactNode;
  accessibilityLabel?: string;
  editable?: boolean;
}) {
  const danger = tone === "danger";
  const accent = editable ? colors.editable : danger ? colors.error : colors.primary;
  const { scale, onPressIn, onPressOut } = usePressScale(0.985);
  const [chevron] = useState(() => new Animated.Value(0));

  const nudge = (to: number) => {
    Animated.timing(chevron, { toValue: to, duration: motion.fast, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  };

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={() => {
        onPressIn();
        nudge(1);
      }}
      onPressOut={() => {
        onPressOut();
        nudge(0);
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={{ transform: [{ scale }] }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.md,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.lg,
          backgroundColor: colors.surface,
        }}
      >
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: radius.md,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: editable ? colors.editableSoft : danger ? colors.errorSoft : colors.surfaceContainerLow,
          }}
        >
          <Ionicons name={icon} size={18} color={accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={[
              typography.bodyLg,
              { color: editable ? colors.editable : danger ? colors.error : colors.onSurface },
            ]}
          >
            {label}
          </Text>
          {description ? (
            <Text style={[typography.fine, { color: colors.onSurfaceMuted, marginTop: 2 }]} numberOfLines={1}>
              {description}
            </Text>
          ) : null}
        </View>
        {right ?? (
          <Animated.View
            style={{
              transform: [
                { translateX: chevron.interpolate({ inputRange: [0, 1], outputRange: [0, 3] }) },
              ],
            }}
          >
            <Ionicons
              name="chevron-forward"
              size={18}
              color={editable ? colors.editable : danger ? colors.error : colors.onSurfaceDisabled}
            />
          </Animated.View>
        )}
      </View>
    </AnimatedPressable>
  );
}

export function Avatar({ name, size = 52, tone = "mint" }: { name?: string; size?: number; tone?: "mint" | "green" }) {
  const label = initials(name);
  const green = tone === "green";
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: green ? colors.onPrimarySoft : colors.surfaceContainer,
        borderWidth: green ? 1 : 0,
        borderColor: colors.onPrimaryLineStrong,
      }}
    >
      <Text
        style={{
          color: green ? colors.onPrimary : colors.primary,
          fontWeight: "700",
          fontSize: size * 0.36,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export function StatTile({
  icon,
  value,
  label,
  note,
  tone = "default",
}: {
  icon: IoniconName;
  value: string | number;
  label: string;
  note?: string;
  tone?: "default" | "green";
}) {
  const green = tone === "green";
  return (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        backgroundColor: green ? colors.primary : colors.surface,
        borderRadius: radius.lg,
        padding: spacing.md,
        ...shadows.sm,
      }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: radius.sm,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: green ? colors.onPrimarySoft : colors.surfaceContainer,
          marginBottom: spacing.sm,
        }}
      >
        <Ionicons name={icon} size={15} color={green ? colors.onPrimary : colors.primary} />
      </View>
      <Text
        style={[
          typography.headlineMd,
          { color: green ? colors.onPrimary : colors.onSurface, fontVariant: ["tabular-nums"] },
        ]}
      >
        {value}
      </Text>
      <Text
        numberOfLines={2}
        style={[
          typography.labelSm,
          {
            color: green ? colors.onPrimaryMuted : colors.onSurfaceMuted,
            marginTop: 2,
            letterSpacing: 0,
            minHeight: 28,
          },
        ]}
      >
        {label}
      </Text>
      {note ? (
        <Text
          numberOfLines={1}
          style={[
            typography.fine,
            { color: green ? colors.shimmer : colors.onSurfaceDisabled, marginTop: 2 },
          ]}
        >
          {note}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Checkbox with a spring-animated tick: the box fills, the tick pops and the
 * whole control gives a small press response.
 */
export function Checkbox({
  checked,
  onChange,
  label,
  accessibilityLabel,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  accessibilityLabel?: string;
}) {
  const { scale, onPressIn, onPressOut } = usePressScale(0.97);
  const [tick] = useState(() => new Animated.Value(checked ? 1 : 0));
  const [box] = useState(() => new Animated.Value(checked ? 1 : 0));

  useEffect(() => {
    const useNative = true;
    Animated.spring(tick, {
      toValue: checked ? 1 : 0,
      useNativeDriver: useNative,
      friction: 5,
      tension: 140,
    }).start();
    Animated.timing(box, {
      toValue: checked ? 1 : 0,
      duration: motion.fast,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [checked, tick, box]);

  return (
    <AnimatedPressable
      onPress={() => onChange(!checked)}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={{ transform: [{ scale }] }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.md, paddingVertical: spacing.sm }}>
        <Animated.View
          style={{
            width: 22,
            height: 22,
            borderRadius: radius.sm,
            alignItems: "center",
            justifyContent: "center",
            marginTop: 1,
            borderWidth: 1.5,
            borderColor: box.interpolate({
              inputRange: [0, 1],
              outputRange: [colors.outline, colors.primary],
            }),
            backgroundColor: box.interpolate({
              inputRange: [0, 1],
              outputRange: [colors.surface, colors.primary],
            }),
          }}
        >
          <Animated.View
            style={{
              opacity: tick,
              transform: [{ scale: tick.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
            }}
          >
            <Ionicons name="checkmark" size={14} color={colors.onPrimary} />
          </Animated.View>
        </Animated.View>
        <Text style={[typography.bodyMd, { color: colors.onSurface, flex: 1, lineHeight: 20 }]}>{label}</Text>
      </View>
    </AnimatedPressable>
  );
}

export function Bullet({ children }: { children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, paddingVertical: 3 }}>
      <Ionicons name="checkmark-circle" size={17} color={colors.primaryAccent} style={{ marginTop: 1 }} />
      <Text style={[typography.bodySm, { color: colors.onSurfaceVariant, flex: 1, lineHeight: 18 }]}>
        {children}
      </Text>
    </View>
  );
}

export function ProgressBar({ value, tone = "green" }: { value: number; tone?: "green" | "white" }) {
  const percentage = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <View
      style={{
        height: 7,
        borderRadius: 4,
        backgroundColor: tone === "white" ? colors.onPrimarySoft : colors.surfaceContainer,
        overflow: "hidden",
      }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: percentage }}
    >
      <View
        style={{
          width: `${percentage}%`,
          height: "100%",
          borderRadius: 4,
          backgroundColor: tone === "white" ? colors.onPrimary : colors.primaryAccent,
        }}
      />
    </View>
  );
}
