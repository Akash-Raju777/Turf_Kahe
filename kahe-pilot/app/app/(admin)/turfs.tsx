import { useCallback, useState } from "react";
import { Image, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { getTodayKolkata } from "@/src/rules";
import { DEFAULT_SLOTS } from "@/src/config";
import { Booking, SlotTemplate, Turf } from "@/src/types";
import { colors, spacing, typography } from "@/src/theme";
import {
  AdminHeader,
  AdminNavBar,
  AppButton,
  Banner,
  Card,
  Chip,
  ConfirmDialog,
  ErrorState,
  FadeSlideIn,
  Pill,
  Screen,
  SectionHeader,
  SkeletonCard,
  formatTime,
  getTurfPhoto,
} from "@/src/ui";

export default function ManageTurfs() {
  const router = useRouter();
  const [turfs, setTurfs] = useState<Turf[]>([]);
  const [slotsByTurf, setSlotsByTurf] = useState<Record<string, SlotTemplate[]>>({});
  const [todays, setTodays] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingToggle, setPendingToggle] = useState<Turf | null>(null);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      const [turfList, bookings] = await Promise.all([
        getApi().getTurfs(),
        getApi().getAllBookings({ date: getTodayKolkata() }),
      ]);
      const slotLists = await Promise.all(turfList.map((turf) => getApi().getSlotsForTurf(turf.id)));
      const map: Record<string, SlotTemplate[]> = {};
      turfList.forEach((turf, index) => {
        map[turf.id] = slotLists[index] ?? [];
      });
      setTurfs(turfList);
      setSlotsByTurf(map);
      setTodays(bookings);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load turfs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const toggleTurf = async () => {
    if (!pendingToggle) return;
    setWorking(true);
    try {
      const next = !pendingToggle.enabled;
      await getApi().setTurfEnabled(pendingToggle.id, next);
      setNotice(`${pendingToggle.name} is now ${next ? "open for bookings" : "closed"}.`);
      setPendingToggle(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update turf.");
      setPendingToggle(null);
    } finally {
      setWorking(false);
    }
  };

  const hoursFor = (turfId: string) => {
    const enabled = (slotsByTurf[turfId] ?? []).filter((slot) => slot.enabled);
    if (enabled.length === 0) return "No open slots";
    const starts = enabled.map((slot) => slot.startTime).sort();
    const ends = enabled.map((slot) => slot.endTime).sort();
    return `${formatTime(starts[0])} – ${formatTime(ends[ends.length - 1])}`;
  };

  const openCount = turfs.filter((turf) => turf.enabled).length;
  const totalSlots = DEFAULT_SLOTS.length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Screen
        header={
          <AdminHeader
            title="Manage Turfs"
            subtitle={`${turfs.length} campus facilities · ${openCount} open for booking`}
          />
        }
        padded
      >
        <View style={{ paddingTop: spacing.lg, gap: spacing.md }}>
          {notice ? <Banner tone="success" message={notice} /> : null}
          {error ? <Banner tone="error" message={error} /> : null}
          <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]}>
            Every turf is free for verified students. Opening or closing a turf applies immediately to new
            bookings.
          </Text>

          {loading ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : error && turfs.length === 0 ? (
            <ErrorState title="Turfs unavailable" message={error} onRetry={() => void load()} />
          ) : (
            turfs.map((turf, index) => {
              const booked = todays.filter(
                (booking) =>
                  booking.turfId === turf.id &&
                  (booking.status === "confirmed")
              ).length;
              const available = Math.max(0, totalSlots - booked);
              const slotCount = (slotsByTurf[turf.id] ?? []).filter((slot) => slot.enabled).length;

              return (
                <FadeSlideIn key={turf.id} delay={index * 80} offset={14}>
                <Card padded={false} flat style={{ overflow: "hidden" }}>
                  <View style={{ height: 118, backgroundColor: colors.surfaceContainer }}>
                    <Image
                      source={getTurfPhoto(turf)}
                      style={{ width: "100%", height: "100%" }}
                      resizeMode="cover"
                      accessible={false}
                    />
                    <View style={{ position: "absolute", top: spacing.sm, left: spacing.sm }}>
                      <Pill label={turf.enabled ? "Open" : "Closed"} tone={turf.enabled ? "success" : "danger"} />
                    </View>
                  </View>
                  <View style={{ padding: spacing.lg, gap: spacing.sm }}>
                    <Text style={[typography.titleLg, { color: colors.onSurface }]}>{turf.name}</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
                      {turf.sports.map((sport) => (
                        <Chip key={sport} label={sport} />
                      ))}
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 }}>
                      <Ionicons name="time-outline" size={14} color={colors.onSurfaceMuted} />
                      <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]}>
                        {hoursFor(turf.id)} · {slotCount} fixed slot{slotCount === 1 ? "" : "s"}
                      </Text>
                    </View>

                    <View
                      style={{
                        flexDirection: "row",
                        gap: spacing.sm,
                        marginTop: spacing.xs,
                        paddingTop: spacing.sm,
                        borderTopWidth: 1,
                        borderTopColor: colors.outlineVariant,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[typography.headlineMd, { color: colors.primary, fontVariant: ["tabular-nums"] }]}>
                          {booked}
                        </Text>
                        <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>Booked today</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[typography.headlineMd, { color: colors.onSurface, fontVariant: ["tabular-nums"] }]}>
                          {available}
                        </Text>
                        <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>Slots available</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[typography.headlineMd, { color: colors.onSurface, fontVariant: ["tabular-nums"] }]}>
                          {turf.openDays.length}
                        </Text>
                        <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>Open days / week</Text>
                      </View>
                    </View>

                    <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm }}>
                      <AppButton
                        label="Edit"
                        size="sm"
                        variant="outline"
                        icon="create-outline"
                        editable
                        onPress={() =>
                          router.push({ pathname: "/(admin)/edit-turf/[id]", params: { id: turf.id } })
                        }
                        style={{ flex: 1 }}
                      />
                      <AppButton
                        label="Availability"
                        size="sm"
                        variant="secondary"
                        icon="calendar-outline"
                        editable
                        onPress={() =>
                          router.push({ pathname: "/(admin)/availability", params: { turfId: turf.id } })
                        }
                        style={{ flex: 1 }}
                      />
                    </View>
                    <AppButton
                      label={turf.enabled ? "Disable bookings" : "Enable bookings"}
                      size="sm"
                      variant={turf.enabled ? "dangerOutline" : "primary"}
                      editable
                      onPress={() => setPendingToggle(turf)}
                    />
                  </View>
                </Card>
                </FadeSlideIn>
              );
            })
          )}

          <FadeSlideIn delay={160} offset={12}>
            <SectionHeader title="Facility notes" style={{ marginTop: spacing.sm }} />
            <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, lineHeight: 19 }]}>
              Closing a turf stops new student bookings immediately. Existing bookings remain until an administrator
              cancels or blocks the affected slots from Availability.
            </Text>
          </FadeSlideIn>
        </View>
      </Screen>

      <AdminNavBar active="turfs" />

      <ConfirmDialog
        visible={!!pendingToggle}
        title={pendingToggle?.enabled ? "Disable this turf?" : "Enable this turf?"}
        body={
          pendingToggle?.enabled
            ? `${pendingToggle?.name} will stop accepting new student bookings. Students will see it as closed.`
            : `${pendingToggle?.name} will become available for student bookings again.`
        }
        confirmLabel={pendingToggle?.enabled ? "Disable Turf" : "Enable Turf"}
        destructive={!!pendingToggle?.enabled}
        loading={working}
        onCancel={() => setPendingToggle(null)}
        onConfirm={() => void toggleTurf()}
      />
    </View>
  );
}
