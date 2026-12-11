import { useCallback, useState } from "react";
import { Image, Text, View } from "react-native";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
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
  SectionHeader,
  StatusBadge,
  durationLabel,
  formatDateLong,
  getTurfPhoto,
  slotRange,
} from "@/src/ui";

export default function BookingDetails() {
  const router = useRouter();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/bookings");
  };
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

  useFocusEffect(
    useCallback(() => {
      if (state.status === "authenticated" && state.session.user.role === "student") void load();
    }, [load, state])
  );

  const handleCancel = async () => {
    if (!booking) return;
    setWorking(true);
    setError("");
    try {
      await getApi().cancelBooking(booking.id);
      setDialogOpen(false);
      router.replace("/(tabs)/bookings");
    } catch (e) {
      setDialogOpen(false);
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

  const header = <AppBar title="Booking Details" onBack={goBack} />;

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

  const cancelCheck = canCancel(booking);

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
          <InfoRow label="Price" value="No booking fee" icon="pricetag-outline" emphasis />
        </Card>
        </FadeSlideIn>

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

        {cancelCheck.allowed ? (
          <Card style={{ marginTop: spacing.lg }}>
            <Text style={[typography.titleMd, { color: colors.onSurface }]}>Free cancellation</Text>
            <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
              You can cancel this booking at any time.
            </Text>
          </Card>
        ) : null}

        {error ? (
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
