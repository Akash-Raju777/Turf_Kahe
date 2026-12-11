import { useCallback, useEffect, useRef, useState } from "react";
import {
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Reanimated, { Easing, interpolateColor, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { Turf } from "@/src/types";
import { useSession } from "@/src/auth/session";
import { amenityRank } from "@/src/config";
import { colors, radius, spacing, typography } from "@/src/theme";
import {
  AnimatedScreen,
  AppBar,
  AppButton,
  Banner,
  Bullet,
  Card,
  PressableScale,
  REANIMATED_EASE_OUT,
  ErrorState,
  FadeSlideIn,
  Pill,
  SectionHeader,
  getTurfGallery,
  usePullToRefresh,
  useReducedMotion,
  WEEKDAY_LABELS,
} from "@/src/ui";

/**
 * One paging dot. The active dot stretches into a pill and warms to green
 * instead of snapping between two static shapes.
 */
function GalleryDot({ active }: { active: boolean }) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    progress.value = reduced
      ? active
        ? 1
        : 0
      : withTiming(active ? 1 : 0, { duration: 280, easing: REANIMATED_EASE_OUT });
  }, [active, progress, reduced]);

  const style = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      width: 6 + p * 12,
      backgroundColor: interpolateColor(p, [0, 1], [colors.outlineVariant, colors.primary]),
    };
  });

  return <Reanimated.View style={[{ height: 6, borderRadius: 3 }, style]} />;
}

