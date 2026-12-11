import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { DEFAULT_SETTINGS } from "@/src/config";
import { getBlockedReason, getTodayKolkata, isBookingClosed, isPastSlot } from "@/src/rules";
import { addDaysKolkata, kolkataWeekday } from "@/src/utils/date";
import { bookingDateProblem, idProblem } from "@/src/validation/fields";
import { BlockedSlot, SettingsEntry, SlotTemplate, Turf } from "@/src/types";
import { colors, radius, spacing, typography } from "@/src/theme";
import { useSession } from "@/src/auth/session";
import {
  AnimatedScreen,
  AppBar,
  AppButton,
  Banner,
  EmptyState,
  ErrorState,
  FadeSlideIn,
  GuestPrompt,
  SectionHeader,
  Skeleton,
  SlotCard,
  type SlotStatus,
  getTurfPhoto,
  formatDateLong,
  formatDayNumber,
  formatMonth,
  formatWeekday,
  slotRange,
  usePullToRefresh,
} from "@/src/ui";

export default function SlotPicker() {
  const router = useRouter();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  };
  const { turfId, sport } = useLocalSearchParams<{ turfId?: string; sport?: string }>();
  const { state, endGuest } = useSession();
  const isGuest = state.status === "guest";

  const [selectedDate, setSelectedDate] = useState<string>(getTodayKolkata());
  const [turf, setTurf] = useState<Turf | null>(null);
  const [slots, setSlots] = useState<SlotTemplate[]>([]);
  const [bookedSlotIds, setBookedSlotIds] = useState<string[]>([]);
  const [blocks, setBlocks] = useState<BlockedSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<SlotTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [guestError, setGuestError] = useState("");
  const [settings, setSettings] = useState<Record<string, SettingsEntry["value"]>>(DEFAULT_SETTINGS);
  const [guestPrompt, setGuestPrompt] = useState(false);
  // A response that arrives after the screen closed, or after a newer date
  // was chosen, must never write stale slots into state.
  const requestIdRef = useRef(0);
  const activeRef = useRef(true);

  const windowDays = Number(settings.bookingWindowDays);
  const dates = Array.from({ length: windowDays + 1 }, (_, index) => addDaysKolkata(getTodayKolkata(), index));
  const weekday = kolkataWeekday(selectedDate);
  const closedDay = !!turf && (!turf.enabled || !turf.openDays.includes(weekday));
  const selectedDateProblem = bookingDateProblem(selectedDate, getTodayKolkata(), windowDays);
  const selectedSportProblem = turf && sport && !turf.sports.includes(sport)
    ? "Choose a sport offered at this turf."
    : null;
  const selectedSlotProblem = selectedSlot ? idProblem(selectedSlot.id, "slot") : null;
  const selectionProblem = idProblem(turfId ?? "", "turf") || selectedDateProblem || selectedSportProblem || selectedSlotProblem;

  /** The one loader: first load, retry and pull-to-refresh all call this. */
  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const isCurrent = () => activeRef.current && requestIdRef.current === requestId;
    const turfProblem = idProblem(turfId ?? "", "turf");
    const dateProblem = bookingDateProblem(selectedDate, getTodayKolkata(), 36500);
    if (turfProblem || dateProblem) {
      setError(turfProblem || dateProblem || "Check the selected date and turf.");
      setLoading(false);
      return;
    }
    try {
      const [loadedTurf, rules] = await Promise.all([
        getApi().getTurf(turfId!),
        getApi().getBookingSettings(),
      ]);
      if (!isCurrent()) return;
      if (!loadedTurf) throw new Error("This turf could not be found.");
      setTurf(loadedTurf);
      setSettings(rules);
      const configuredDateProblem = bookingDateProblem(selectedDate, getTodayKolkata(), Number(rules.bookingWindowDays));
      if (configuredDateProblem) {
        setSelectedSlot(null);
        setSlots([]);
        setBookedSlotIds([]);
        setBlocks([]);
        setError(configuredDateProblem);
        return;
      }
      if (sport && !loadedTurf.sports.includes(sport)) {
        setError("Choose a sport offered at this turf.");
        setSlots([]);
        setBookedSlotIds([]);
        setBlocks([]);
        return;
      }
      const [allSlots, blockedSlots, booked] = await Promise.all([
        getApi().getSlotsForTurf(turfId!),
        getApi().getBlockedSlots(),
        getApi().getBookedSlotIds(turfId!, selectedDate),
      ]);
      if (!isCurrent()) return;
      setSlots(
        allSlots
          .filter((slot) => slot.weekday === weekday && slot.enabled)
          .sort((a, b) => a.order - b.order)
      );
      setBlocks(blockedSlots);
      setBookedSlotIds(booked);
      // A pull keeps the chosen slot unless the fresh data made it unbookable
      // (someone else took it, it was blocked, or booking has closed).
      setSelectedSlot((previous) => {
        if (!previous) return previous;
        const stillBookable =
          !booked.includes(previous.id) &&
          !getBlockedReason(turfId!, selectedDate, previous.id, blockedSlots) &&
          !isPastSlot(selectedDate, previous) &&
          !isBookingClosed(selectedDate, previous, rules);
        return stillBookable ? previous : null;
      });
      setError("");
    } catch (e) {
      if (isCurrent()) setError(e instanceof Error ? e.message : "Could not load slots.");
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [turfId, selectedDate, weekday, sport]);

  // The skeleton shows for the first load and for a date/turf change only.
  // A pull-to-refresh calls `load` directly and never flips `loading`, so the
  // current slots stay on screen under the small spinner. The reset runs during
  // render (not in an effect) so the first paint with new parameters already
  // shows the skeleton.
  const loadKey = `${turfId}|${selectedDate}`;
  const [prevLoadKey, setPrevLoadKey] = useState(loadKey);
  if (loadKey !== prevLoadKey) {
    setPrevLoadKey(loadKey);
    setLoading(true);
    setSelectedSlot(null);
  }

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [turfId, load])
  );

  useEffect(() => () => {
    activeRef.current = false;
  }, []);

  const { refresh, refreshControl } = usePullToRefresh(load);

  if (state.status === "loading") return null;
  // Guests may browse dates and slot availability; booking is blocked at the act.
  if (state.status === "unauthenticated" || state.status === "error") {
    return <Redirect href="/(auth)/login" />;
  }
  if (state.status === "authenticated" && state.session.user.role === "admin") {
    return <Redirect href="/(admin)" />;
  }

  const wholeDayBlock = blocks.find(
    (block) => block.turfId === turfId && block.date === selectedDate && !block.slotId
  );

  const slotState = (slot: SlotTemplate): { status: SlotStatus; reason?: string } => {
    if (bookedSlotIds.includes(slot.id)) return { status: "booked" };
    const reason = turfId ? getBlockedReason(turfId, selectedDate, slot.id, blocks) : undefined;
    if (reason) return { status: "blocked", reason };
    if (isPastSlot(selectedDate, slot)) return { status: "past" };
    if (isBookingClosed(selectedDate, slot, settings)) return { status: "blocked", reason: "Booking has closed for this slot." };
    return { status: "available" };
  };

  const header = (
    <AppBar
      title="Select Slots"
      subtitle={turf ? `${turf.name} · ${sport || turf.sports[0]}` : "Choose a date and fixed time slot"}
      onBack={goBack}
    />
  );

  // A picker without its turf parameter can never load anything; the guard is
  // derived at render instead of being written from the load effect.
  if (!turfId) {
    return (
      <AnimatedScreen scroll padded header={header}>
        <ErrorState
          message="Choose a turf before viewing its slots."
          onRetry={goBack}
          retryLabel="Go back"
        />
      </AnimatedScreen>
    );
  }

  return (
    <AnimatedScreen
      scroll
      padded
      header={header}
      refreshControl={refreshControl}
      footer={
        <View style={{ gap: spacing.sm }}>
          <Text
            style={[
              typography.bodySm,
              { color: selectedSlot ? colors.onSurface : colors.onSurfaceMuted },
            ]}
          >
            {selectedSlot
              ? `${formatDateLong(selectedDate)} · ${slotRange(selectedSlot.startTime, selectedSlot.endTime)}`
              : "Select a time slot to continue"}
          </Text>
          <AppButton
            label={isGuest ? "Sign in to book" : "Continue"}
            iconRight="arrow-forward"
            disabled={!selectedSlot || closedDay || loading || !!error || !dates.includes(selectedDate) || !!selectionProblem}
            onPress={() => {
              if (!selectedSlot || !turfId) return;
              if (selectionProblem) {
                setError(selectionProblem);
                return;
              }
              if (isGuest) {
                setGuestPrompt(true);
                return;
              }
              router.push({
                pathname: "/booking/summary",
                params: {
                  turfId,
                  sport: sport || turf?.sports[0] || "",
                  date: selectedDate,
                  slotId: selectedSlot.id,
                },
              });
            }}
          />
        </View>
      }
    >
      <View style={{ paddingTop: spacing.lg }}>
        {guestError ? <Banner tone="error" message={guestError} /> : null}
        {selectionProblem && !error ? <Banner tone="error" message={selectionProblem} /> : null}
        {turf ? (
          <FadeSlideIn offset={8}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.md,
                padding: spacing.md,
                backgroundColor: colors.surface,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: colors.outlineVariant,
              }}
            >
              <Image
                source={getTurfPhoto(turf)}
                style={{ width: 54, height: 54, borderRadius: radius.md }}
                resizeMode="cover"
                accessible={false}
              />
              <View style={{ flex: 1 }}>
                <Text style={[typography.titleMd, { color: colors.onSurface }]}>{turf.name}</Text>
                <Text
                  style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]}
                  numberOfLines={1}
                >
                  {sport || turf.sports[0]} · 1 hour · Free
                </Text>
              </View>
              <Ionicons name="football-outline" size={19} color={colors.primaryAccent} />
            </View>
          </FadeSlideIn>
        ) : null}

        <FadeSlideIn delay={70} offset={8} style={{ marginTop: spacing.xl }}>
          <SectionHeader title="Choose Date" caption={windowDays ? `Book up to ${windowDays} days ahead` : "Today only"} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.xs }}
          >
            {dates.map((date) => {
              const isSelected = date === selectedDate;
              const dateWeekday = kolkataWeekday(date);
              const isClosed = !!turf && (!turf.enabled || !turf.openDays.includes(dateWeekday));
              const isToday = date === getTodayKolkata();
              return (
                <Pressable
                  key={date}
                  onPress={() => setSelectedDate(date)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${formatDateLong(date)}${isClosed ? ", turf closed" : ""}`}
                  style={({ pressed }) => ({
                    width: 68,
                    alignItems: "center",
                    paddingVertical: spacing.md,
                    borderRadius: radius.lg,
                    borderWidth: isSelected ? 2 : 1,
                    borderColor: isSelected ? colors.primary : colors.outlineVariant,
                    backgroundColor: isSelected ? colors.primary : pressed ? colors.surfaceContainerLow : colors.surface,
                    opacity: isClosed ? 0.5 : 1,
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                  })}
                >
                  <Text
                    style={[
                      typography.fine,
                      {
                        fontSize: 9.5,
                        letterSpacing: 0.4,
                        color: isSelected ? colors.onPrimaryMuted : colors.onSurfaceMuted,
                        fontWeight: "600",
                      },
                    ]}
                  >
                    {isToday ? "TODAY" : formatWeekday(date).toUpperCase()}
                  </Text>
                  <Text
                    style={[
                      typography.headlineMd,
                      { color: isSelected ? colors.onPrimary : colors.onSurface, marginTop: 1 },
                    ]}
                  >
                    {formatDayNumber(date)}
                  </Text>
                  <Text
                    style={[
                      typography.fine,
                      {
                        fontSize: 9.5,
                        color: isSelected
                          ? colors.shimmer
                          : isClosed
                            ? colors.onSurfaceDisabled
                            : colors.onSurfaceMuted,
                      },
                    ]}
                  >
                    {isClosed ? "Closed" : formatMonth(date)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </FadeSlideIn>

        <View style={{ marginTop: spacing.xl }}>
          <SectionHeader title="Available Time Slots" caption="Fixed one-hour slots" />
          {loading ? (
            <View style={{ gap: spacing.sm }}>
              {[0, 1, 2, 3].map((key) => (
                <Skeleton key={key} height={62} style={{ borderRadius: radius.lg }} />
              ))}
            </View>
          ) : error && slots.length === 0 ? (
            <ErrorState message={error} onRetry={() => void refresh()} />
          ) : closedDay ? (
            <Banner
              tone="warning"
              message={
                wholeDayBlock
                  ? `Turf closed: ${wholeDayBlock.reason}`
                  : "This turf is closed on the selected day."
              }
            />
          ) : slots.length === 0 ? (
            <EmptyState
              icon="time-outline"
              title="No slots for this date"
              body={windowDays ? "Try another date." : "Check again tomorrow."}
            />
          ) : (
            <View style={{ gap: spacing.sm }}>
              {slots.map((slot, index) => {
                const { status, reason } = slotState(slot);
                return (
                  <SlotCard
                    key={slot.id}
                    startTime={slot.startTime}
                    endTime={slot.endTime}
                    status={status}
                    reason={reason}
                    selected={selectedSlot?.id === slot.id}
                    index={index}
                    onPress={() => {
                      setSelectedSlot(slot);
                      setError("");
                    }}
                  />
                );
              })}
            </View>
          )}
        </View>

        {error && !loading && slots.length > 0 ? (
          <Pressable
            onPress={() => void refresh()}
            accessibilityRole="button"
            accessibilityLabel={`${error} Tap to retry.`}
            style={{ marginTop: spacing.md }}
          >
            <Banner tone="error" message={`${error} Tap to retry.`} />
          </Pressable>
        ) : null}
      </View>

      <GuestPrompt
        visible={guestPrompt}
        onContinue={() => setGuestPrompt(false)}
        onSignIn={() => {
          setGuestPrompt(false);
          setGuestError("");
          void endGuest()
            .then(() => router.replace("/(auth)/login"))
            .catch((e: unknown) => setGuestError(e instanceof Error ? e.message : "Could not leave guest mode."));
        }}
      />
    </AnimatedScreen>
  );
}
