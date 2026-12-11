import { useCallback, useState } from "react";
import { Animated as RNAnimated, Pressable, ScrollView, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { Booking, Turf } from "@/src/types";
import { useSession } from "@/src/auth/session";
import { colors, radius, shadows, spacing, typography } from "@/src/theme";
import {
  ASSET_PHOTOS,
  AppBar,
  AppButton,
  Avatar,
  BookingCard,
  Card,
  ErrorState,
  FadeSlideIn,
  IconButton,
  LightSweep,
  PulseDot,
  Screen,
  SectionHeader,
  Skeleton,
  SkeletonCard,
  TurfCard,
  useHeroDrift,
  usePullToRefresh,
} from "@/src/ui";
import { kolkataDateTime } from "@/src/utils/date";
import { getTodayKolkata } from "@/src/rules";

const QUICK_INFO = [
  { icon: "football-outline" as const, label: "Campus turfs", value: "Football · Cricket" },
  { icon: "pricetag-outline" as const, label: "Free booking", value: "No payment needed" },
  { icon: "time-outline" as const, label: "Fixed hourly slots", value: "Book any open day" },
];

export default function Home() {
  const router = useRouter();
  const { state } = useSession();
  const user = state.status === "authenticated" ? state.session.user : null;
  const [turfs, setTurfs] = useState<Turf[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingTime, setBookingTime] = useState(Date.now);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const heroScale = useHeroDrift();

  const load = useCallback(async () => {
    try {
      const [turfList, bookingList, notifications] = await Promise.all([
        getApi().getTurfs(),
        getApi().getMyBookings(),
        getApi().getNotifications(),
      ]);
      setTurfs(turfList);
      setBookings(bookingList);
      setBookingTime(Date.now());
      setUnread(notifications.filter((item) => !item.read).length);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your home screen.");
    } finally {
      setLoading(false);
    }
  }, []);

  const { refresh, refreshControl } = usePullToRefresh(load);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const upcoming = bookings
    .filter(
      (booking) =>
        (booking.status === "confirmed") &&
        kolkataDateTime(booking.date, booking.slotEnd).getTime() > bookingTime
    )
    .sort((a, b) => `${a.date}${a.slotStart}`.localeCompare(`${b.date}${b.slotStart}`))[0];

  const firstName = user?.name?.split(" ")[0] ?? (state.status === "guest" ? "Guest" : "Student");
  const firstOpenTurf = turfs.find((turf) => turf.enabled);
  const openTurf = (turfId?: string) => {
    const target = turfId ?? firstOpenTurf?.id;
    if (target) router.push({ pathname: "/turf/[id]", params: { id: target } });
  };

  const header = (
    <AppBar
      wash
      eyebrow="KAHE CAMPUS"
      title="Hello, "
      accent={firstName}
      subtitle="Book your turf and play."
      right={
        <>
          {state.status === "authenticated" && state.session.user.role !== "admin" ? (
            <IconButton
              name="notifications-outline"
              accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
              badge={unread > 0}
              onPress={() => router.push("/(tabs)/notifications")}
            />
          ) : null}
          <Pressable
            onPress={() => router.push("/(tabs)/profile")}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            style={({ pressed }) => ({
              borderRadius: radius.full,
              borderWidth: 2,
              borderColor: colors.primary,
              padding: 2,
              backgroundColor: colors.surface,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Avatar name={user?.name} size={36} />
          </Pressable>
        </>
      }
    />
  );

  if (loading) {
    return (
      <Screen header={header} padded>
        <View style={{ gap: spacing.lg, paddingTop: spacing.lg }}>
          <Skeleton height={190} style={{ borderRadius: radius.xxl }} />
          <Skeleton height={18} width="40%" />
          <View style={{ flexDirection: "row", gap: spacing.md }}>
            <Skeleton height={230} width={196} style={{ borderRadius: radius.xl }} />
            <Skeleton height={230} width={196} style={{ borderRadius: radius.xl }} />
          </View>
          <SkeletonCard />
        </View>
      </Screen>
    );
  }

  if (error && turfs.length === 0) {
    return (
      <Screen header={header} refreshControl={refreshControl}>
        <ErrorState title="Home unavailable" message={error} onRetry={() => void refresh()} />
      </Screen>
    );
  }

  return (
    <Screen header={header} padded={false} refreshControl={refreshControl}>
      <View style={{ paddingHorizontal: spacing.page, paddingTop: spacing.lg }}>
        {/* Hero — refined elevation, cleaner type */}
        <View
          style={{
            borderRadius: radius.xxl,
            overflow: "hidden",
            backgroundColor: colors.primary,
            minHeight: 220,
            justifyContent: "flex-end",
            ...shadows.md,
          }}
        >
          <RNAnimated.Image
            source={ASSET_PHOTOS["turf1-01"]}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              width: "100%",
              height: "100%",
              transform: [{ scale: heroScale }],
            }}
            resizeMode="cover"
            accessible={false}
          />
          <View
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.heroScrim }}
          />
          <LightSweep delay={950} duration={1400} strength={0.22} />
          <FadeSlideIn delay={60} offset={14} style={{ padding: spacing.xl }}>
            <Text style={[typography.headlineLg, { color: colors.onPrimary }]}>Book Your Turf</Text>
            <Text style={[typography.bodyMd, { color: colors.veil, marginTop: spacing.xs }]}>
              Reserve your pitch in seconds
            </Text>
            <Pressable
              onPress={() => openTurf()}
              disabled={!firstOpenTurf}
              accessibilityRole="button"
              accessibilityState={{ disabled: !firstOpenTurf }}
              accessibilityLabel="Find a turf slot"
              style={({ pressed }) => ({
                alignSelf: "flex-start",
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
                backgroundColor: colors.onPrimarySheet,
                borderRadius: radius.full,
                paddingHorizontal: spacing.lg,
                paddingVertical: 10,
                marginTop: spacing.md,
                opacity: pressed ? 0.9 : 1,
              })}
            >
              <Text style={[typography.labelMd, { color: colors.primary }]}>{firstOpenTurf ? "Find a slot" : "No open turfs"}</Text>
              <Ionicons name="arrow-forward" size={15} color={colors.primary} />
            </Pressable>
          </FadeSlideIn>
        </View>

        {error ? (
          <Pressable onPress={() => void refresh()} style={{ marginTop: spacing.md }}>
            <Text style={[typography.fine, { color: colors.error }]}>{error} Tap to retry.</Text>
          </Pressable>
        ) : null}

        {/* Campus turfs */}
        <View style={{ marginTop: spacing.xxxl }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
            <Text style={[typography.headlineMd, { color: colors.onSurface }]}>Campus Turfs</Text>
            {turfs.length > 0 ? (
              <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>
                {turfs.length} arena{turfs.length === 1 ? "" : "s"}
              </Text>
            ) : null}
          </View>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.page, gap: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.xs }}
      >
        {turfs.map((turf, index) => {
          // Calculate available slots for today based on bookings
          // Assumes 6 slots per day (typical PM slots as per spec)
          const today = getTodayKolkata();
          const todayBookingsForTurf = bookings.filter(
            (b) => b.turfId === turf.id && b.date === today && b.status === "confirmed"
          ).length;
          const totalSlots = 6; // Default slot count
          const availableSlots = turf.enabled ? Math.max(0, totalSlots - todayBookingsForTurf) : 0;

          return (
            <FadeSlideIn key={turf.id} delay={100 + index * 70} offset={16}>
              <TurfCard turf={turf} onPress={() => openTurf(turf.id)} availableSlots={availableSlots} />
            </FadeSlideIn>
          );
        })}
      </ScrollView>

      <FadeSlideIn
        delay={220}
        offset={12}
        style={{ paddingHorizontal: spacing.page, paddingTop: spacing.xxxl }}
      >
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: spacing.lg }}>
          <Text style={[typography.headlineMd, { color: colors.onSurface }]}>Next Booking</Text>
          {bookings.length > 0 ? (
            <Pressable onPress={() => router.push("/(tabs)/bookings")} hitSlop={8}>
              <Text style={[typography.labelMd, { color: colors.primary }]}>View all</Text>
            </Pressable>
          ) : null}
        </View>
        {upcoming ? (
          <BookingCard
            booking={upcoming}
            showActions={false}
            onPress={() => router.push({ pathname: "/booking/[id]", params: { id: upcoming.id } })}
          />
        ) : (
          <Card tone="muted" style={{ alignItems: "center", paddingVertical: spacing.lg }}>
            <Text style={[typography.titleMd, { color: colors.onSurface, marginBottom: spacing.xs }]}>
              No upcoming booking
            </Text>
            <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted, textAlign: "center", marginBottom: spacing.lg }]}>
              Pick a turf and grab a slot — it is free for students
            </Text>
            <AppButton
              label={firstOpenTurf ? "Find a turf" : "No open turfs"}
              disabled={!firstOpenTurf}
              onPress={() => openTurf()}
              variant="secondary"
              size="sm"
              iconRight="arrow-forward"
            />
          </Card>
        )}

        <Text
          style={[
            typography.fine,
            { color: colors.onSurfaceDisabled, textAlign: "center", marginTop: spacing.xxxl, paddingBottom: spacing.xl },
          ]}
        >
          KAHE · v1.3
        </Text>
      </FadeSlideIn>
    </Screen>
  );
}
