import { useCallback, useEffect, useRef } from "react";
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { colors } from "@/src/theme";
import { TurfMark } from "./TurfMark";
import { startSplashTimeline } from "./timeline";

export type AnimatedSplashProps = {
  onDone: () => void;
};

/**
 * Cold-start launch screen.
 *
 * A four-layer reveal, all on the UI thread: a soft radial bloom breathes
 * behind the official Karpagam crest, a hairline draws outward, the wordmark
 * and slogan settle in, and a white disc opens past the screen edge while the
 * lockup crossfades white → green. Nothing rolls, nothing bounces — every
 * phase uses one slow settle curve, so the whole thing reads as a single
 * continuous movement.
 */
export function AnimatedSplash({ onDone }: AnimatedSplashProps) {
  const { width, height } = useWindowDimensions();
  const circleSide = Math.ceil(Math.hypot(width, height) * 1.08);
  const bloomSide = Math.ceil(Math.hypot(width, height));

  const light = useSharedValue(0);
  const breathe = useSharedValue(0);
  const crest = useSharedValue(0);
  const rule = useSharedValue(0);
  const wordmark = useSharedValue(0);
  const slogan = useSharedValue(0);
  const circle = useSharedValue(0);
  const whiteOpacity = useSharedValue(1);
  const greenOpacity = useSharedValue(0);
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

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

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
        { light, breathe, crest, rule, wordmark, slogan, circle, whiteOpacity, greenOpacity, done },
        reduced,
        finish
      );
    };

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
      cancelAnimation(light);
      cancelAnimation(breathe);
      cancelAnimation(crest);
      cancelAnimation(rule);
      cancelAnimation(wordmark);
      cancelAnimation(slogan);
      cancelAnimation(circle);
      cancelAnimation(whiteOpacity);
      cancelAnimation(greenOpacity);
      cancelAnimation(done);
    };
    // Shared values are stable for this mounted timeline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onLayout = useCallback(() => {
    requestAnimationFrame(hideNativeSplash);
  }, [hideNativeSplash]);

  useEffect(() => {
    const timer = setTimeout(hideNativeSplash, 1200);
    return () => clearTimeout(timer);
  }, [hideNativeSplash]);

  const bloomStyle = useAnimatedStyle(() => ({
    opacity: light.value * (0.72 + breathe.value * 0.28),
    transform: [{ scale: 0.86 + light.value * 0.14 + breathe.value * 0.03 }],
  }));
  const circleStyle = useAnimatedStyle(() => ({ transform: [{ scale: circle.value }] }));
  const counterScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: circle.value <= 0.001 ? 0 : 1 / circle.value }],
  }));
  const whiteMarkStyle = useAnimatedStyle(() => ({ opacity: whiteOpacity.value }));
  const greenMarkStyle = useAnimatedStyle(() => ({ opacity: greenOpacity.value }));

  return (
    <View style={styles.root} onLayout={onLayout} accessibilityLabel="KAHE TURF">
      <Animated.View
        pointerEvents="none"
        style={[
          styles.bloom,
          { width: bloomSide, height: bloomSide, left: (width - bloomSide) / 2, top: (height - bloomSide) / 2 },
          bloomStyle,
        ]}
      >
        <Svg width={bloomSide} height={bloomSide}>
          <Defs>
            <RadialGradient id="kaheSplashBloom" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.26} />
              <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0.09} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={bloomSide / 2} cy={bloomSide / 2} r={bloomSide / 2} fill="url(#kaheSplashBloom)" />
        </Svg>
      </Animated.View>

      <Animated.View
        style={[
          styles.circle,
          { width: circleSide, height: circleSide, left: (width - circleSide) / 2, top: (height - circleSide) / 2 },
          circleStyle,
        ]}
      >
        <Animated.View
          style={[
            { width: circleSide, height: circleSide, alignItems: "center", justifyContent: "center" },
            counterScaleStyle,
          ]}
        >
          <Animated.View style={greenMarkStyle}>
            <TurfMark tone="onWhite" animated={false} crest={crest} rule={rule} wordmark={wordmark} slogan={slogan} />
          </Animated.View>
        </Animated.View>
      </Animated.View>

      <View style={styles.center} pointerEvents="none">
        <Animated.View style={whiteMarkStyle}>
          <TurfMark tone="onGreen" animated crest={crest} rule={rule} wordmark={wordmark} slogan={slogan} />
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
  bloom: {
    position: "absolute",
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
