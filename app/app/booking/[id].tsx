import { useCallback, useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import QrCode from "react-native-qrcode-svg";
import { getApi } from "@/src/services/api";
import { canCancel } from "@/src/rules";
import { TURF_RULES } from "@/src/content";
import { Booking } from "@/src/types";
import { colors, radius, spacing, typography } from "@/src/theme";
import { useSession } from "@/src/auth/session";
import {
  AnimatedScreen,
  AppBar,
  AppButton,
  Banner,
  Bullet,
  Card,
  ConfirmDialog,
  Divider,
  ErrorState,
  InfoRow,
  FadeSlideIn,
  Pill,
  SectionHeader,
  StatusBadge,
  durationLabel,
  formatDateLong,
  getTurfPhoto,
  slotRange,
} from "@/src/ui";

export default function BookingDetails() {
  const router = useRouter();
  const { state } = useSession();
  const params = useLocalSearchParams();
  const id = typeof params.id === "string" ? params.id : "";
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      const result = await getApi().getBooking(id);
      if (!result) throw new Error("We could not find this booking.");
      setBooking(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load booking.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (state.status !== "authenticated" || state.session.user.role !== "student") {
      if (state.status !== "loading") setLoading(false);
      return;
    }
    void load();
  }, [load, state]);

  const handleCancel = async () => {
    if (!booking) return;
    setWorking(true);
    setError("");
    try {
      await getApi().cancelBooking(booking.id);
      setDialogOpen(false);
      router.replace("/(tabs)/bookings");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cancellation failed.");
    } finally {
      setWorking(false);
    }
  };

  if (state.status === "guest" || state.status === "unauthenticated" || state.status === "error") {
    return <Redirect href="/(tabs)" />;
  }
  if (state.status === "authenticated" && state.session.user.role !== "student") {
    return <Redirect href="/(tabs)" />;
  }

  const header = <AppBar title="Booking Details" onBack={() => router.back()} />;

  if (loading) {
    return (
      <AnimatedScreen header={header}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted }]}>Loading booking…</Text>
        </View>
      </AnimatedScreen>
    );
  }

  if (!booking) {
    return (
      <AnimatedScreen header={header}>
        <ErrorState title="Booking unavailable" message={error} onRetry={() => void load()} />
      </AnimatedScreen>
    );
  }

  const cancelCheck = canCancel(booking, {});
  const isActive = booking.status === "confirmed" || booking.status === "checked_in";

  return (
    <AnimatedScreen
      header={header}
      footer={
        cancelCheck.allowed ? (
          <AppButton
            label="Cancel Booking"
            variant="dangerOutline"
            icon="close-circle-outline"
            onPress={() => setDialogOpen(true)}
          />
        ) : undefined
      }
    >
      <View style={{ paddingTop: spacing.lg }}>
        <FadeSlideIn scaleFrom={0.98} offset={12}>
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <StatusBadge status={booking.status} />
            <View style={{ flex: 1 }} />
            <Text style={[typography.fine, { color: colors.onSurfaceMuted }]} selectable>
              {booking.id}
            </Text>
          </View>
          <Divider style={{ marginVertical: spacing.md }} />
          <View style={{ flexDirection: "row", gap: spacing.md }}>
            <Image
              source={getTurfPhoto({ id: booking.turfId })}
              style={{ width: 72, height: 72, borderRadius: radius.md }}
              resizeMode="cover"
              accessible={false}
            />
            <View style={{ flex: 1 }}>
              <Text style={[typography.titleLg, { color: colors.onSurface }]}>{booking.turfName}</Text>
              <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
                {booking.sport}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: spacing.xs }}>
                <Ionicons name="checkmark-circle" size={13} color={colors.primaryAccent} />
                <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>Free student booking</Text>
              </View>
            </View>
          </View>
          <Divider style={{ marginVertical: spacing.md }} />
          <InfoRow label="Date" value={formatDateLong(booking.date)} icon="calendar-outline" />
          <InfoRow label="Time" value={slotRange(booking.slotStart, booking.slotEnd)} icon="time-outline" />
          <InfoRow label="Duration" value={durationLabel(booking.slotStart, booking.slotEnd)} icon="hourglass-outline" />
          <InfoRow label="Booking fee" value="FREE" icon="pricetag-outline" emphasis />
        </Card>
        </FadeSlideIn>

        {!cancelCheck.allowed && error ? (
          <Banner tone="error" message={error} style={{ marginTop: spacing.md }} />
        ) : null}

        {isActive ? (
          <Card style={{ marginTop: spacing.lg, alignItems: "center" }}>
            <SectionHeader title="QR Pass" />
            <View
              style={{
                padding: spacing.md,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: colors.outlineVariant,
              }}
            >
              <QrCode value={booking.id} size={168} color={colors.primary} backgroundColor={colors.surface} />
            </View>
            <Text style={[typography.fine, { color: colors.onSurfaceMuted, textAlign: "center", marginTop: spacing.sm }]}>
              Show this pass at the turf gate. Check-in opens 15 minutes before your slot.
            </Text>
            {booking.checkedInAt ? (
              <Pill label="Checked in at the gate" tone="success" icon="shield-checkmark-outline" />
            ) : null}
          </Card>
        ) : null}

        {booking.status === "cancelled" || booking.status === "cancelled_by_admin" ? (
          <Card tone="muted" flat style={{ marginTop: spacing.lg }}>
            <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
              <Ionicons name="information-circle-outline" size={18} color={colors.onSurfaceMuted} />
              <View style={{ flex: 1 }}>
                <Text style={[typography.titleMd, { color: colors.onSurface }]}>Booking cancelled</Text>
                <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
                  {booking.cancelReason || "This booking is no longer active."}
                </Text>
              </View>
            </View>
          </Card>
        ) : null}

        <View style={{ marginTop: spacing.xl }}>
          <SectionHeader title="Turf Rules" />
          <Card tone="muted" flat>
            {TURF_RULES.map((rule) => (
              <Bullet key={rule}>{rule}</Bullet>
            ))}
          </Card>
        </View>

        <Card style={{ marginTop: spacing.lg }}>
          <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
            <Ionicons
              name={cancelCheck.allowed ? "time-outline" : "lock-closed-outline"}
              size={18}
              color={cancelCheck.allowed ? colors.primary : colors.onSurfaceMuted}
              style={{ marginTop: 2 }}
            />
            <View style={{ flex: 1 }}>
              <Text style={[typography.titleMd, { color: colors.onSurface }]}>
                {cancelCheck.allowed ? "Free cancellation" : "Cancellation closed"}
              </Text>
              <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2, lineHeight: 18 }]}>
                {cancelCheck.allowed
                  ? "You can cancel until 2 hours before the slot. The slot is released immediately and you can book again."
                  : cancelCheck.reason || "Contact the sports office if you need help with this booking."}
              </Text>
            </View>
          </View>
        </Card>

        {cancelCheck.allowed && error ? (
          <Banner tone="error" message={error} style={{ marginTop: spacing.md }} />
        ) : null}
      </View>

      <ConfirmDialog
        visible={dialogOpen}
        title="Cancel this booking?"
        body={`${booking.turfName} · ${formatDateLong(booking.date)} · ${slotRange(booking.slotStart, booking.slotEnd)}. Your slot will be released for other students.`}
        confirmLabel="Cancel Booking"
        cancelLabel="Keep Booking"
        destructive
        loading={working}
        onCancel={() => setDialogOpen(false)}
        onConfirm={() => void handleCancel()}
      />
    </AnimatedScreen>
  );
}
