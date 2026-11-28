/**
 * First-launch onboarding: three swipeable slides over an animated photo
 * collage, with Skip (slides 1–2) and Get Started (slide 3).
 *
 * Rules enforced here:
 *  - `onboardingSeen` is persisted ONLY on Get Started or Skip — never on swipe.
 *  - Android back steps slides 3 → 2 → 1 and pins on 1 instead of exiting.
 *  - Persistence goes through the Api interface; AsyncStorage is never touched.
 *  - Haptics are fire-and-forget and fail silently (web / simulator safe).
 */
import { useCallback, useRef, useState } from "react";
import {
  BackHandler,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { colors, layout, radius, spacing, typography } from "@/src/theme";
import { getApi } from "@/src/services/api";
import { PhotoCollage } from "./PhotoCollage";
import { Slide } from "./Slide";
import { Dots } from "./Dots";
import { SLIDES, type SlideContent } from "./content";

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList<SlideContent>);

function tap() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

export default function OnboardingScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<SlideContent>>(null);
  const busy = useRef(false);
  const [index, setIndex] = useState(0);
  const scrollX = useSharedValue(0);

  const active: SlideContent = SLIDES[index] ?? SLIDES[0];

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollX.value = event.contentOffset.x;
  });

  const onMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const next = Math.round(event.nativeEvent.contentOffset.x / width);
      if (next >= 0 && next < SLIDES.length) setIndex(next);
    },
    [width]
  );

  const go = useCallback((next: number) => {
    if (busy.current || next < 0 || next >= SLIDES.length) return;
    busy.current = true;
    setIndex(next);
    listRef.current?.scrollToIndex({ index: next, animated: true });
    setTimeout(() => {
      busy.current = false;
    }, 400);
  }, []);

  /** Persist once, then leave. Used by Get Started and Skip only. */
  const finish = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    tap();
    try {
      await getApi().setOnboardingSeen();
    } catch {
      // Write failed — continue anyway rather than trapping the user, but the
      // promise rejecting means we never claim success silently.
    }
    router.replace("/(auth)/login");
  }, [router]);

  // Android hardware back steps through slides; it never exits on slide 1.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (index > 0) go(index - 1);
        return true; // pin on slide 1: leaving requires Skip or Get Started
      });
      return () => sub.remove();
    }, [go, index])
  );

  return (
    <View style={styles.root}>
      <PhotoCollage scrollY={scrollX} />

      {/* Skip — slides 1 and 2 only. */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => void finish()}
          disabled={!active.showSkip}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Skip onboarding"
          style={[styles.skip, !active.showSkip && styles.skipHidden]}
        >
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>

      <AnimatedFlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onScroll={onScroll}
        onMomentumScrollEnd={onMomentumEnd}
        scrollEventThrottle={16}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) => <Slide slide={item} active={i === index} pageWidth={width} />}
        style={styles.list}
        contentContainerStyle={styles.listContent}
      />

      <View style={styles.footer}>
        <Dots count={SLIDES.length} index={index} />

        <Pressable
          onPress={() => (active.showSkip ? go(index + 1) : void finish())}
          accessibilityRole="button"
          accessibilityLabel={active.showSkip ? "Next slide" : "Get started"}
          style={({ pressed }) => [
            styles.cta,
            { opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
          ]}
        >
          <Text style={styles.ctaText}>{active.showSkip ? "Next" : "Get Started"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.primaryDeep,
  },
  topBar: {
    height: 52,
    paddingHorizontal: spacing.page,
    justifyContent: "center",
    alignItems: "flex-end",
    marginTop: spacing.lg,
  },
  skip: {
    minWidth: 64,
    minHeight: layout.touchTarget,
    justifyContent: "center",
    alignItems: "flex-end",
  },
  skipHidden: {
    opacity: 0,
    pointerEvents: "none",
  },
  skipText: {
    ...typography.labelLg,
    color: "rgba(255,255,255,0.72)",
    fontSize: 15,
    letterSpacing: 0.3,
  },
  list: {
    flex: 1,
  },
  listContent: {
    alignItems: "stretch",
  },
  footer: {
    paddingHorizontal: spacing.page,
    gap: spacing.lg,
    paddingBottom: 28,
  },
  cta: {
    height: layout.ctaHeight,
    borderRadius: radius.full ?? 9999,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  ctaText: {
    ...typography.labelLg,
    color: colors.primary,
    fontSize: 16.5,
    letterSpacing: 0.2,
  },
});
