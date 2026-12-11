import { Animated, Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Booking, Turf } from "../types";
import { colors, motion, radius, shadows, spacing, typography } from "../theme";
import { getTurfPhoto } from "./assets";
import { formatDateLong, slotRange } from "./format";
import { usePressScale } from "./motion";
import { Pill, StatusBadge } from "./Surfaces";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedView = Animated.View;

/**
 * Compact turf card used on the student home rail (DESIGN_SPEC.md §3.4).
 * 240 wide, photo-led, `radius.lg` + `shadows.md`, and the price line is the
 * policy statement "No booking fee" — never a number. The availability
 * line derives its figure from `openDays` rather than a hard-coded count.
 */
export function TurfCard({
  turf,
  onPress,
  width = 240,
  availableSlots,
}: {
  turf: Turf;
  onPress: () => void;
  width?: number;
  availableSlots?: number;
}) {
  const { scale, onPressIn, onPressOut } = usePressScale(motion.pressScaleSoft);

  // Availability indicator color and text
  const getAvailability = () => {
    if (!turf.enabled) {
      return { color: colors.onSurfaceDisabled, text: "Closed", dotColor: colors.outline };
    }
    if (availableSlots === undefined) {
      return { color: colors.onSurfaceVariant, text: "Check slots", dotColor: colors.primary };
    }
    if (availableSlots === 0) {
      return { color: colors.error, text: "Fully booked", dotColor: colors.error };
    }
    if (availableSlots <= 2) {
      return { color: colors.warning, text: `${availableSlots} slot${availableSlots === 1 ? "" : "s"} left`, dotColor: "#F59E0B" };
    }
    return { color: colors.success, text: `${availableSlots} slots open`, dotColor: colors.success };
  };

  const availability = getAvailability();

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={`${turf.name}. ${turf.sports.join(", ")}. ${availability.text}.`}
      style={{
        width,
        minHeight: 260,
        backgroundColor: colors.surface,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.outlineVariant,
        overflow: "hidden",
        ...shadows.md,
        transform: [{ scale }],
      }}
    >
      {({ pressed }) => (
        <>
          <View style={{ height: 140, backgroundColor: colors.surfaceContainer }}>
            <Image
              source={getTurfPhoto(turf)}
              style={{ width: "100%", height: "100%" }}
              resizeMode="cover"
              accessible={false}
            />
            {pressed ? (
              <AnimatedView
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
            <View style={{ position: "absolute", top: spacing.sm, left: spacing.sm }}>
              <Pill label={turf.enabled ? "Open" : "Closed"} tone={turf.enabled ? "success" : "neutral"} />
            </View>
          </View>

          <View style={{ padding: spacing.lg, gap: spacing.sm, flex: 1 }}>
            <Text style={[typography.titleLg, { color: colors.onSurface }]} numberOfLines={1}>
              {turf.name}
            </Text>
            <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]} numberOfLines={1}>
              {turf.sports.join(" · ")}
            </Text>
            <Text style={[typography.labelSm, { color: colors.primary }]}>No booking fee</Text>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: "auto" }}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: availability.dotColor,
                }}
              />
              <Text style={[typography.bodyMd, { color: availability.color, fontWeight: "500" }]}>
                {availability.text}
              </Text>
            </View>
          </View>
        </>
      )}
    </AnimatedPressable>
  );
}

/**
 * Booking summary card shared by the home screen and My Bookings
 * (DESIGN_SPEC.md §4.8 / §4.13): white, `radius.xl`, padding 16, a 64 px
 * photo, turf name, tabular date and time, and a status badge. Actions live in
 * a quiet footer so the card reads as one calm block.
 */
