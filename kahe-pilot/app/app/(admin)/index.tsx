import { useCallback, useState } from "react";
import { Pressable, RefreshControl, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { useSession } from "@/src/auth/session";
import { ACTIVE_STATUSES, getTodayKolkata } from "@/src/rules";
import { Booking, Turf } from "@/src/types";
import { colors, radius, shadows, spacing, tints, typography } from "@/src/theme";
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
  SkeletonCard,
  formatDateLong,
} from "@/src/ui";

const DEFAULT_SLOTS = 6; // Hardcoded for overview display only

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

type QuickAction = {
  label: string;
  caption: string;
  icon: "add-circle" | "settings" | "football" | "people";
  href: string;
  tone: "primary" | "editable";
};

const QUICK_ACTIONS: QuickAction[] = [
  {
    label: "View Bookings",
    caption: "All student reservations",
    icon: "football",
    href: "/(admin)/bookings",
    tone: "primary",
  },
  {
    label: "Manage Turfs",
    caption: "Enable or disable turfs",
    icon: "settings",
    href: "/(admin)/turfs",
    tone: "editable",
  },
  {
    label: "Students",
    caption: "View student directory",
    icon: "people",
    href: "/(admin)/students",
    tone: "primary",
  },
  {
    label: "Block Slots",
    caption: "Maintenance or events",
    icon: "add-circle",
    href: "/(admin)/availability",
    tone: "editable",
  },
];

/**
 * Hero metric tile with large number and icon - clearly non-interactive
 */
function HeroMetric({
  icon,
  value,
  label,
  delay,
}: {
  icon: string;
  value: number | string;
  label: string;
  delay: number;
}) {
  return (
    <FadeSlideIn delay={delay} offset={12}>
      <View
        style={{
          flex: 1,
          backgroundColor: colors.surface,
          borderRadius: radius.xl,
          padding: spacing.lg,
          borderWidth: 1,
          borderColor: colors.outlineVariant,
          ...shadows.sm,
          alignItems: "center",
          gap: spacing.sm,
          minHeight: 120,
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: tints.step12,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={icon as any} size={24} color={colors.primary} />
        </View>
        <Text
          style={[
            typography.display,
            {
              color: colors.onSurface,
              fontSize: 40,
              lineHeight: 46,
              fontVariant: ["tabular-nums"],
            },
          ]}
        >
          {value}
        </Text>
        <Text
          style={[
            typography.labelMd,
            {
              color: colors.onSurfaceMuted,
              textAlign: "center",
            },
          ]}
        >
          {label}
        </Text>
      </View>
    </FadeSlideIn>
  );
}

/**
 * Interactive action card with clear pressed state and shadow
 */
function ActionCard({ action, index }: { action: QuickAction; index: number }) {
  const router = useRouter();
  const [pressed, setPressed] = useState(false);

  return (
    <FadeSlideIn delay={70 + index * 50} offset={12}>
      <Pressable
        onPress={() => router.push(action.href as any)}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityRole="button"
        accessibilityLabel={`${action.label}. ${action.caption}`}
        style={{
          flex: 1,
          minWidth: "47%",
          backgroundColor: pressed ? colors.surfaceContainerLow : colors.surface,
          borderWidth: 2,
          borderColor: action.tone === "editable" ? colors.editable : colors.primary,
          borderRadius: radius.lg,
          padding: spacing.md,
          gap: spacing.xs,
          ...shadows.md,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        }}
      >
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: action.tone === "editable" ? colors.editableSoft : tints.step12,
            marginBottom: 4,
          }}
        >
          <Ionicons
            name={action.icon}
            size={20}
            color={action.tone === "editable" ? colors.editable : colors.primary}
          />
        </View>
        <Text
          style={[
            typography.titleMd,
            {
              color: action.tone === "editable" ? colors.editable : colors.primary,
              fontSize: 15,
            },
          ]}
        >
          {action.label}
        </Text>
        <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>{action.caption}</Text>
        <View style={{ position: "absolute", top: 12, right: 12 }}>
          <Ionicons name="arrow-forward" size={16} color={colors.onSurfaceDisabled} />
        </View>
      </Pressable>
    </FadeSlideIn>
  );
}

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
      setError(e instanceof Error ? e.message : "Could not load dashboard data.");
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
    <View style={{ flex: 1, backgroundColor: colors.background }}>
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
              {/* Hero Stats - Large, Bold, Non-Interactive */}
              <View style={{ gap: spacing.md }}>
                <Text
                  style={[
                    typography.labelSm,
                    {
                      color: colors.onSurfaceMuted,
                      textTransform: "uppercase",
                      letterSpacing: 0.8,
                    },
                  ]}
                >
                  TODAY&apos;S OVERVIEW
                </Text>
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <HeroMetric icon="calendar-outline" value={activeToday.length} label="Active" delay={0} />
                  <HeroMetric icon="close-circle-outline" value={cancelledToday} label="Cancelled" delay={40} />
                  <HeroMetric
                    icon="football-outline"
                    value={`${openTurfs}/${turfs.length}`}
                    label="Turfs Open"
                    delay={80}
                  />
                </View>
              </View>

              {/* Quick Actions - Clearly Interactive with Borders and Shadows */}
              <View style={{ gap: spacing.md }}>
                <Text
                  style={[
                    typography.labelSm,
                    {
                      color: colors.onSurfaceMuted,
                      textTransform: "uppercase",
                      letterSpacing: 0.8,
                    },
                  ]}
                >
                  QUICK ACTIONS
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                  {QUICK_ACTIONS.map((action, index) => (
                    <ActionCard key={action.label} action={action} index={index} />
                  ))}
                </View>
              </View>

              {/* Turf Overview - Compact, Information Display */}
              <FadeSlideIn delay={280} offset={12}>
                <View style={{ gap: spacing.md }}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <Text
                      style={[
                        typography.labelSm,
                        {
                          color: colors.onSurfaceMuted,
                          textTransform: "uppercase",
                          letterSpacing: 0.8,
                        },
                      ]}
                    >
                      TURF STATUS
                    </Text>
                    <Pressable
                      onPress={() => router.push("/(admin)/turfs")}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      style={({ pressed }) => ({
                        opacity: pressed ? 0.6 : 1,
                      })}
                    >
                      <Text
                        style={[
                          typography.labelMd,
                          {
                            color: colors.editable,
                          },
                        ]}
                      >
                        Manage →
                      </Text>
                    </Pressable>
                  </View>
                  <Card flat style={{ padding: spacing.md, gap: spacing.md }}>
                    {turfs.map((turf) => {
                      const booked = activeToday.filter((booking) => booking.turfId === turf.id).length;
                      const total = DEFAULT_SLOTS;
                      const percent = total > 0 ? (booked / total) * 100 : 0;
                      return (
                        <View key={turf.id} style={{ gap: spacing.xs }}>
                          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                            <Text style={[typography.titleMd, { color: colors.onSurface, flex: 1 }]} numberOfLines={1}>
                              {turf.name}
                            </Text>
                            <Pill label={turf.enabled ? "Open" : "Closed"} tone={turf.enabled ? "success" : "danger"} />
                          </View>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
                            <View style={{ flex: 1 }}>
                              <ProgressBar value={percent} />
                            </View>
                            <Text
                              style={[
                                typography.labelMd,
                                { color: colors.onSurfaceMuted, fontVariant: ["tabular-nums"], width: 60, textAlign: "right" },
                              ]}
                            >
                              {booked}/{total}
                            </Text>
                          </View>
                          <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>
                            {turf.sports.join(" · ")}
                          </Text>
                        </View>
                      );
                    })}
                  </Card>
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
