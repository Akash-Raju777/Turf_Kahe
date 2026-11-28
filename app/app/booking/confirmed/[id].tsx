import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import QrCode from "react-native-qrcode-svg";
import { getApi } from "@/src/services/api";
import { Booking } from "@/src/types";
import { colors, radius, shadows, spacing, typography } from "@/src/theme";
import { useSession } from "@/src/auth/session";
import {
  AppButton,
  Card,
  Divider,
  ErrorState,
  FadeSlideIn,
  InfoRow,
  LoadingIndicator,
  Screen,
  StatusBadge,
  SuccessMark,
  durationLabel,
  formatDateLong,
  getTurfPhoto,
  slotRange,
} from "@/src/ui";

export default function BookingConfirmed() {
  const router = useRouter();
  const { state } = useSession();
  const params = useLocalSearchParams();
  const id = typeof params.id === "string" ? params.id : "";
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (state.status !== "authenticated" || state.session.user.role !== "student") {
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      try {
        const result = await getApi().getBooking(id);
        if (active) setBooking(result);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Could not load this booking.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, state]);

  if (state.status === "guest" || state.status === "unauthenticated" || state.status === "error") {
    return <Redirect href="/(tabs)" />;
  }
  if (state.status === "authenticated" && state.session.user.role !== "student") {
    return <Redirect href="/(tabs)" />;
  }

  if (loading) {
    return (
      <Screen statusBar="dark-content">
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <LoadingIndicator label="Preparing your pass…" />
        </View>
      </Screen>
    );
  }

  if (!booking) {
    return (
      <Screen>
        <ErrorState
          title="Pass unavailable"
          message={error || "We could not find this booking."}
          onRetry={() => router.replace("/(tabs)/bookings")}
          retryLabel="My Bookings"
        />
      </Screen>
    );
  }

  return (
    <Screen statusBar="dark-content" contentStyle={{ paddingTop: spacing.xxl }}>
      <View style={{ alignItems: "center" }}>
        <SuccessMark size={92} />
        <FadeSlideIn delay={180} offset={12}>
          <View style={{ alignItems: "center" }}>
            <Text style={[typography.headlineLg, { color: colors.onSurface, marginTop: spacing.lg }]}>
              Booking Confirmed
            </Text>
            <Text
              style={[
                typography.bodyMd,
                {
                  color: colors.onSurfaceMuted,
                  textAlign: "center",
                  marginTop: spacing.xs,
                  maxWidth: 300,
                  lineHeight: 20,
                },
              ]}
            >
              Your turf slot is reserved. Show this QR pass at the turf gate.
            </Text>
          </View>
        </FadeSlideIn>
      </View>

      <FadeSlideIn delay={250} offset={12}>
        <Card tone="mint" flat style={{ marginTop: spacing.xl, alignItems: "center" }}>
          <Text style={[typography.labelSm, { color: colors.onSurfaceMuted, letterSpacing: 1 }]}>
            BOOKING ID
          </Text>
          <Text
            style={[
              typography.headlineMd,
              { color: colors.primary, fontWeight: "800", letterSpacing: 0.5, marginTop: 2 },
            ]}
            selectable
          >
            {booking.id}
          </Text>
        </Card>
      </FadeSlideIn>

      <FadeSlideIn delay={320} offset={14}>
        <Card style={{ marginTop: spacing.lg }}>
          <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
            <Image
              source={getTurfPhoto({ id: booking.turfId })}
              style={{ width: 56, height: 56, borderRadius: radius.md }}
              resizeMode="cover"
              accessible={false}
            />
            <View style={{ flex: 1 }}>
              <Text style={[typography.titleLg, { color: colors.onSurface }]} numberOfLines={1}>
                {booking.turfName}
              </Text>
              <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
                {booking.sport}
              </Text>
            </View>
            <StatusBadge status={booking.status} />
          </View>
          <Divider style={{ marginVertical: spacing.md }} />
          <InfoRow label="Date" value={formatDateLong(booking.date)} icon="calendar-outline" />
          <InfoRow
            label="Time"
            value={slotRange(booking.slotStart, booking.slotEnd)}
            icon="time-outline"
          />
          <InfoRow
            label="Duration"
            value={durationLabel(booking.slotStart, booking.slotEnd)}
            icon="hourglass-outline"
          />
        </Card>
      </FadeSlideIn>

      <FadeSlideIn delay={400} offset={16} scaleFrom={0.96}>
        <Card style={{ marginTop: spacing.lg, alignItems: "center" }}>
          <View
            style={{
              padding: spacing.md,
              backgroundColor: colors.surface,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: colors.outlineVariant,
            }}
          >
            <QrCode
              value={booking.id}
              size={176}
              color={colors.primary}
              backgroundColor={colors.surface}
              quietZone={6}
            />
          </View>
          <Text style={[typography.labelMd, { color: colors.onSurface, marginTop: spacing.md }]}>
            Scan at the turf gate
          </Text>
          <Text
            style={[
              typography.fine,
              { color: colors.onSurfaceMuted, textAlign: "center", marginTop: 2 },
            ]}
          >
            Check-in opens 15 minutes before your slot.
          </Text>
        </Card>
      </FadeSlideIn>

      <FadeSlideIn delay={470} offset={12} style={{ gap: spacing.sm, marginTop: spacing.xl }}>
        <AppButton
          label="View My Bookings"
          iconRight="arrow-forward"
          onPress={() => router.replace("/(tabs)/bookings")}
        />
        <AppButton label="Back to Home" variant="outline" onPress={() => router.replace("/(tabs)")} />
      </FadeSlideIn>

      <Text
        style={[
          typography.fine,
          { color: colors.onSurfaceDisabled, textAlign: "center", marginTop: spacing.lg },
        ]}
      >
        No payment was taken. Booking is free for KAHE students.
      </Text>
    </Screen>
  );
}