export default function TurfDetails() {
  const router = useRouter();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  };
  const { state } = useSession();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { width } = useWindowDimensions();
  const [turf, setTurf] = useState<Turf | null>(null);
  const [selectedSport, setSelectedSport] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [galleryIndex, setGalleryIndex] = useState(0);
  // A response that arrives after the screen closed, or after a newer id was
  // chosen, must never overwrite fresher data.
  const requestIdRef = useRef(0);
  const activeRef = useRef(true);

  /** The one loader: first load, retry and pull-to-refresh all call this. */
  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const isCurrent = () => activeRef.current && requestIdRef.current === requestId;
    if (!id) {
      setError("Choose a turf before viewing its details.");
      setLoading(false);
      return;
    }
    try {
      const item = await getApi().getTurf(id);
      if (!isCurrent()) return;
      setTurf(item);
      // A refresh keeps the sport the user picked while it still exists.
      setSelectedSport((previous) =>
        item?.sports.includes(previous) ? previous : item?.sports[0] ?? ""
      );
      setError("");
    } catch (e) {
      if (isCurrent()) setError(e instanceof Error ? e.message : "Could not load this turf.");
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [id]);

  // The skeleton shows for the first load (or a new id) only — a pull-to-
  // refresh calls `load` directly and never flips `loading`. The reset runs
  // during render (not in an effect) so the first paint with a new id already
  // shows the skeleton.
  const [prevId, setPrevId] = useState(id);
  if (id !== prevId) {
    setPrevId(id);
    setLoading(true);
  }

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      void load();
    }, [id, load])
  );

  useEffect(() => () => {
    activeRef.current = false;
  }, []);

  const { refresh, refreshControl } = usePullToRefresh(load);

  if (state.status === "loading") return null;
  // Guests may browse turf details, sports, amenities and photos.
  if (
    state.status === "error" ||
    state.status === "unauthenticated" ||
    (state.status === "authenticated" && state.session.user.role === "admin")
  ) {
    return <Redirect href="/(auth)/login" />;
  }

  // A details page without its id can never load anything; the guard is
  // derived at render instead of being written from the load effect.
  if (!id) {
    return (
      <AnimatedScreen
        header={<AppBar title="Turf Details" onBack={goBack} />}
        refreshControl={refreshControl}
      >
        <ErrorState
          title="Turf unavailable"
          message="Choose a turf before viewing its details."
          onRetry={goBack}
          retryLabel="Go back"
        />
      </AnimatedScreen>
    );
  }

  if (loading) {
    return (
      <AnimatedScreen header={<AppBar title="Turf Details" onBack={goBack} />}>
        <View style={{ gap: spacing.md, paddingTop: spacing.lg }}>
          <FadeSlideIn scaleFrom={0.98}>
            <View
              style={{ height: 224, borderRadius: radius.xxl, backgroundColor: colors.surfaceContainer }}
            />
          </FadeSlideIn>
          <FadeSlideIn delay={80} offset={8}>
            <View style={{ height: 20, width: "45%", borderRadius: 8, backgroundColor: colors.surfaceContainerHigh }} />
          </FadeSlideIn>
          <FadeSlideIn delay={140} offset={8}>
            <View style={{ height: 14, width: "75%", borderRadius: 8, backgroundColor: colors.surfaceContainerHigh }} />
          </FadeSlideIn>
        </View>
      </AnimatedScreen>
    );
  }

  if (!turf) {
    return (
      <AnimatedScreen
        header={<AppBar title="Turf Details" onBack={goBack} />}
        refreshControl={refreshControl}
      >
        <ErrorState
          title="Turf unavailable"
          message={error || "This turf could not be found."}
          onRetry={id ? () => void refresh() : goBack}
          retryLabel={id ? undefined : "Go back"}
        />
      </AnimatedScreen>
    );
  }

  const gallery = getTurfGallery(turf);
  // Always shown in the canonical order, whatever order the admin saved.
  const amenities = [...(turf.amenities ?? [])].sort((a, b) => amenityRank(a) - amenityRank(b));
  const imageWidth = width - spacing.page * 2;
  const openDays = WEEKDAY_LABELS.map((label, index) => ({ label, open: turf.openDays.includes(index) }));
  const allWeekOpen = openDays.every((day) => day.open);
  const canBook = turf.enabled && selectedSport.length > 0;

  const onGalleryScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / imageWidth);
    setGalleryIndex(Math.max(0, Math.min(gallery.length - 1, next)));
  };

  return (
    <AnimatedScreen
      padded
      header={<AppBar title="Turf Details" onBack={goBack} />}
      refreshControl={refreshControl}
      footer={
        <AppButton
          label={turf.enabled ? "Book this turf" : "Turf closed"}
          iconRight={turf.enabled ? "arrow-forward" : undefined}
          disabled={!canBook}
          onPress={() =>
            router.push({
              pathname: "/booking/slot-picker",
              params: { turfId: turf.id, sport: selectedSport },
            })
          }
        />
      }
    >
      <View style={{ paddingTop: spacing.lg }}>
        {error ? (
          <Pressable
            onPress={() => void refresh()}
            accessibilityRole="button"
            accessibilityLabel={`${error} Tap to retry.`}
            style={{ marginBottom: spacing.md }}
          >
            <Banner tone="error" message={`${error} Tap to retry.`} />
          </Pressable>
        ) : null}
        <FadeSlideIn scaleFrom={0.97} duration={480}>
          <View
            style={{ borderRadius: radius.xxl, overflow: "hidden", backgroundColor: colors.surfaceContainer }}
          >
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={onGalleryScroll}
              scrollEventThrottle={16}
            >
              {gallery.map((photo, index) => (
                <Image
                  key={index}
                  source={photo}
                  style={{ width: imageWidth, height: 240 }}
                  resizeMode="cover"
                  accessibilityLabel={`${turf.name} photo ${index + 1} of ${gallery.length}`}
                />
              ))}
            </ScrollView>
            {gallery.length > 1 ? (
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: spacing.md,
                  flexDirection: "row",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                {gallery.map((_, index) => (
                  <GalleryDot key={index} active={index === galleryIndex} />
                ))}
              </View>
            ) : null}
          </View>
        </FadeSlideIn>

        <FadeSlideIn delay={100} offset={10}>
          <View style={{ marginTop: spacing.lg }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <Text style={[typography.headlineMd, { color: colors.onSurface, flex: 1 }]}>{turf.name}</Text>
              <Pill label={turf.enabled ? "Open" : "Closed"} tone={turf.enabled ? "success" : "neutral"} />
            </View>
            <Text
              style={[typography.bodyMd, { color: colors.onSurfaceMuted, marginTop: spacing.xs, lineHeight: 21 }]}
            >
              {turf.description || "Campus turf facility"}
            </Text>
            <Text style={[typography.labelSm, { color: colors.primary, marginTop: spacing.sm }]}>
              No booking fee
            </Text>
          </View>
        </FadeSlideIn>

        <FadeSlideIn delay={160} offset={10} style={{ marginTop: spacing.xxl }}>
          <Text style={[typography.titleLg, { color: colors.onSurface, marginBottom: spacing.md }]}>Choose Your Sport</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {turf.sports.map((sport) => {
              const selected = selectedSport === sport;
              return (
                <Pressable
                  key={sport}
                  onPress={() => setSelectedSport(sport)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={sport}
                  style={({ pressed }) => ({
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: spacing.md,
                    paddingVertical: 10,
                    borderRadius: radius.full,
                    borderWidth: 1.5,
                    borderColor: selected ? colors.primary : colors.outlineVariant,
                    backgroundColor: selected ? colors.primary : colors.surface,
                    opacity: pressed ? 0.85 : 1,
                  })}
                >
                  <Ionicons
                    name={selected ? "checkmark-circle" : "ellipse-outline"}
                    size={16}
                    color={selected ? colors.onPrimary : colors.outline}
                  />
                  <Text
                    style={[
                      typography.labelMd,
                      { color: selected ? colors.onPrimary : colors.onSurfaceVariant },
                    ]}
                  >
                    {sport}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </FadeSlideIn>

        {amenities.length > 0 ? (
          <FadeSlideIn delay={210} offset={10} style={{ marginTop: spacing.xxl }}>
            <Text style={[typography.titleLg, { color: colors.onSurface, marginBottom: spacing.sm }]}>Facilities</Text>
            <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted, lineHeight: 21 }]}>
              {amenities.map((a) => a.charAt(0).toUpperCase() + a.slice(1)).join(" · ")}
            </Text>
          </FadeSlideIn>
        ) : null}

        <FadeSlideIn delay={260} offset={10} style={{ marginTop: spacing.xxl }}>
          <SectionHeader
            title="Open Days"
            caption={allWeekOpen ? "Open all week" : "Check closed days below"}
          />
          <View style={{ flexDirection: "row", gap: 5 }}>
            {openDays.map((day) => (
              <View
                key={day.label}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: spacing.sm,
                  borderRadius: radius.md,
                  backgroundColor: day.open ? colors.surfaceContainer : colors.surfaceContainerHigh,
                }}
              >
                <Text
                  style={[
                    typography.fine,
                    {
                      color: day.open ? colors.primary : colors.onSurfaceDisabled,
                      fontWeight: "600",
                      fontSize: 10,
                    },
                  ]}
                >
                  {day.label}
                </Text>
                <View
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 3,
                    marginTop: 4,
                    backgroundColor: day.open ? colors.primaryAccent : colors.outline,
                  }}
                />
              </View>
            ))}
          </View>
          <Text style={[typography.fine, { color: colors.onSurfaceMuted, marginTop: spacing.sm }]}>
            Fixed hourly slots · 1 hour each
          </Text>
        </FadeSlideIn>

        <FadeSlideIn delay={300} offset={10} style={{ marginTop: spacing.xxl }}>
          <Card tone="mint" flat>
            <Text style={[typography.titleMd, { color: colors.primary, marginBottom: spacing.xs }]}>
              Good to know
            </Text>
            <Bullet>Booking is completely free for verified KAHE students.</Bullet>
            <Bullet>One fixed hourly slot per booking, one booking per student per day.</Bullet>
            <Bullet>You can cancel confirmed bookings at any time.</Bullet>
          </Card>
        </FadeSlideIn>
      </View>
    </AnimatedScreen>
  );
}
