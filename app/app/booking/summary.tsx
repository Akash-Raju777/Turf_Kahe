import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Text, View } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { SlotTemplate, Turf } from "@/src/types";
import { colors, radius, spacing, typography } from "@/src/theme";
import { TURF_RULES } from "@/src/content";
import { useSession } from "@/src/auth/session";
import {
  AppBar,
  AppButton,
  Banner,
  Bullet,
  Card,
  Checkbox,
  AnimatedScreen,
  Divider,
  ErrorState,
  FadeSlideIn,
  InfoRow,
  SectionHeader,
  durationLabel,
  formatDateLong,
  getTurfPhoto,
  slotRange,
} from "@/src/ui";

export default function Summary() {
  const router = useRouter();
  const { state } = useSession();
  const params = useLocalSearchParams();
  const turfId = typeof params.turfId === "string" ? params.turfId : "";
  const date = typeof params.date === "string" ? params.date : "";
  const slotId = typeof params.slotId === "string" ? params.slotId : "";
  const sport = typeof params.sport === "string" ? params.sport : "";

  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [turf, setTurf] = useState<Turf | null>(null);
  const [slot, setSlot] = useState<SlotTemplate | null>(null);
  const [loadError, setLoadError] = useState("");
  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    if (!turfId || !slotId) {
      setLoadError("This booking is missing its turf or slot.");
      setDataLoading(false);
      return;
    }
    let active = true;
    Promise.all([getApi().getTurf(turfId), getApi().getSlotsForTurf(turfId)])
      .then(([loadedTurf, slots]) => {
        if (!active) return;
        setTurf(loadedTurf);
        setSlot(slots.find((item) => item.id === slotId) ?? null);
      })
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load booking summary.");
      })
      .finally(() => {
        if (active) setDataLoading(false);
      });
    return () => {
      active = false;
    };
  }, [turfId, slotId]);

  const confirmBooking = async () => {
    if (!agreed) {
      setError("Please agree to the turf rules and cancellation policy.");
      return;
    }
    if (!turfId || !date || !slotId) {
      setError("This booking is incomplete. Please pick a slot again.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await getApi().createBooking({
        turfId,
        sport: sport || turf?.sports[0] || "",
        date,
        slotId,
      });
      router.replace(`/booking/confirmed/${result.booking.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Booking failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (state.status === "loading") return null;
  if (state.status === "unauthenticated" || state.status === "error" || state.status === "guest") {
    return <Redirect href="/(auth)/login" />;
  }
  if (state.session.user.role !== "student") return <Redirect href="/(auth)/login" />;

  const header = <AppBar title="Booking Review" onBack={() => router.back()} />;

  if (dataLoading) {
    return (
      <AnimatedScreen header={header}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      </AnimatedScreen>
    );
  }

  if (!turf || !slot) {
    return (
      <AnimatedScreen header={header}>
        <ErrorState
          title="Review unavailable"
          message={loadError || "This slot is no longer available. Please pick another slot."}
          onRetry={() => router.back()}
          retryLabel="Go back"
        />
      </AnimatedScreen>
    );
  }

  return (
    <AnimatedScreen
      header={header}
      footer={
        <View>
          {error ? <Banner tone="error" message={error} style={{ marginBottom: spacing.sm }} /> : null}
          <AppButton
            label="Confirm Booking"
            iconRight="checkmark"
            loading={loading}
            onPress={() => void confirmBooking()}
          />
          <Text style={[typography.fine, { color: colors.onSurfaceMuted, textAlign: "center", marginTop: spacing.sm }]}>
            Your QR pass appears instantly after confirming.
          </Text>
        </View>
      }
    >
      <View style={{ paddingTop: spacing.lg }}>
        <FadeSlideIn scaleFrom={0.98} offset={12}>
        <Card>
          <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
            <Image
              source={getTurfPhoto(turf)}
              style={{ width: 76, height: 76, borderRadius: radius.md }}
              resizeMode="cover"
              accessible={false}
            />
            <View style={{ flex: 1 }}>
              <Text style={[typography.titleLg, { color: colors.onSurface }]}>{turf.name}</Text>
              <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
                {sport || turf.sports[0]}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  marginTop: spacing.xs,
                }}
              >
                <Ionicons name="location-outline" size={13} color={colors.primaryAccent} />
                <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>Karpagam campus</Text>
              </View>
            </View>
          </View>

          <Divider style={{ marginVertical: spacing.md }} />

          <InfoRow label="Date" value={formatDateLong(date)} icon="calendar-outline" />
          <InfoRow label="Time slot" value={slotRange(slot.startTime, slot.endTime)} icon="time-outline" />
          <InfoRow label="Duration" value={durationLabel(slot.startTime, slot.endTime)} icon="hourglass-outline" />
          <InfoRow label="Sport" value={sport || turf.sports[0]} icon="football-outline" emphasis />
        </Card>
        </FadeSlideIn>

        <Card tone="mint" flat style={{ marginTop: spacing.lg }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.surface,
              }}
            >
              <Ionicons name="pricetag-outline" size={19} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]}>Booking fee</Text>
              <Text style={[typography.headlineMd, { color: colors.primary, fontWeight: "800" }]}>FREE</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={[typography.labelSm, { color: colors.primary, letterSpacing: 0 }]}>No payment</Text>
              <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>Student booking</Text>
            </View>
          </View>
        </Card>

        <View style={{ marginTop: spacing.xl }}>
          <SectionHeader title="Booking Rules" caption="Please read before confirming" />
          <Card tone="muted" flat>
            {TURF_RULES.map((rule) => (
              <Bullet key={rule}>{rule}</Bullet>
            ))}
          </Card>
        </View>

        <Card flat style={{ marginTop: spacing.lg, borderColor: agreed ? colors.primary : colors.outlineVariant }}>
          <Checkbox
            checked={agreed}
            onChange={(value) => {
              setAgreed(value);
              if (value) setError("");
            }}
            label="I agree to the turf rules and cancellation policy."
          />
        </Card>
      </View>
    </AnimatedScreen>
  );
}
