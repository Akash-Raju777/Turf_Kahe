import { useCallback, useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { DEFAULT_SETTINGS } from "@/src/config";
import { isBlocked, isBookingClosed, isTurfOpen } from "@/src/rules";
import { addDaysKolkata, kolkataWeekday, todayKolkata } from "@/src/utils/date";
import { Booking, Turf, SlotTemplate, SettingsEntry } from "@/src/types";
import { colors, radius, spacing, typography } from "@/src/theme";
import {
  AdminHeader,
  AdminNavBar,
  AppButton,
  Avatar,
  Banner,
  Card,
  ConfirmDialog,
  Divider,
  ErrorState,
  FadeSlideIn,
  InfoRow,
  Screen,
  SectionHeader,
  SelectField,
  StatusBadge,
  durationLabel,
  formatDateLong,
  formatDateTime,
  getTurfPhoto,
  slotRange,
} from "@/src/ui";

export default function AdminBookingDetails() {
  const router = useRouter();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(admin)/bookings");
  };
  const params = useLocalSearchParams();
  const id = typeof params.id === "string" ? params.id : "";
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [turfs, setTurfs] = useState<Turf[]>([]);
  const [settings, setSettings] = useState<Record<string, SettingsEntry["value"]>>(DEFAULT_SETTINGS);
  const [turfId, setTurfId] = useState("");
  const [sport, setSport] = useState("");
  const [date, setDate] = useState("");
  const [slotId, setSlotId] = useState("");
  const [slots, setSlots] = useState<SlotTemplate[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const turf = turfs.find((item) => item.id === turfId);

  // Slot options reload whenever the edited turf or date changes. The loading
  // flag is adjusted during render (not in the effect below) so the picker is
  // already in its loading state on the first paint with the new parameters.
  const slotsKey =
    editing && booking && turf && date && isTurfOpen(turf, kolkataWeekday(date))
      ? `${turf.id}|${date}`
      : "";
  const [prevSlotsKey, setPrevSlotsKey] = useState(slotsKey);
  if (slotsKey !== prevSlotsKey) {
    setPrevSlotsKey(slotsKey);
    setSlotsLoading(slotsKey !== "");
  }

  const load = useCallback(async () => {
    try {
      const all = await getApi().getAllBookings();
      setError("");
      const found = all.find((item) => item.id === id) ?? null;
      setBooking(found);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this booking.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const startEdit = async () => {
    if (!booking) return;
    setWorking(true);
    setError("");
    setNotice("");
    try {
      const [availableTurfs, entries] = await Promise.all([getApi().getTurfs(), getApi().getSettings()]);
      setTurfs(availableTurfs.filter((item) => item.enabled));
      setSettings({ ...DEFAULT_SETTINGS, ...Object.fromEntries(entries.map(({ key, value }) => [key, value])) });
      setTurfId(booking.turfId);
      setSport(booking.sport);
      setDate(booking.date);
      setSlotId(booking.slotId);
      setEditing(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load booking options.");
    } finally {
      setWorking(false);
    }
  };

  useEffect(() => {
    if (!editing || !booking || !turf || !date) return;
    const weekday = kolkataWeekday(date);
    if (!isTurfOpen(turf, weekday)) return;
    let current = true;
    const api = getApi();
    void Promise.all([
      api.getSlotsForTurfWeekday(turf.id, weekday),
      api.getBookedSlotIds(turf.id, date),
      api.getBlockedSlots(),
    ]).then(([templates, booked, blocks]) => {
      if (!current) return;
      setSlots(templates.filter((slot) => {
        const ownSlot = booking.turfId === turf.id && booking.date === date && booking.slotId === slot.id;
        return (ownSlot || !booked.includes(slot.id)) &&
          !isBlocked(turf.id, date, slot.id, blocks) && !isBookingClosed(date, slot, settings);
      }).sort((a, b) => a.order - b.order));
    }).catch((e: unknown) => {
      if (current) setError(e instanceof Error ? e.message : "Could not load available slots.");
    }).finally(() => {
      if (current) setSlotsLoading(false);
    });
    return () => { current = false; };
  }, [booking, date, editing, settings, turf]);

  const saveEdit = async (reason: string) => {
    if (!booking) return;
    setWorking(true);
    setError("");
    try {
      const updated = await getApi().adminMoveBooking(booking.id, turfId, date, slotId, reason, sport);
      setBooking(updated);
      setEditing(false);
      setNotice("Booking updated and the student was notified.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the booking.");
    } finally {
      setEditOpen(false);
      setWorking(false);
    }
  };

  const doCancel = async (reason: string) => {
    if (!booking) return;
    setWorking(true);
    setError("");
    try {
      await getApi().adminCancelBooking(booking.id, reason);
      setCancelOpen(false);
      setNotice("Booking cancelled and the student was notified.");
      await load();
    } catch (e) {
      setCancelOpen(false);
      setError(e instanceof Error ? e.message : "Cancellation failed.");
    } finally {
      setWorking(false);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <AdminHeader title="Booking Details" onBack={goBack} />
        <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted, padding: spacing.page }]}>
          Loading booking…
        </Text>
      </View>
    );
  }

  if (!booking) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <AdminHeader title="Booking Details" onBack={goBack} />
        <ErrorState title="Booking unavailable" message={error} onRetry={() => void load()} />
        <AdminNavBar active="bookings" />
      </View>
    );
  }

  const isActive = booking.status === "confirmed";
  const today = todayKolkata();
  const dates = Array.from({ length: Number(settings.bookingWindowDays) + 1 }, (_, day) => {
    const value = addDaysKolkata(today, day);
    return { value, label: formatDateLong(value) };
  });
  const dateSelected = dates.some((option) => option.value === date);
  const canSave = dateSelected && !!turf?.sports.includes(sport) &&
    slots.some((slot) => slot.id === slotId) &&
    (turfId !== booking.turfId || date !== booking.date || slotId !== booking.slotId || sport !== booking.sport);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Screen
        header={<AdminHeader title="Booking Details" eyebrow="KAHE TURF ADMIN" onBack={goBack} />}
        padded
        footer={
          isActive && !editing ? (
            <View style={{ gap: spacing.sm }}>
              <AppButton label="Edit Booking" icon="create-outline" loading={working && !cancelOpen} onPress={() => void startEdit()} />
              <AppButton
                label="Cancel Booking"
                variant="dangerOutline"
                icon="close-circle-outline"
                editable
                disabled={working}
                onPress={() => setCancelOpen(true)}
              />
            </View>
          ) : undefined
        }
      >
        <View style={{ paddingTop: spacing.lg, gap: spacing.lg }}>
          {notice ? <Banner tone="success" message={notice} /> : null}
          {error ? <Banner tone="error" message={error} /> : null}

          {editing ? (
            <Card style={{ gap: spacing.md }}>
              <SectionHeader title="Edit Booking" />
              <SelectField label="Turf" value={turfId} options={turfs.map((item) => ({ value: item.id, label: item.name }))}
                onChange={(value) => {
                  if (value === turfId) return;
                  setTurfId(value);
                  const sports = turfs.find((item) => item.id === value)?.sports ?? [];
                  setSport(sports.includes(sport) ? sport : "");
                  setSlotId("");
                  setSlots([]);
                  setSlotsLoading(false);
                }} />
              <SelectField label="Sport" value={sport} options={(turf?.sports ?? []).map((value) => ({ value, label: value }))}
                onChange={setSport} disabled={!turf} />
              <SelectField label="Date" value={date} options={dates} onChange={(value) => {
                if (value === date) return;
                setDate(value);
                setSlotId("");
                setSlots([]);
                setSlotsLoading(false);
              }} />
              <SelectField label="Time slot" value={slotId} disabled={slotsLoading || slots.length === 0 || !dateSelected}
                placeholder={slotsLoading ? "Loading slots..." : slots.length ? "Select a slot" : "No available slots"}
                options={slots.map((slot) => ({ value: slot.id, label: slotRange(slot.startTime, slot.endTime) }))}
                onChange={setSlotId} />
              <AppButton label="Review Changes" disabled={!canSave || slotsLoading} onPress={() => setEditOpen(true)} />
              <AppButton label="Discard Changes" variant="outline" onPress={() => { setEditing(false); setSlots([]); setSlotsLoading(false); setError(""); }} />
            </Card>
          ) : null}

          <FadeSlideIn offset={12}>
          <Card>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <StatusBadge status={booking.status} />
              <View style={{ flex: 1 }} />
              <Text selectable style={[typography.labelMd, { color: colors.onSurfaceMuted }]}>
                {booking.id}
              </Text>
            </View>
            <Text style={[typography.fine, { color: colors.onSurfaceDisabled, marginTop: spacing.sm }]}>
              Created {formatDateTime(booking.createdAt)}
            </Text>
          </Card>
          </FadeSlideIn>

          <FadeSlideIn delay={70} offset={12}>
          <Card>
            <SectionHeader title="Student" />
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
              <Avatar name={booking.studentName} size={46} />
              <View style={{ flex: 1 }}>
                <Text style={[typography.titleMd, { color: colors.onSurface }]} numberOfLines={1}>
                  {booking.studentName}
                </Text>
                <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]} numberOfLines={1}>
                  {booking.studentEmail}
                </Text>
              </View>
            </View>
            <Divider style={{ marginVertical: spacing.md }} />
            <InfoRow label="Booking type" value="Student · Free" icon="person-outline" />
            <InfoRow label="Sport" value={booking.sport} icon="football-outline" />
          </Card>
          </FadeSlideIn>

          <FadeSlideIn delay={140} offset={12}>
          <Card>
            <SectionHeader title="Turf & Slot" />
            <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
              <Image
                source={getTurfPhoto({ id: booking.turfId })}
                style={{ width: 64, height: 64, borderRadius: radius.md }}
                resizeMode="cover"
                accessible={false}
              />
              <View style={{ flex: 1 }}>
                <Text style={[typography.titleMd, { color: colors.onSurface }]}>{booking.turfName}</Text>
                <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
                  {booking.sport}
                </Text>
              </View>
            </View>
            <Divider style={{ marginVertical: spacing.md }} />
            <InfoRow label="Date" value={formatDateLong(booking.date)} icon="calendar-outline" />
            <InfoRow label="Time" value={slotRange(booking.slotStart, booking.slotEnd)} icon="time-outline" />
            <InfoRow label="Duration" value={durationLabel(booking.slotStart, booking.slotEnd)} icon="hourglass-outline" />
          </Card>
          </FadeSlideIn>

          {booking.cancelledAt ? (
            <Card tone="muted" flat>
              <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
                <Ionicons name="information-circle-outline" size={18} color={colors.onSurfaceMuted} />
                <View style={{ flex: 1 }}>
                  <Text style={[typography.titleMd, { color: colors.onSurface }]}>Booking cancelled</Text>
                  <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2, lineHeight: 18 }]}>
                    {booking.cancelReason || "No reason recorded."} · {formatDateTime(booking.cancelledAt)}
                  </Text>
                </View>
              </View>
            </Card>
          ) : null}
        </View>
      </Screen>

      <AdminNavBar active="bookings" />

      <ConfirmDialog
        visible={editOpen}
        title="Save booking changes?"
        body={`${booking.studentName} will be notified of the updated booking.`}
        confirmLabel="Save Changes"
        withReason
        reasonLabel="Reason for change"
        loading={working}
        onCancel={() => setEditOpen(false)}
        onConfirm={(reason) => void saveEdit(reason)}
      />

      <ConfirmDialog
        visible={cancelOpen}
        title="Cancel this booking?"
        body={`${booking.studentName} · ${booking.turfName} · ${formatDateLong(booking.date)}. The student is notified and not penalised.`}
        confirmLabel="Cancel Booking"
        cancelLabel="Keep Booking"
        destructive
        withReason
        reasonLabel="Cancellation reason"
        reasonPlaceholder="e.g. Turf maintenance, campus event, weather"
        loading={working}
        onCancel={() => setCancelOpen(false)}
        onConfirm={(reason) => void doCancel(reason)}
      />
    </View>
  );
}
