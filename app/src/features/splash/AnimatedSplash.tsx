/**
 * Animated launch splash — the KAHE brand reveal.
 *
 * Renders the white lockup on the green brand field, then hands over to a white
 * circular reveal that carries the green lockup through to the destination.
 * The staged timeline itself lives in `./timeline`; the lockup geometry in
 * `./Lockup`. This file owns only lifecycle: native-splash hand-off, the
 * reduced-motion query, and the single completion callback.
 *
 * Reduced motion replaces the whole sequence with a ~0.6s cross-fade. JS timers
 * never stage the animation — only two safety nets (native splash release) so
 * the user can never be stuck on a splash screen.
 */
import { useCallback, useEffect, useRef } from "react";
import {
  AccessibilityInfo,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import * as SplashScreen from "expo-splash-screen";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { colors } from "@/src/theme";
import { EMBLEM_END, LOGO_ASPECT, logoGreen, logoWhite } from "./logo";
import { Lockup } from "./Lockup";
import { startSplashTimeline } from "./timeline";

export type AnimatedSplashProps = {
  /** Fired once, on the JS thread, when the timeline finishes. */
  onDone: () => void;
};

export function AnimatedSplash({ onDone }: AnimatedSplashProps) {
  const { width, height } = useWindowDimensions();

  const logoWidth = Math.min(width * 0.62, 268);
  const fullHeight = logoWidth * LOGO_ASPECT;
  const emblemHeight = fullHeight * EMBLEM_END;
  /** Distance the lockup sits below centre so the emblem alone is centred. */
  const centerOffset = (fullHeight - emblemHeight) / 2;
  /** Circle diameter that covers the viewport diagonal with room to spare. */
  const side = Math.ceil(Math.hypot(width, height) * 1.1);

  const emblemScale = useSharedValue(0.6);
  const emblemOpacity = useSharedValue(0);
  const lockupY = useSharedValue(centerOffset);
  const wordOpacity = useSharedValue(0);
  const reveal = useSharedValue(0);
  const circle = useSharedValue(0);
  const whiteOpacity = useSharedValue(1);
  const greenOpacity = useSharedValue(0);
  const whiteBackdrop = useSharedValue(0);
  const done = useSharedValue(0);

  const onDoneRef = useRef(onDone);
  const startedRef = useRef(false);
  const hiddenRef = useRef(false);
  const aliveRef = useRef(true);

  const hideNativeSplash = useCallback(() => {
    if (hiddenRef.current) return;
    hiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  // Keep the latest callback without re-running the timeline.
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // The whole timeline lives in one mount effect so every shared-value mutation
  // happens in a stable scope, exactly once.
  useEffect(() => {
    aliveRef.current = true;
    let fallback: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      if (aliveRef.current) onDoneRef.current();
    };

    const start = (reduced: boolean) => {
      if (startedRef.current) return;
      startedRef.current = true;
      startSplashTimeline(
        { emblemScale, emblemOpacity, lockupY, wordOpacity, reveal, circle, whiteOpacity, greenOpacity, whiteBackdrop, done },
        reduced,
        finish
      );
    };

    // AccessibilityInfo is the source of truth for reduced motion; the timeout
    // is a one-shot fallback so the splash never stalls if the query hangs.
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (!aliveRef.current) return;
        if (fallback) clearTimeout(fallback);
        start(reduced === true);
      });

    fallback = setTimeout(() => start(false), 500);

    return () => {
      aliveRef.current = false;
      if (fallback) clearTimeout(fallback);
      cancelAnimation(done);
      cancelAnimation(circle);
      cancelAnimation(emblemScale);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- shared values are stable across renders
  }, []);

  // Hide the native splash only once the first frame is laid out, so the green
  // background is already on screen and the handover cannot flash.
  const onLayout = useCallback(() => {
    requestAnimationFrame(hideNativeSplash);
  }, [hideNativeSplash]);

  // Safety net: never leave a user staring at the native splash.
  useEffect(() => {
    const timer = setTimeout(hideNativeSplash, 1200);
    return () => clearTimeout(timer);
  }, [hideNativeSplash]);

  const circleStyle = useAnimatedStyle(() => ({ transform: [{ scale: circle.value }] }));

  /** Counter-scale keeps the green lockup at its natural size inside the growing circle. */
  const counterScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: circle.value <= 0.001 ? 0 : 1 / circle.value }],
  }));

  const whiteLockupStyle = useAnimatedStyle(() => ({ opacity: whiteOpacity.value }));
  const greenLockupStyle = useAnimatedStyle(() => ({ opacity: greenOpacity.value }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: whiteBackdrop.value }));
  const lockupOffsetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: lockupY.value }] }));

  return (
    <View style={styles.root} onLayout={onLayout} accessibilityLabel="Karpagam Academy of Higher Education">
      {/* Reduced-motion only: the white end state without a circle. */}
      <Animated.View style={[StyleSheet.absoluteFill, styles.whiteBackdrop, backdropStyle]} />

      {/* Green lockup, clipped to the expanding white circle. */}
      <Animated.View
        style={[
          styles.circle,
          { width: side, height: side, left: (width - side) / 2, top: (height - side) / 2 },
          circleStyle,
        ]}
      >
        <Animated.View
          style={[{ width: side, height: side, alignItems: "center", justifyContent: "center" }, counterScaleStyle]}
        >
          <Animated.View style={greenLockupStyle}>
            <Lockup
              source={logoGreen}
              logoWidth={logoWidth}
              animated={false}
              emblemScale={emblemScale}
              emblemOpacity={emblemOpacity}
              wordOpacity={wordOpacity}
              reveal={reveal}
            />
          </Animated.View>
        </Animated.View>
      </Animated.View>

      {/* White lockup on the green field — the brand that fades away. */}
      <View style={styles.center} pointerEvents="none">
        <Animated.View style={lockupOffsetStyle}>
          <Animated.View style={whiteLockupStyle}>
            <Lockup
              source={logoWhite}
              logoWidth={logoWidth}
              animated
              emblemScale={emblemScale}
              emblemOpacity={emblemOpacity}
              wordOpacity={wordOpacity}
              reveal={reveal}
            />
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  whiteBackdrop: {
    backgroundColor: colors.surface,
  },
  center: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  circle: {
    position: "absolute",
    backgroundColor: colors.surface,
    borderRadius: 9999,
    overflow: "hidden",
  },
});
