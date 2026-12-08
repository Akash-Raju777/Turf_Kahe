import { useCallback, useState } from "react";
import { Pressable, RefreshControl, Text, View } from "react-native";
import { Href, useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { ACTIVE_STATUSES, getTodayKolkata } from "@/src/rules";
import { DEFAULT_SLOTS } from "@/src/config";
import { Booking, Turf } from "@/src/types";
import { useSession } from "@/src/auth/session";
import { colors, radius, spacing, typography } from "@/src/theme";
import {
  AdminHeader,
  AdminNavBar,
  Card,
  ErrorState,
  FadeSlideIn,
  IconButton,
  Pill,
  ProgressBar,
  Screen,
  SectionHeader,
  SkeletonCard,
  StatTile,
  StatusBadge,
  formatDateLong,
  formatTime,
  greeting,
  type IoniconName,
} from "@/src/ui";

const QUICK_ACTIONS: { label: string; caption: string; icon: IoniconName; href: Href; editable?: boolean }[] = [
  { label: "View Bookings", caption: "Search & filter", icon: "calendar-outline", href: "/(admin)/bookings" },
  { label: "Manage Turfs", caption: "Open, edit, close", icon: "football-outline", href: "/(admin)/turfs", editable: true },
  { label: "Availability", caption: "Block or reopen", icon: "time-outline", href: "/(admin)/availability", editable: true },
];

export default function AdminDashboard() {
  const router = useRouter();
  const { state } = useSession();
  const [turfs, setTurfs] = useState<Turf[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      const [turfList, bookingList] = await Promise.all([getApi().getTurfs(), getApi().getAllBookings()]);
      setTurfs(turfList);
      setBookings(bookingList);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the dashboard.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const today = getTodayKolkata();
  const todays = bookings.filter((booking) => booking.date === today);
  const activeToday = todays.filter((booking) => ACTIVE_STATUSES.includes(booking.status));
  const cancelledToday = todays.filter(
    ({ status }) => status === "cancelled" || status === "cancelled_by_admin"
  ).length;
  const openTurfs = turfs.filter((turf) => turf.enabled).length;
  const adminName = state.status === "authenticated" ? state.session.user.name.split(" ")[0] : "Admin";

  const schedule = [...activeToday]
    .sort((a, b) => a.slotStart.localeCompare(b.slotStart))
    .slice(0, 5);

  const header = (
    <AdminHeader
      eyebrow="KAHE TURF ADMIN"
      title={`${greeting()}, ${adminName}`}
      subtitle={`${formatDateLong(today)} · ${
        activeToday.length > 0 ? `${activeToday.length} active bookings` : "No bookings scheduled"
      }`}
      right={
        <IconButton
          name="refresh"
          tone="dark"
          accessibilityLabel="Refresh dashboard"
          onPress={() => {
            setRefreshing(true);
            void load();
          }}
        />
      }
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.surfaceTint }}>
      <Screen
        header={header}
        padded={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <View style={{ paddingHorizontal: spacing.page, paddingTop: spacing.lg, gap: spacing.xxl }}>
          {loading ? (
            <>
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <SkeletonCard />
                </View>
                <View style={{ flex: 1 }}>
                  <SkeletonCard />
                </View>
                <View style={{ flex: 1 }}>
                  <SkeletonCard />
                </View>
              </View>
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : error && turfs.length === 0 ? (
            <ErrorState title="Dashboard unavailable" message={error} onRetry={() => void load()} />
          ) : (
            <>
              {/* Stats */}
              <FadeSlideIn offset={12}>
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <StatTile icon="calendar-outline" value={activeToday.length} label="Active Today" />
                  <StatTile icon="close-circle-outline" value={cancelledToday} label="Cancelled Today" />
                  <StatTile icon="football-outline" value={`${openTurfs}/${turfs.length}`} label="Active Turfs" />
                </View>
              </FadeSlideIn>

              {/* Quick actions */}
              <FadeSlideIn delay={70} offset={12}>
                <View>
                  <SectionHeader title="Quick Actions" caption="Day-to-day facility operations" />
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                    {QUICK_ACTIONS.map((action) => (
                      <Pressable
                        key={action.label}
                        onPress={() => router.push(action.href)}
                        accessibilityRole="button"
                        accessibilityLabel={`${action.label}. ${action.caption}`}
                        style={({ pressed }) => ({
                          flexBasis: "47%",
                          flexGrow: 1,
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.outlineVariant,
                          borderRadius: radius.lg,
                          padding: spacing.md,
                          gap: 3,
                          opacity: pressed ? 0.9 : 1,
                          transform: [{ scale: pressed ? 0.98 : 1 }],
                        })}
                      >
                        <View
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 10,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: action.editable ? colors.editableSoft : colors.surfaceContainer,
                            marginBottom: 3,
                          }}
                        >
                          <Ionicons name={action.icon} size={16} color={action.editable ? colors.editable : colors.primary} />
                        </View>
                        <Text style={[typography.labelLg, { color: action.editable ? colors.editable : colors.onSurface, fontSize: 14 }]}>
                          {action.label}
                        </Text>
                        <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>{action.caption}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </FadeSlideIn>

              {/* Today's schedule */}
              <FadeSlideIn delay={140} offset={12}>
                <View>
                <SectionHeader
                  title="Today's Schedule"
                  caption={`${schedule.length} of ${activeToday.length} active slots shown`}
                  actionLabel="See all"
                  onAction={() => router.push("/(admin)/bookings")}
                />
                <Card padded={false} flat style={{ overflow: "hidden" }}>
                  {schedule.length === 0 ? (
                    <View style={{ alignItems: "center", padding: spacing.xl, gap: spacing.xs }}>
                      <Ionicons name="calendar-clear-outline" size={24} color={colors.onSurfaceDisabled} />
                      <Text style={[typography.titleMd, { color: colors.onSurface }]}>No active bookings today</Text>
                      <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]}>
                        Student reservations will appear here.
                      </Text>
                    </View>
                  ) : (
                    schedule.map((booking, index) => (
                      <Pressable
                        key={booking.id}
                        onPress={() =>
                          router.push({ pathname: "/(admin)/admin-booking/[id]", params: { id: booking.id } })
                        }
                        accessibilityRole="button"
                        style={({ pressed }) => ({
                          flexDirection: "row",
                          alignItems: "center",
                          gap: spacing.md,
                          padding: spacing.md,
                          borderTopWidth: index === 0 ? 0 : 1,
                          borderTopColor: colors.outlineVariant,
                          opacity: pressed ? 0.9 : 1,
                        })}
                      >
                        <View style={{ width: 58 }}>
                          <Text style={[typography.labelMd, { color: colors.primary, fontVariant: ["tabular-nums"] }]}>
                            {formatTime(booking.slotStart)}
                          </Text>
                          <Text style={[typography.fine, { color: colors.onSurfaceMuted, fontVariant: ["tabular-nums"] }]}>
                            {formatTime(booking.slotEnd)}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[typography.titleMd, { color: colors.onSurface, fontSize: 14 }]} numberOfLines={1}>
                            {booking.studentName}
                          </Text>
                          <Text style={[typography.fine, { color: colors.onSurfaceMuted }]} numberOfLines={1}>
                            {booking.turfName} · {booking.sport}
                          </Text>
                        </View>
                        <StatusBadge status={booking.status} />
                      </Pressable>
                    ))
                  )}
                </Card>
              </View>
              </FadeSlideIn>

              {/* Turf overview */}
              <FadeSlideIn delay={210} offset={12}>
              <View>
                <SectionHeader
                  title="Turf Overview"
                  caption="Utilisation across today's fixed slots"
                  actionLabel="Manage"
                  actionTone="editable"
                  onAction={() => router.push("/(admin)/turfs")}
                />
                <View style={{ gap: spacing.sm }}>
                  {turfs.map((turf) => {
                    const booked = activeToday.filter((booking) => booking.turfId === turf.id).length;
                    const total = DEFAULT_SLOTS.length;
                    const percent = total > 0 ? (booked / total) * 100 : 0;
                    return (
                      <Card key={turf.id} flat style={{ padding: spacing.md }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                          <Text style={[typography.titleMd, { color: colors.onSurface, flex: 1 }]} numberOfLines={1}>
                            {turf.name}
                          </Text>
                          <Pill label={turf.enabled ? "Open" : "Closed"} tone={turf.enabled ? "success" : "danger"} />
                        </View>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.sm }}>
                          <View style={{ flex: 1 }}>
                            <ProgressBar value={percent} />
                          </View>
                          <Text style={[typography.fine, { color: colors.onSurfaceMuted, fontVariant: ["tabular-nums"] }]}>
                            {booked}/{total} slots
                          </Text>
                        </View>
                        <Text style={[typography.fine, { color: colors.onSurfaceMuted, marginTop: 6 }]}>
                          {turf.sports.join(" · ")}
                        </Text>
                      </Card>
                    );
                  })}
                </View>
              </View>
              </FadeSlideIn>

              {error ? <Text style={[typography.fine, { color: colors.error }]}>{error}</Text> : null}
            </>
          )}
        </View>
      </Screen>
      <AdminNavBar active="dashboard" />
    </View>
  );
}
