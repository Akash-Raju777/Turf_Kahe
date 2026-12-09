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

const QUICK_INFO = [
  { icon: "football-outline" as const, label: "3 Campus Turfs", value: "Football · Cricket" },
  { icon: "pricetag-outline" as const, label: "Free Booking", value: "No payment needed" },
  { icon: "time-outline" as const, label: "6 Daily Slots", value: "Fixed hourly slots" },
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
      title={`Hello, ${firstName}`}
      subtitle="Book your turf and play."
      right={
        <>
          <IconButton
            name="notifications-outline"
            accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
            badge={unread > 0}
            onPress={() => router.push("/(tabs)/notifications")}
          />
          <Pressable
            onPress={() => router.push("/(tabs)/profile")}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
          >
            <Avatar name={user?.name} size={42} />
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
        {/* Hero */}
        <View
          style={{
            borderRadius: radius.xxl,
            overflow: "hidden",
            backgroundColor: colors.primary,
            minHeight: 196,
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
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.overlay }}
          />
          {/* One gleam crosses the hero once so the card feels lit, not flat. */}
          <LightSweep delay={950} duration={1400} strength={0.22} />
          <FadeSlideIn delay={60} offset={14} style={{ padding: spacing.xl }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: spacing.sm }}>
              <PulseDot size={5} />
              <Text style={[typography.labelSm, { color: "rgba(255,255,255,0.85)", letterSpacing: 1 }]}>
                KAHE CAMPUS SPORTS
              </Text>
            </View>
            <Text style={[typography.display, { color: colors.onPrimary, fontSize: 27 }]}>Book Your Turf</Text>
            <Text style={[typography.bodyMd, { color: "rgba(255,255,255,0.85)", marginTop: 2 }]}>
              Play · Compete · Enjoy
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
                gap: 6,
                backgroundColor: colors.surface,
                borderRadius: radius.full,
                paddingHorizontal: spacing.lg,
                paddingVertical: 9,
                marginTop: spacing.md,
                opacity: !firstOpenTurf ? 0.6 : pressed ? 0.9 : 1,
              })}
            >
              <Text style={[typography.labelMd, { color: colors.primary }]}>{firstOpenTurf ? "Find a slot" : "No open turfs"}</Text>
              <Ionicons name="arrow-forward" size={14} color={colors.primary} />
            </Pressable>
          </FadeSlideIn>
        </View>

        {error ? (
          <Pressable onPress={() => void refresh()} style={{ marginTop: spacing.md }}>
            <Text style={[typography.fine, { color: colors.error }]}>{error} Tap to retry.</Text>
          </Pressable>
        ) : null}

        {/* Our turfs rail */}
        <View style={{ marginTop: spacing.xxl }}>
          <SectionHeader title="Our Turfs" caption="3 floodlit arenas on campus" />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.page, gap: spacing.md, paddingBottom: spacing.xs }}
      >
        {turfs.map((turf, index) => (
          <FadeSlideIn key={turf.id} delay={100 + index * 90} offset={16}>
            <TurfCard turf={turf} onPress={() => openTurf(turf.id)} />
          </FadeSlideIn>
        ))}
      </ScrollView>

      <FadeSlideIn
        delay={220}
        offset={12}
        style={{ paddingHorizontal: spacing.page, paddingTop: spacing.xxl }}
      >
        <SectionHeader
          title="Upcoming Booking"
          actionLabel={bookings.length > 0 ? "View all" : undefined}
          onAction={() => router.push("/(tabs)/bookings")}
        />
        {upcoming ? (
          <BookingCard
            booking={upcoming}
            showActions={false}
            onPress={() => router.push({ pathname: "/booking/[id]", params: { id: upcoming.id } })}
          />
        ) : (
          <Card tone="muted" flat>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: colors.surfaceContainer,
                }}
              >
                <Ionicons name="calendar-outline" size={21} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[typography.titleMd, { color: colors.onSurface }]}>No upcoming booking</Text>
                <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
                  Pick a turf and grab a slot — it is free for students.
                </Text>
              </View>
            </View>
            <AppButton
              label={firstOpenTurf ? "Find a turf" : "No open turfs"}
              disabled={!firstOpenTurf}
              onPress={() => openTurf()}
              variant="secondary"
              size="sm"
              iconRight="arrow-forward"
              style={{ marginTop: spacing.md }}
            />
          </Card>
        )}

        <View style={{ marginTop: spacing.xxl }}>
          <SectionHeader title="Quick Information" />
          <Card flat style={{ paddingVertical: spacing.lg }}>
            {QUICK_INFO.map((item, index) => (
              <View
                key={item.label}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.md,
                  paddingVertical: spacing.sm,
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: colors.outlineVariant,
                }}
              >
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 11,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: colors.surfaceTint,
                  }}
                >
                  <Ionicons name={item.icon} size={17} color={colors.primary} />
                </View>
                <Text style={[typography.bodyMd, { color: colors.onSurface, flex: 1, fontWeight: "500" }]}>
                  {item.label}
                </Text>
                <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>{item.value}</Text>
              </View>
            ))}
          </Card>
        </View>

        <Text
          style={[
            typography.fine,
            { color: colors.onSurfaceDisabled, textAlign: "center", marginTop: spacing.xxl, lineHeight: 16 },
          ]}
        >
          Karpagam Academy of Higher Education · Sports Office
        </Text>
      </FadeSlideIn>
    </Screen>
  );
}
