import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Text, View } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi, HttpApiError } from "@/src/services/api";
import { DEFAULT_SETTINGS } from "@/src/config";
import { getTodayKolkata } from "@/src/rules";
import { bookingDateProblem, idProblem } from "@/src/validation/fields";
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
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  };
  const { state } = useSession();
  const params = useLocalSearchParams();
  const turfId = typeof params.turfId === "string" ? params.turfId : "";
  const date = typeof params.date === "string" ? params.date : "";
  const slotId = typeof params.slotId === "string" ? params.slotId : "";
  const sport = typeof params.sport === "string" ? params.sport : "";
  const routeErrors = {
    turfId: idProblem(turfId, "turf"),
    slotId: idProblem(slotId, "slot"),
    date: bookingDateProblem(date, getTodayKolkata(), 36500),
  };
  const invalidRoute = Object.values(routeErrors).some(Boolean);

  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const confirmInProgress = useRef(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [turf, setTurf] = useState<Turf | null>(null);
  const [slot, setSlot] = useState<SlotTemplate | null>(null);
  const [bookingWindowDays, setBookingWindowDays] = useState(Number(DEFAULT_SETTINGS.bookingWindowDays));
  const [loadError, setLoadError] = useState("");
  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    if (invalidRoute) {
      setDataLoading(false);
      setLoadError("This booking has invalid details. Please pick a slot again.");
      return;
    }
    let active = true;
    const loadSummary = async () => {
      const settings = await getApi().getBookingSettings();
      if (!active) return;
      const configuredWindow = Number(settings.bookingWindowDays);
      setBookingWindowDays(configuredWindow);
      const dateProblem = bookingDateProblem(date, getTodayKolkata(), configuredWindow);
      if (dateProblem) {
        setFieldErrors({ date: dateProblem });
        setLoadError(dateProblem);
        return;
      }

      const loadedTurf = await getApi().getTurf(turfId);
      if (!active) return;
      if (!loadedTurf) {
        setFieldErrors({ turfId: "Choose an available turf." });
        setLoadError("This turf is no longer available. Please choose another turf.");
        return;
      }
      setTurf(loadedTurf);
      const slots = await getApi().getSlotsForTurf(turfId);
      if (!active) return;
      const selected = slots.find((item) => item.id === slotId) ?? null;
      setSlot(selected);
      const next: Record<string, string> = {};
      if (sport && !loadedTurf.sports.includes(sport)) {
        next.sport = "Choose a sport offered at this turf.";
      }
      if (!selected) next.slotId = "This slot is no longer available. Pick another slot.";
      setFieldErrors(next);
    };
    loadSummary()
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load booking summary.");
      })
      .finally(() => {
        if (active) setDataLoading(false);
      });
    return () => {
      active = false;
    };
  }, [invalidRoute, turfId, slotId, date, sport]);

  const confirmBooking = async () => {
    if (confirmInProgress.current || !agreed) return;
    const next: Record<string, string> = {};
    const turfProblem = idProblem(turfId, "turf");
    const slotProblem = idProblem(slotId, "slot");
    const dateProblem = bookingDateProblem(date, getTodayKolkata(), bookingWindowDays);
    if (turfProblem) next.turfId = turfProblem;
    if (slotProblem) next.slotId = slotProblem;
    if (dateProblem) next.date = dateProblem;
    if (!turf || (sport && !turf.sports.includes(sport))) next.sport = "Choose a sport offered at this turf.";
    if (!slot || slot.id !== slotId) next.slotId = "Choose an available time slot.";
    if (Object.keys(next).length > 0) {
      setFieldErrors(next);
      setError("");
      return;
    }
    confirmInProgress.current = true;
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
      if (e instanceof HttpApiError) {
        const serverFields = { ...e.fieldErrors };
        if (e.code === "PAST_SLOT" || e.code === "OUTSIDE_BOOKING_WINDOW") serverFields.date = e.message;
        if (["SLOT_TAKEN", "SLOT_UNAVAILABLE", "SLOT_BLOCKED", "BOOKING_CLOSED"].includes(e.code)) {
          serverFields.slotId = e.message;
        }
        if (Object.keys(serverFields).length > 0) {
          setFieldErrors(serverFields);
          setError("");
        } else {
          setError(e.message);
        }
      } else {
        setError(e instanceof Error ? e.message : "Booking failed. Please try again.");
      }
    } finally {
      confirmInProgress.current = false;
      setLoading(false);
    }
  };

  if (state.status === "loading") return null;
  if (state.status === "unauthenticated" || state.status === "error" || state.status === "guest") {
    return <Redirect href="/(auth)/login" />;
  }
  if (state.session.user.role !== "student") return <Redirect href="/(auth)/login" />;

  const header = <AppBar title="Booking Review" onBack={goBack} />;

  // A review without valid route parameters can never load anything; the guard is
  // derived at render instead of being written from the load effect.
  const paramsMissing = invalidRoute;
  if (paramsMissing) {
    return (
      <AnimatedScreen header={header}>
        <ErrorState
          title="Review unavailable"
          message={routeErrors.turfId || routeErrors.slotId || routeErrors.date || "This booking is missing its turf or slot."}
          onRetry={goBack}
          retryLabel="Go back"
        />
      </AnimatedScreen>
    );
  }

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
          onRetry={goBack}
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
            disabled={loading || !agreed || Object.keys(fieldErrors).length > 0}
            onPress={() => void confirmBooking()}
          />
        </View>
      }
    >
      <View style={{ paddingTop: spacing.lg }}>
        <FadeSlideIn scaleFrom={0.98} offset={12}>
        <Card style={{ borderWidth: 1, borderColor: colors.outlineVariant }}>
          <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
            <Image
              source={getTurfPhoto(turf)}
              style={{ width: 76, height: 76, borderRadius: radius.md }}
              resizeMode="cover"
              accessible={false}
            />
            <View style={{ flex: 1 }}>
              <Text style={[typography.titleLg, { color: colors.onSurface }]}>{turf.name}</Text>
              {fieldErrors.turfId ? (
                <Text style={[typography.fine, { color: colors.error, marginTop: spacing.xs }]}>{fieldErrors.turfId}</Text>
              ) : null}
              <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
                {sport || turf.sports[0]}
              </Text>
              {fieldErrors.sport ? (
                <Text style={[typography.fine, { color: colors.error, marginTop: spacing.xs }]}>{fieldErrors.sport}</Text>
              ) : null}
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
          {fieldErrors.date ? (
            <Text style={[typography.fine, { color: colors.error, marginTop: -spacing.xs, marginBottom: spacing.sm }]}>
              {fieldErrors.date}
            </Text>
          ) : null}
          <InfoRow label="Time slot" value={slotRange(slot.startTime, slot.endTime)} icon="time-outline" />
          {fieldErrors.slotId ? (
            <Text style={[typography.fine, { color: colors.error, marginTop: -spacing.xs, marginBottom: spacing.sm }]}>
              {fieldErrors.slotId}
            </Text>
          ) : null}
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
              <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]}>Price</Text>
              <Text style={[typography.headlineMd, { color: colors.primary }]}>No booking fee</Text>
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
