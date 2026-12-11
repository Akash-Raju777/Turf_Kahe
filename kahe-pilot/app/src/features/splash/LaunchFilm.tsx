import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from "react-native-svg";
import { colors } from "@/src/theme";
import {
  LAUNCH_APPEAR,
  LAUNCH_LAND,
  LAUNCH_SHRINK_END,
  LAUNCH_SHRINK_START,
  LAUNCH_SWAP_END,
  LAUNCH_SWAP_START,
  easeOutCubic,
  heightAt,
  ramp,
} from "./film";

export type LaunchTarget = { x: number; y: number; w: number; h: number };

export type LaunchFilmProps = {
  clock: SharedValue<number>;
  /** Window box of the pitch. The ball lands on its centre spot. */
  target: LaunchTarget;
  heroSize: number;
  pitchBallSize: number;
  screenWidth: number;
  screenHeight: number;
};

/**
 * The launch film, drawn on top of the Get Started page.
 *
 * It is transparent, so the page's own green, glow and brand lockup stay in
 * place under it. The ball lands on the exact centre spot the resting ball of
 * the pitch sits on, the pitch rises out of that point, and the big ball shrinks
 * into the small one — so the ball never fades away: it becomes the page.
 *
 * Cost: every layer is a flat view with a transform and an opacity. No layout,
 * no scale on a big vector tree, and no full-screen rasterised gradient, which
 * is what keeps the film at frame rate on ordinary Android hardware.
 */
