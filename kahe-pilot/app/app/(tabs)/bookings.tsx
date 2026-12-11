import { useCallback, useState } from "react";
import { Animated, FlatList, Pressable, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import Reanimated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { getApi } from "@/src/services/api";
import { canCancel } from "@/src/rules";
import { useSession } from "@/src/auth/session";
import { kolkataDateTime } from "@/src/utils/date";
import { Booking } from "@/src/types";
import { colors, layout, motion, radius, shadows, spacing, typography } from "@/src/theme";
import {
  AppBar,
  Banner,
  BookingCard,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FadeSlideIn,
  IconButton,
  PressableScale,
  Screen,
  SkeletonCard,
  formatDateLong,
  slotRange,
  staggerDelay,
  useContentFade,
  usePullToRefresh,
} from "@/src/ui";

type TabKey = "upcoming" | "past" | "cancelled";

const TABS: { key: TabKey; label: string }[] = [
  { key: "upcoming", label: "Upcoming" },
  { key: "past", label: "Past" },
  { key: "cancelled", label: "Cancelled" },
];

const EMPTY: Record<TabKey, { icon: "calendar-outline" | "time-outline" | "close-circle-outline"; title: string; body: string; action?: string }> = {
  upcoming: {
    icon: "calendar-outline",
    title: "No upcoming bookings",
    body: "Your next turf slot will appear here. Booking takes less than a minute.",
    action: "Book a turf",
  },
  past: {
    icon: "time-outline",
    title: "No past bookings yet",
    body: "Completed and past slots will be listed here for your records.",
  },
  cancelled: {
    icon: "close-circle-outline",
    title: "No cancelled bookings",
    body: "Any booking you cancel will be shown here.",
  },
};

export default function MyBookings() {
  const router = useRouter();
  const { state } = useSession();
  // Bookings are sign-in data: guests browse read-only screens without pull.
  const isGuest = state.status === "guest";
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingTime, setBookingTime] = useState(Date.now);
  const [tab, setTab] = useState<TabKey>("upcoming");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingCancel, setPendingCancel] = useState<Booking | null>(null);
  const [working, setWorking] = useState(false);
  const tabFade = useContentFade(tab);

  const load = useCallback(async () => {
    try {
      const result = await getApi().getMyBookings();
      setBookings(result);
      setBookingTime(Date.now());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your bookings.");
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

  const isPast = (booking: Booking) =>
    kolkataDateTime(booking.date, booking.slotEnd).getTime() < bookingTime;
  const isActive = (booking: Booking) => booking.status === "confirmed";

  const groups: Record<TabKey, Booking[]> = {
    upcoming: bookings
      .filter((booking) => isActive(booking) && !isPast(booking))
      .sort((a, b) => `${a.date}${a.slotStart}`.localeCompare(`${b.date}${b.slotStart}`)),
    past: bookings
      .filter(
        (booking) => booking.status === "completed" || (isActive(booking) && isPast(booking))
      )
      .sort((a, b) => `${b.date}${b.slotStart}`.localeCompare(`${a.date}${a.slotStart}`)),
    cancelled: bookings
      .filter(
        (booking) => booking.status === "cancelled" || booking.status === "cancelled_by_admin"
      )
      .sort((a, b) => `${b.date}${b.slotStart}`.localeCompare(`${a.date}${a.slotStart}`)),
  };

  const filtered = groups[tab];
  const activeCount = groups.upcoming.length;

  const handleCancel = async () => {
    if (!pendingCancel) return;
    setWorking(true);
    try {
      await getApi().cancelBooking(pendingCancel.id);
      setPendingCancel(null);
      setNotice("Booking cancelled. Your slot is free again.");
      await load();
    } catch (e) {
      setPendingCancel(null);
      setError(e instanceof Error ? e.message : "Cancellation failed.");
    } finally {
      setWorking(false);
    }
  };

  const header = (
    <AppBar
      title="My Bookings"
      subtitle={
        loading
          ? "Loading your slots…"
          : activeCount > 0
            ? `${activeCount} active · ${bookings.length} total`
            : `${bookings.length} booking${bookings.length === 1 ? "" : "s"} so far`
      }
      right={
        <IconButton
          name="refresh"
          accessibilityLabel="Refresh bookings"
          onPress={() => void refresh()}
        />
      }
    />
  );

  return (
    <Screen scroll={false} padded={false} header={header}>
      <View style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: spacing.page, paddingTop: spacing.md }}>
          {/* Segmented control — white thumb on a warm well, 48 px tall. */}
          <View
            style={{
              flexDirection: "row",
              backgroundColor: colors.surfaceContainer,
              borderRadius: radius.md,
              padding: 4,
              gap: 4,
              minHeight: layout.touchTarget,
            }}
          >
            {TABS.map((item) => {
              const selected = tab === item.key;
              const count = groups[item.key].length;
              return (
                <PressableScale
                  key={item.key}
                  onPress={() => {
                    setTab(item.key);
                    setNotice("");
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${item.label}, ${count} booking${count === 1 ? "" : "s"}`}
                  scaleTo={0.97}
                  style={{
                    flex: 1,
                    minHeight: 40,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    borderRadius: radius.sm,
                    backgroundColor: selected ? colors.surface : "transparent",
                    ...(selected ? shadows.sm : null),
                  }}
                >
                  <Text
                    style={[
                      typography.labelMd,
                      {
                        color: selected ? colors.onSurface : colors.onSurfaceMuted,
                        fontWeight: selected ? "600" : "400",
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                  {count > 0 ? (
                    <Reanimated.Text
                      entering={FadeIn.duration(200)}
                      exiting={FadeOut.duration(150)}
                      style={[
                        typography.fine,
                        {
                          color: selected ? colors.primary : colors.onSurfaceDisabled,
                          fontVariant: ["tabular-nums"],
                        },
                      ]}
                    >
                      {count}
                    </Reanimated.Text>
                  ) : null}
                </PressableScale>
              );
            })}
          </View>

          {notice ? (
            <Banner tone="success" message={notice} style={{ marginTop: spacing.md }} />
          ) : null}
          {error && bookings.length > 0 ? (
            <Banner tone="error" message={error} style={{ marginTop: spacing.md }} />
          ) : null}
        </View>

        {loading ? (
          <View style={{ padding: spacing.page, gap: spacing.md }}>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : (
          <Animated.View style={{ flex: 1, opacity: tabFade }}>
            <FlatList
              data={filtered}
              refreshControl={isGuest ? undefined : refreshControl}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{
                paddingHorizontal: spacing.page,
                paddingTop: spacing.md,
                paddingBottom: spacing.huge,
                gap: spacing.md,
                flexGrow: 1,
              }}
              showsVerticalScrollIndicator={false}
              renderItem={({ item, index }) => {
                const cancelAllowed = canCancel(item).allowed;
                return (
                  <FadeSlideIn delay={staggerDelay(index, 55)} offset={12}>
                    <BookingCard
                      booking={item}
                      onPress={() =>
                        router.push({ pathname: "/booking/[id]", params: { id: item.id } })
                      }
                      onCancel={cancelAllowed ? () => setPendingCancel(item) : undefined}
                    />
                  </FadeSlideIn>
                );
              }}
              ListEmptyComponent={
                error && bookings.length === 0 ? (
                  <ErrorState
                    title="Bookings unavailable"
                    message={error}
                    onRetry={() => void refresh()}
                  />
                ) : (
                  <EmptyState
                    icon={EMPTY[tab].icon}
                    title={EMPTY[tab].title}
                    body={EMPTY[tab].body}
                    actionLabel={EMPTY[tab].action}
                    onAction={tab === "upcoming" ? () => router.push("/(tabs)") : undefined}
                  />
                )
              }
            />
          </Animated.View>
        )}
      </View>

      <ConfirmDialog
        visible={!!pendingCancel}
        title="Cancel this booking?"
        body={
          pendingCancel
            ? `${pendingCancel.turfName} · ${formatDateLong(pendingCancel.date)} · ${slotRange(
                pendingCancel.slotStart,
                pendingCancel.slotEnd
              )}. The slot is released immediately.`
            : undefined
        }
        confirmLabel="Cancel Booking"
        cancelLabel="Keep Booking"
        destructive
        loading={working}
        onCancel={() => setPendingCancel(null)}
        onConfirm={() => void handleCancel()}
      />
    </Screen>
  );
}
