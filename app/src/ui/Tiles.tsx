import { Animated, Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Booking, Turf } from "../types";
import { colors, radius, shadows, spacing, typography } from "../theme";
import { getTurfPhoto } from "./assets";
import { formatDateLong, slotRange } from "./format";
import { usePressScale } from "./motion";
import { Pill, StatusBadge } from "./Surfaces";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Compact turf card used on the student home rail. Image leads the card. */
export function TurfCard({
  turf,
  onPress,
  width = 262,
}: {
  turf: Turf;
  onPress: () => void;
  width?: number;
}) {
  const { scale, onPressIn, onPressOut } = usePressScale(0.975);

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={`${turf.name}. ${turf.sports.join(", ")}. ${turf.enabled ? "Open" : "Closed"}.`}
      style={{
        width,
        backgroundColor: colors.surface,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.outlineVariant,
        overflow: "hidden",
        ...shadows.sm,
        transform: [{ scale }],
      }}
    >
      <View style={{ height: 132, backgroundColor: colors.surfaceContainer }}>
        <Image
          source={getTurfPhoto(turf)}
          style={{ width: "100%", height: "100%" }}
          resizeMode="cover"
          accessible={false}
        />
        <View style={{ position: "absolute", top: spacing.sm, left: spacing.sm }}>
          <Pill
            label={turf.enabled ? "Open today" : "Closed"}
            tone={turf.enabled ? "success" : "neutral"}
          />
        </View>
      </View>
      <View style={{ padding: spacing.md, gap: 7 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
          <Text style={[typography.titleMd, { color: colors.onSurface, flex: 1 }]} numberOfLines={1}>
            {turf.name}
          </Text>
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: colors.surfaceContainer,
            }}
          >
            <Ionicons name="arrow-forward" size={13} color={colors.primary} />
          </View>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
          {turf.sports.slice(0, 2).map((sport) => (
            <View
              key={sport}
              style={{
                backgroundColor: colors.surfaceContainerLow,
                borderRadius: radius.full,
                borderWidth: 1,
                borderColor: colors.outlineVariant,
                paddingHorizontal: 7,
                paddingVertical: 2,
              }}
            >
              <Text
                style={[typography.fine, { color: colors.onSurfaceVariant, fontSize: 10.5 }]}
                numberOfLines={1}
              >
                {sport}
              </Text>
            </View>
          ))}
        </View>
        <Text style={[typography.fine, { color: colors.onSurfaceMuted }]} numberOfLines={1}>
          Free · 6 fixed slots daily
        </Text>
      </View>
    </AnimatedPressable>
  );
}

/** Booking summary card shared by the home screen and My Bookings. */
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
  const card = usePressScale(0.99);

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.outlineVariant,
        padding: spacing.md,
        ...shadows.sm,
      }}
    >
      <AnimatedPressable
        onPress={onPress}
        onPressIn={card.onPressIn}
        onPressOut={card.onPressOut}
        accessibilityRole="button"
        accessibilityLabel={`${booking.turfName ?? "Turf"}, ${formatDateLong(booking.date)}, ${slotRange(
          booking.slotStart,
          booking.slotEnd
        )}`}
        style={{ flexDirection: "row", gap: spacing.md, transform: [{ scale: card.scale }] }}
      >
        <Image
          source={getTurfPhoto({ id: booking.turfId })}
          style={{ width: 68, height: 74, borderRadius: radius.md, backgroundColor: colors.surfaceContainer }}
          resizeMode="cover"
          accessible={false}
        />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
            <Text style={[typography.titleMd, { color: colors.onSurface, flex: 1 }]} numberOfLines={1}>
              {booking.turfName ?? "Campus Turf"}
            </Text>
            <StatusBadge status={booking.status} />
          </View>
          <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]} numberOfLines={1}>
            {booking.sport}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 }}>
            <Ionicons name="calendar-outline" size={13} color={colors.primaryAccent} />
            <Text style={[typography.labelMd, { color: colors.onSurface, fontSize: 12.5 }]}>
              {formatDateLong(booking.date)}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Ionicons name="time-outline" size={13} color={colors.primaryAccent} />
            <Text style={[typography.labelMd, { color: colors.onSurface, fontSize: 12.5 }]}>
              {slotRange(booking.slotStart, booking.slotEnd)}
            </Text>
          </View>
        </View>
      </AnimatedPressable>

      {showActions ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: spacing.sm,
            marginTop: spacing.md,
            paddingTop: spacing.sm,
            borderTopWidth: 1,
            borderTopColor: colors.outlineVariant,
          }}
        >
          <Text style={[typography.fine, { color: colors.onSurfaceMuted, flexShrink: 1 }]} numberOfLines={1}>
            {booking.id}
          </Text>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <Pressable
              onPress={onPress}
              accessibilityRole="button"
              accessibilityLabel="View booking details"
              style={({ pressed }) => ({
                paddingHorizontal: spacing.md,
                paddingVertical: 7,
                borderRadius: radius.full,
                borderWidth: 1,
                borderColor: colors.outlineVariant,
                backgroundColor: colors.surfaceContainerLow,
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Text style={[typography.labelSm, { color: colors.primary, letterSpacing: 0 }]}>
                View Details
              </Text>
            </Pressable>
            {onCancel ? (
              <Pressable
                onPress={onCancel}
                accessibilityRole="button"
                accessibilityLabel="Cancel booking"
                style={({ pressed }) => ({
                  paddingHorizontal: spacing.md,
                  paddingVertical: 7,
                  borderRadius: radius.full,
                  borderWidth: 1,
                  borderColor: colors.primaryDeep,
                  backgroundColor: colors.surface,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Text style={[typography.labelSm, { color: colors.primaryDeep, letterSpacing: 0 }]}>
                  Cancel
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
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
  const { scale, onPressIn, onPressOut } = usePressScale(0.985);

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
        borderWidth: 1,
        borderColor: colors.outlineVariant,
        padding: spacing.md,
        gap: 6,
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
          style={[typography.labelMd, { color: colors.onSurfaceVariant, fontSize: 12 }]}
          numberOfLines={1}
        >
          {formatDateLong(booking.date)} · {slotRange(booking.slotStart, booking.slotEnd)}
        </Text>
        <Text style={[typography.fine, { color: colors.onSurfaceDisabled }]} numberOfLines={1}>
          {booking.id}
        </Text>
      </View>
    </AnimatedPressable>
  );
}