export function LaunchFilm({ clock, target, heroSize, pitchBallSize, screenWidth, screenHeight }: LaunchFilmProps) {
  const centerX = target.x + target.w / 2;
  const restY = target.y + target.h * 0.5;

  const dropHeight = Math.round(screenHeight * 0.2);
  const hop1 = Math.round(screenHeight * 0.062);
  const hop2 = Math.round(screenHeight * 0.022);
  const hop3 = Math.round(screenHeight * 0.007);

  // Kept close to the ball: the shadow and the glow of the surface belong to the
  // ball, and a small layer means a cheap frame.
  const bloomSide = Math.round(Math.min(screenWidth, screenHeight) * 1.02);
  const ringSide = Math.round(Math.min(screenWidth, screenHeight) * 0.58);
  const shadowWidth = Math.round(heroSize * 1.15);
  const poolWidth = Math.round(heroSize * 1.9);
  const poolHeight = Math.round(heroSize * 0.62);
  const rippleSize = Math.round(heroSize * 2.4);
  const tailWidth = Math.round(heroSize * 0.3);
  const tailHeight = Math.round(heroSize * 0.4);
  const lineWidth = Math.round(screenWidth * 0.8);

  const glowStyle = useAnimatedStyle(() => {
    const t = clock.value;
    const light = ramp(t, LAUNCH_APPEAR - 220, LAUNCH_APPEAR + 760);
    const hit = ramp(t, LAUNCH_LAND - 80, LAUNCH_LAND);
    const handback = ramp(t, LAUNCH_LAND, LAUNCH_LAND + 800);
    const pulse = hit * (1 - handback);
    return {
      opacity: (light * 0.9 + pulse * 0.1) * (1 - ramp(t, LAUNCH_SWAP_START, LAUNCH_SWAP_END)),
      transform: [{ scale: 0.94 + light * 0.04 + pulse * 0.08 }],
    };
  });

  const ringStyle = useAnimatedStyle(() => {
    const t = clock.value;
    const r = ramp(t, LAUNCH_APPEAR - 260, LAUNCH_APPEAR + 900);
    return {
      opacity: r * 0.13 * (1 - ramp(t, LAUNCH_SWAP_START, LAUNCH_SWAP_END)),
      transform: [{ scale: 0.94 + r * 0.06 }],
    };
  });

  const ballStyle = useAnimatedStyle(() => {
    'worklet';
    const t = clock.value;
    const appear = ramp(t, LAUNCH_APPEAR, LAUNCH_APPEAR + 320);
    // Smoother entrance with better easing
    const smoothAppear = appear * appear * (3 - 2 * appear);
    const head = 0.44 + 0.06 * easeOutCubic(smoothAppear);
    const spread = easeOutCubic(ramp(t, LAUNCH_LAND - 40, LAUNCH_LAND + 420));
    const shrink = easeOutCubic(ramp(t, LAUNCH_SHRINK_START, LAUNCH_SHRINK_END));
    const finalScale = pitchBallSize / heroSize;
    const size = (head + (1 - head) * spread) * (1 - (1 - finalScale) * shrink);

    const h = heightAt(t, dropHeight, hop1, hop2, hop3);
    const v =
      (heightAt(t + 8, dropHeight, hop1, hop2, hop3) - heightAt(t - 8, dropHeight, hop1, hop2, hop3)) / 16;
    const near = 1 - Math.min(1, h / (heroSize * 0.2));
    const speed = Math.min(1, Math.abs(v) / 0.9);
    // Reduced squash for cleaner look
    const squash = near * speed * (1 - shrink);
    const sy = 1 - squash * 0.13;
    const sx = 1 + squash * 0.09;

    // Smoother swap transition to avoid flicker
    const swap = ramp(t, LAUNCH_SWAP_START, LAUNCH_SWAP_END);
    const smoothSwap = swap * swap * (3 - 2 * swap);

    return {
      opacity: smoothAppear * (1 - smoothSwap),
      transform: [
        { translateY: (heroSize * (1 - size * sy)) / 2 - h },
        { scaleX: size * sx },
        { scaleY: size * sy },
      ],
    };
  });

  const tailStyle = useAnimatedStyle(() => {
    const t = clock.value;
    const appear = ramp(t, LAUNCH_APPEAR, LAUNCH_APPEAR + 260);
    const gone = ramp(t, LAUNCH_LAND - 20, LAUNCH_LAND + 300);
    const s = 1 - gone;
    return {
      opacity: appear * (1 - gone * gone),
      transform: [{ translateY: (tailHeight * (1 - s)) / 2 }, { scaleY: s }],
    };
  });

  const seamStyle = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, LAUNCH_LAND + 140, LAUNCH_LAND + 560),
  }));

  const shadowStyle = useAnimatedStyle(() => {
    'worklet';
    const t = clock.value;
    const h = heightAt(t, dropHeight, hop1, hop2, hop3);
    const spread = easeOutCubic(ramp(t, LAUNCH_LAND - 40, LAUNCH_LAND + 420));
    const above = Math.min(1, h / dropHeight);
    // Smoother shadow with better opacity curve
    const smoothSpread = spread * spread * (3 - 2 * spread);
    return {
      opacity: (0.16 + 0.14 * smoothSpread) * (1 - above * 0.65) * (1 - ramp(t, LAUNCH_SHRINK_START, LAUNCH_SHRINK_END)),
      transform: [{ scaleX: (0.58 + 0.42 * smoothSpread) * (1 - above * 0.22) }],
    };
  });

  const lineStyle = useAnimatedStyle(() => {
    const t = clock.value;
    const draw = easeOutCubic(ramp(t, LAUNCH_LAND - 30, LAUNCH_LAND + 640));
    return {
      opacity: 0.2 * draw * (1 - ramp(t, LAUNCH_SHRINK_START, LAUNCH_SWAP_END)),
      transform: [{ scaleX: 0.06 + draw * 0.94 }],
    };
  });

  const poolStyle = useAnimatedStyle(() => {
    const t = clock.value;
    const a = easeOutCubic(ramp(t, LAUNCH_LAND - 30, LAUNCH_LAND + 620));
    return {
      opacity: a * 0.5 * (1 - ramp(t, LAUNCH_LAND + 520, LAUNCH_LAND + 1280)),
      transform: [{ scale: 0.55 + a * 0.45 }],
    };
  });

  const rippleStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (clock.value - LAUNCH_LAND) / 760));
    return { opacity: p <= 0 || p >= 1 ? 0 : (1 - p) * 0.3, transform: [{ scale: 0.4 + p * 1.6 }] };
  });

  const rippleFarStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (clock.value - LAUNCH_LAND - 150) / 820));
    return { opacity: p <= 0 || p >= 1 ? 0 : (1 - p) * 0.18, transform: [{ scale: 0.35 + p * 1.35 }] };
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.layer,
          { width: bloomSide, height: bloomSide, left: centerX - bloomSide / 2, top: restY - bloomSide / 2 },
          glowStyle,
        ]}
      >
        <Svg width={bloomSide} height={bloomSide}>
          <Defs>
            <RadialGradient id="launchGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={colors.onPrimary} stopOpacity={0.18} />
              <Stop offset="0.46" stopColor={colors.onPrimary} stopOpacity={0.06} />
              <Stop offset="1" stopColor={colors.onPrimary} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={bloomSide / 2} cy={bloomSide / 2} r={bloomSide / 2} fill="url(#launchGlow)" />
        </Svg>
      </Animated.View>

      <Animated.View
        style={[styles.layer, { width: ringSide, height: ringSide, left: centerX - ringSide / 2, top: restY - ringSide / 2 }, ringStyle]}
      >
        <Svg width={ringSide} height={ringSide} viewBox="0 0 100 100">
          <Circle cx="50" cy="50" r="48" stroke={colors.onPrimary} strokeOpacity={0.9} strokeWidth={0.22} fill="none" />
          <Circle cx="50" cy="50" r="34" stroke={colors.onPrimary} strokeOpacity={0.5} strokeWidth={0.2} fill="none" />
        </Svg>
      </Animated.View>

      {/* The pool of light the ball lands in. */}
      <Animated.View
        style={[
          styles.layer,
          { width: poolWidth, height: poolHeight, left: centerX - poolWidth / 2, top: restY - poolHeight / 2 },
          poolStyle,
        ]}
      >
        <Svg width={poolWidth} height={poolHeight}>
          <Defs>
            <RadialGradient id="launchPool" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={colors.onPrimary} stopOpacity={0.26} />
              <Stop offset="0.6" stopColor={colors.onPrimary} stopOpacity={0.09} />
              <Stop offset="1" stopColor={colors.onPrimary} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={poolWidth / 2} cy={poolHeight / 2} rx={poolWidth / 2} ry={poolHeight / 2} fill="url(#launchPool)" />
        </Svg>
      </Animated.View>

      {/* Hairline ripples. */}
      <Animated.View
        style={[
          styles.ripple,
          { width: rippleSize, height: rippleSize * 0.52, left: centerX - rippleSize / 2, top: restY - rippleSize * 0.26 },
          rippleStyle,
        ]}
      />
      <Animated.View
        style={[
          styles.ripple,
          { width: rippleSize, height: rippleSize * 0.52, left: centerX - rippleSize / 2, top: restY - rippleSize * 0.26 },
          rippleFarStyle,
        ]}
      />

      {/* The grass line, which the pitch then rises from. */}
      <Animated.View
        style={[styles.grassLine, { width: lineWidth, left: centerX - lineWidth / 2, top: restY }, lineStyle]}
      />

      {/* Ground shadow. */}
      <Animated.View
        style={[
          styles.shadow,
          {
            width: shadowWidth,
            height: Math.round(heroSize * 0.2),
            left: centerX - shadowWidth / 2,
            top: restY - Math.round(heroSize * 0.1),
            borderRadius: heroSize,
          },
          shadowStyle,
        ]}
      />

      {/* The drop, then the big football, then the ball of the pitch. */}
      <Animated.View
        style={[
          { position: "absolute", width: heroSize, height: heroSize, left: centerX - heroSize / 2, top: restY - heroSize / 2 },
          ballStyle,
        ]}
      >
        <Animated.View
          style={[
            { position: "absolute", left: (heroSize - tailWidth) / 2, width: tailWidth, height: tailHeight, bottom: heroSize * 0.8 },
            tailStyle,
          ]}
        >
          <Svg width={tailWidth} height={tailHeight} viewBox="0 0 30 40">
            <Path
              d="M15 0 C 21 11 27 20 27 28 C 27 35 21.6 40 15 40 C 8.4 40 3 35 3 28 C 3 20 9 11 15 0 Z"
              fill={colors.onPrimary}
            />
          </Svg>
        </Animated.View>

        <Svg width={heroSize} height={heroSize} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="launchBall" cx="34%" cy="26%" r="82%">
              <Stop offset="0" stopColor={colors.onPrimary} />
              <Stop offset="0.68" stopColor={colors.surface} />
              <Stop offset="1" stopColor={colors.surfaceContainerHigh} />
            </RadialGradient>
          </Defs>
          <Circle cx="50" cy="50" r="48.6" fill="url(#launchBall)" stroke={colors.surfaceContainerHigh} strokeWidth={2.4} />
        </Svg>

        <Animated.View style={[StyleSheet.absoluteFill, seamStyle]}>
          <Svg width={heroSize} height={heroSize} viewBox="0 0 100 100">
            <Path d="M20 17 Q 65 50 20 83" stroke={colors.primaryDeep} strokeOpacity={0.22} strokeWidth={3.4} fill="none" />
            <Path d="M80 17 Q 35 50 80 83" stroke={colors.primaryDeep} strokeOpacity={0.22} strokeWidth={3.4} fill="none" />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: "absolute" },
  ripple: { position: "absolute", borderRadius: 999, borderWidth: 1, borderColor: colors.onPrimary },
  grassLine: { position: "absolute", height: StyleSheet.hairlineWidth, backgroundColor: colors.onPrimary },
  shadow: { position: "absolute", backgroundColor: colors.primaryDeep },
});