export function BookingCard({
  booking,
  onPress,
  onCancel,
  showActions = true,
}: {
  booking: Booking;
  onPress: () => void;
  onCancel?: () => void;
  showActions?: boolean;
}) {
  const card = usePressScale(motion.pressScaleSoft);

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={card.onPressIn}
      onPressOut={card.onPressOut}
      accessibilityRole="button"
      accessibilityLabel={`${booking.turfName ?? "Turf"}, ${formatDateLong(booking.date)}, ${slotRange(
        booking.slotStart,
        booking.slotEnd
      )}`}
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.xl,
        padding: spacing.lg,
        ...shadows.md,
        transform: [{ scale: card.scale }],
      }}
    >
      {({ pressed }) => (
        <>
          {pressed ? (
            <AnimatedView
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: colors.pressedOverlay,
                borderRadius: radius.xl,
              }}
            />
          ) : null}

          <View style={{ flexDirection: "row", gap: spacing.md }}>
            <Image
              source={getTurfPhoto({ id: booking.turfId })}
              style={{
                width: 64,
                height: 64,
                borderRadius: 14,
                backgroundColor: colors.surfaceContainer,
              }}
              resizeMode="cover"
              accessible={false}
            />

            <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
                <Text
                  style={[typography.titleMd, { color: colors.onSurface, flex: 1 }]}
                  numberOfLines={1}
                >
                  {booking.turfName ?? "Campus Turf"}
                </Text>
                <StatusBadge status={booking.status} />
              </View>

              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Ionicons name="calendar-outline" size={13} color={colors.onSurfaceMuted} />
                <Text
                  style={[
                    typography.bodySm,
                    { color: colors.onSurfaceMuted, fontVariant: ["tabular-nums"] },
                  ]}
                  numberOfLines={1}
                >
                  {formatDateLong(booking.date)}
                </Text>
              </View>

              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Ionicons name="time-outline" size={13} color={colors.primary} />
                <Text
                  style={[
                    typography.bodySm,
                    { color: colors.onSurfaceVariant, fontVariant: ["tabular-nums"] },
                  ]}
                  numberOfLines={1}
                >
                  {slotRange(booking.slotStart, booking.slotEnd)} · {booking.sport}
                </Text>
              </View>
            </View>
          </View>

          {showActions ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: spacing.sm,
                marginTop: spacing.md,
                paddingTop: spacing.md,
                borderTopWidth: 1,
                borderTopColor: colors.outlineVariant,
              }}
            >
              <Text
                style={[
                  typography.fine,
                  {
                    color: colors.onSurfaceMuted,
                    flexShrink: 1,
                    fontVariant: ["tabular-nums"],
                  },
                ]}
                numberOfLines={1}
              >
                {booking.id}
              </Text>

              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                <Pressable
                  onPress={onPress}
                  accessibilityRole="button"
                  accessibilityLabel="View booking details"
                  hitSlop={6}
                  style={({ pressed }) => ({
                    minHeight: 44,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    paddingHorizontal: spacing.md,
                    borderRadius: radius.full,
                    backgroundColor: pressed ? colors.surfaceContainer : "transparent",
                  })}
                >
                  <Text style={[typography.labelMd, { color: colors.primary }]}>Details</Text>
                  <Ionicons name="chevron-forward" size={14} color={colors.primary} />
                </Pressable>

                {onCancel ? (
                  <Pressable
                    onPress={onCancel}
                    accessibilityRole="button"
                    accessibilityLabel="Cancel booking"
                    hitSlop={6}
                    style={({ pressed }) => ({
                      minHeight: 44,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      paddingHorizontal: spacing.md,
                      borderRadius: radius.full,
                      borderWidth: 1,
                      borderColor: colors.error,
                      backgroundColor: pressed ? colors.errorSoft : colors.surface,
                    })}
                  >
                    <Ionicons name="close" size={14} color={colors.error} />
                    <Text style={[typography.labelMd, { color: colors.error }]}>Cancel</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}
        </>
      )}
    </AnimatedPressable>
  );
}

/** Admin row for booking lists: compact, scannable, status-first. */
export function AdminBookingRow({
  booking,
  onPress,
}: {
  booking: Booking;
  onPress: () => void;
}) {
  const { scale, onPressIn, onPressOut } = usePressScale(motion.pressScale);

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={`${booking.studentName}. ${booking.turfName ?? ""}. ${formatDateLong(booking.date)}.`}
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.md,
        gap: 6,
        minHeight: 72,
        ...shadows.sm,
        transform: [{ scale }],
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <Text style={[typography.titleMd, { color: colors.onSurface, flex: 1 }]} numberOfLines={1}>
          {booking.studentName}
        </Text>
        <StatusBadge status={booking.status} />
      </View>
      <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]} numberOfLines={1}>
        {booking.turfName ?? "Campus Turf"} · {booking.sport}
      </Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: spacing.sm,
        }}
      >
        <Text
          style={[typography.bodySm, { color: colors.onSurfaceVariant, fontVariant: ["tabular-nums"] }]}
          numberOfLines={1}
        >
          {formatDateLong(booking.date)} · {slotRange(booking.slotStart, booking.slotEnd)}
        </Text>
        <Text
          style={[typography.fine, { color: colors.onSurfaceDisabled, fontVariant: ["tabular-nums"] }]}
          numberOfLines={1}
        >
          {booking.id}
        </Text>
      </View>
    </AnimatedPressable>
  );
}
