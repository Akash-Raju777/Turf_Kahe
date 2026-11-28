import { useCallback, useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import QrCode from "react-native-qrcode-svg";
import { getApi } from "@/src/services/api";
import { Booking } from "@/src/types";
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
  Pill,
  Screen,
  SectionHeader,
  StatusBadge,
  durationLabel,
  formatDateLong,
  formatDateTime,
  getTurfPhoto,
  slotRange,
} from "@/src/ui";

export default function AdminBookingDetails() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const id = typeof params.id === "string" ? params.id : "";
  const [booking, setBooking] = useState<Booking | null>(null);
  const [noShows, setNoShows] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      const all = await getApi().getAllBookings();
      const found = all.find((item) => item.id === id) ?? null;
      setBooking(found);
      if (found) {
        const history = await getApi().getStudentHistory(found.studentId);
        setNoShows(history.noShows);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this booking.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const doCheckIn = async () => {
    if (!booking) return;
    setWorking(true);
    setError("");
    try {
      const result = await getApi().scanQr(booking.id);
      setCheckInOpen(false);
      setNotice(`Checked in ${result.booking.studentName} at ${formatDateTime(result.checkedInAt)}.`);
      await load();
    } catch (e) {
      setCheckInOpen(false);
      setError(e instanceof Error ? e.message : "Check-in failed.");
    } finally {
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
      <View style={{ flex: 1, backgroundColor: colors.surfaceTint }}>
        <AdminHeader title="Booking Details" onBack={() => router.back()} />
        <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted, padding: spacing.page }]}>
          Loading booking…
        </Text>
      </View>
    );
  }

  if (!booking) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surfaceTint }}>
        <AdminHeader title="Booking Details" onBack={() => router.back()} />
        <ErrorState title="Booking unavailable" message={error} onRetry={() => void load()} />
        <AdminNavBar active="bookings" />
      </View>
    );
  }

  const isActive = booking.status === "confirmed" || booking.status === "checked_in";
  const canCheckIn = booking.status === "confirmed";

  return (
    <View style={{ flex: 1, backgroundColor: colors.surfaceTint }}>
      <Screen
        header={<AdminHeader title="Booking Details" eyebrow="KAHE TURF ADMIN" onBack={() => router.back()} />}
        padded
        footer={
          booking.status === "cancelled" || booking.status === "cancelled_by_admin" ? undefined : (
            <View style={{ gap: spacing.sm }}>
              {canCheckIn ? (
                <AppButton
                  label="Mark Checked In"
                  icon="checkmark-circle-outline"
                  onPress={() => setCheckInOpen(true)}
                />
              ) : null}
              <AppButton
                label="Cancel Booking"
                variant="dangerOutline"
                icon="close-circle-outline"
                onPress={() => setCancelOpen(true)}
              />
            </View>
          )
        }
      >
        <View style={{ paddingTop: spacing.lg, gap: spacing.lg }}>
          {notice ? <Banner tone="success" message={notice} /> : null}
          {error ? <Banner tone="error" message={error} /> : null}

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
              {noShows !== null ? (
                <Pill
                  label={`${noShows} no-show${noShows === 1 ? "" : "s"}`}
                  tone={noShows > 0 ? "warning" : "success"}
                />
              ) : null}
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
            <InfoRow
              label="Attendance"
              value={booking.checkedInAt ? `Checked in ${formatDateTime(booking.checkedInAt)}` : "Pending check-in"}
              icon="shield-checkmark-outline"
            />
          </Card>
          </FadeSlideIn>

          {isActive ? (
            <FadeSlideIn delay={210} offset={12}>
            <Card style={{ alignItems: "center" }}>
              <SectionHeader title="Booking QR Ticket" />
              <View
                style={{
                  padding: spacing.md,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: colors.outlineVariant,
                }}
              >
                <QrCode value={booking.id} size={150} color={colors.primary} backgroundColor={colors.surface} />
              </View>
              <Text style={[typography.fine, { color: colors.onSurfaceMuted, marginTop: spacing.sm }]}>
                Valid for {formatDateLong(booking.date)} · {slotRange(booking.slotStart, booking.slotEnd)}
              </Text>
            </Card>
            </FadeSlideIn>
          ) : null}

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
        visible={checkInOpen}
        title="Confirm check-in?"
        body={`${booking.studentName} · ${booking.turfName} · ${slotRange(booking.slotStart, booking.slotEnd)}. This marks the booking as checked in at the turf gate.`}
        confirmLabel="Confirm Check-In"
        loading={working}
        onCancel={() => setCheckInOpen(false)}
        onConfirm={() => void doCheckIn()}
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
