/**
 * Shared motion primitives.
 *
 * Built on React Native's own `Animated` API (no extra dependency): transform
 * and opacity run on the native driver, so entrances and press feedback stay
 * smooth on ordinary Android hardware. Every animation respects the system
 * "remove animations" accessibility setting and is skipped when it is on.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import Reanimated, {
  Easing as ReanimatedEasing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { colors, motion, shadows } from "../theme";

/* -------------------------------------------------------------------------- */
/* Shared curves                                                              */
/* -------------------------------------------------------------------------- */

/**
 * The one entrance curve: ease-out quint. It leaves fast and lands without a
 * single frame of overshoot, which is what makes movement read as "effortless"
 * instead of springy. Every entrance in the app uses it so screens, lists and
 * dialogs all feel like they were animated by the same hand.
 */
const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
export const REANIMATED_EASE_OUT = ReanimatedEasing.bezier(0.22, 1, 0.36, 1);

/** Premium entrance curve with extra smoothness for hero animations. */
const EASE_OUT_PREMIUM = Easing.bezier(0.16, 1, 0.3, 1);
export const REANIMATED_EASE_OUT_PREMIUM = ReanimatedEasing.bezier(0.16, 1, 0.3, 1);

/** Symmetric ease for crossfades and anything that moves out and back. */
const EASE_IN_OUT = ReanimatedEasing.bezier(0.45, 0, 0.55, 1);

/* -------------------------------------------------------------------------- */
/* Reduced motion                                                             */
/* -------------------------------------------------------------------------- */

let cachedReduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then((value) => {
    cachedReduceMotion = value;
  })
  .catch(() => undefined);
AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => {
  cachedReduceMotion = value;
});

/** True when the device asks the app to avoid animation. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(cachedReduceMotion);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) setReduced(value);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}

/**
 * A stable Animated.Value created once on first render.
 *
 * The old idiom `useRef(new Animated.Value(x)).current` reads a ref during
 * render, which react-hooks/refs forbids; lazy state gives the same
 * "created once, stable identity" semantics without touching a ref.
 */
function useAnimatedValue(initial: number): Animated.Value {
  const [value] = useState(() => new Animated.Value(initial));
  return value;
}

/* -------------------------------------------------------------------------- */
/* Entrance                                                                   */
/* -------------------------------------------------------------------------- */

export type FadeSlideInProps = {
  children: ReactNode;
  /** Delay in ms, usually `index * motion.stagger`. */
  delay?: number;
  duration?: number;
  /** Vertical travel in px. Negative moves down from above. */
  offset?: number;
  /** Optional starting scale (1 = no scaling). */
  scaleFrom?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Fades and slides its children in once on mount. Used for staggered lists,
 * cards and section groups so screens assemble instead of appearing at once.
 *
 * Reduced motion (DESIGN_SPEC.md §2.8): no translate, no stagger — the whole
 * group fades in together over `motion.reducedDuration` with a linear curve.
 */
export function FadeSlideIn({
  children,
  delay = 0,
  duration = motion.base,
  offset = 8,
  scaleFrom,
  style,
}: FadeSlideInProps) {
  const reduced = useReducedMotion();
  const progress = useAnimatedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      progress.setValue(0);
      const fade = Animated.timing(progress, {
        toValue: 1,
        duration: motion.reducedDuration,
        easing: Easing.linear,
        useNativeDriver: true,
      });
      fade.start();
      return () => fade.stop();
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: EASE_OUT,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, delay, duration, reduced]);

  return (
    <Animated.View
      style={[
        {
          opacity: progress,
          transform: [
            {
              translateY: reduced
                ? 0
                : progress.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }),
            },
            ...(scaleFrom && !reduced
              ? [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [scaleFrom, 1] }) }]
              : []),
          ],
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Stagger delay for the nth item in a list, capped so long lists still finish
 * quickly.
 */
export function staggerDelay(index: number, step: number = motion.stagger): number {
  return Math.min(index * step, motion.staggerCap);
}

/* -------------------------------------------------------------------------- */
/* Press feedback                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Scale-down press feedback for any Pressable.
 *
 * 120 ms down and up on the `easeOut` curve (DESIGN_SPEC.md §2.8) rather than
 * a spring: a spring overshoots, and overshoot on a press reads as a wobble.
 * Under reduced motion the control simply does not scale.
 */
export function usePressScale(scaleTo: number = motion.pressScale) {
  const reduced = useReducedMotion();
  const scale = useAnimatedValue(1);

  const onPressIn = () => {
    if (reduced) return;
    Animated.timing(scale, {
      toValue: scaleTo,
      duration: motion.pressDuration,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  };

  const onPressOut = () => {
    if (reduced) return;
    Animated.timing(scale, {
      toValue: 1,
      duration: motion.pressDuration,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  };

  return { scale, onPressIn, onPressOut };
}

export type PressableScaleProps = Omit<PressableProps, "style" | "children"> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
};

/** A Pressable that gently shrinks while held. */
export function PressableScale({ children, style, scaleTo, ...rest }: PressableScaleProps) {
  const { scale, onPressIn, onPressOut } = usePressScale(scaleTo);
  return (
    <Pressable
      {...rest}
      onPressIn={(event) => {
        onPressIn();
        rest.onPressIn?.(event);
      }}
      onPressOut={(event) => {
        onPressOut();
        rest.onPressOut?.(event);
      }}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Gentle emphasis for a selected item (slot rows, chips, tabs). */
export function useSelectionPop(selected: boolean, scaleTo = 1.012) {
  const reduced = useReducedMotion();
  const value = useAnimatedValue(1);

  useEffect(() => {
    if (reduced) {
      value.setValue(1);
      return;
    }
    Animated.timing(value, {
      toValue: selected ? scaleTo : 1,
      duration: motion.fast,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [selected, reduced, scaleTo, value]);

  return value;
}

/* -------------------------------------------------------------------------- */
/* Success mark                                                               */
/* -------------------------------------------------------------------------- */

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * Booking success mark: a soft ring blooms outward, the green disc scales in
 * and the checkmark draws itself. No confetti, no looping.
 */
export function SuccessMark({ size = 92 }: { size?: number }) {
  const reduced = useReducedMotion();
  const scale = useAnimatedValue(reduced ? 1 : 0.62);
  const opacity = useAnimatedValue(0);
  const draw = useAnimatedValue(reduced ? 1 : 0);
  const ripple = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      scale.setValue(1);
      opacity.setValue(1);
      draw.setValue(1);
      ripple.value = 1;
      return;
    }
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: motion.base,
        easing: EASE_OUT,
        useNativeDriver: true,
      }),
    ]).start();
    Animated.timing(draw, {
      toValue: 1,
      duration: motion.successCheck,
      delay: motion.fast,
      easing: EASE_OUT,
      useNativeDriver: false,
    }).start();
    ripple.value = withDelay(140, withTiming(1, { duration: 900, easing: REANIMATED_EASE_OUT }));
    return () => cancelAnimation(ripple);
  }, [reduced, scale, opacity, draw, ripple]);

  const rippleStyle = useAnimatedStyle(() => ({
    opacity: (1 - ripple.value) * 0.4,
    transform: [{ scale: 0.82 + ripple.value * 0.88 }],
  }));

  return (
    <Animated.View
      accessible={false}
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
    >
      <Reanimated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: colors.primary,
          },
          rippleStyle,
        ]}
      />
      <Animated.View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.primary,
          alignItems: "center",
          justifyContent: "center",
          opacity,
          transform: [{ scale }],
          ...shadows.md,
        }}
      >
        <Svg width={size * 0.54} height={size * 0.54} viewBox="0 0 32 32">
          <AnimatedPath
            d="M7 17 L13 23 L25 9"
            stroke={colors.onPrimary}
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray={30}
            strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [30, 0] })}
          />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/* -------------------------------------------------------------------------- */
/* Ambient movement                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Very slow one-off "settle" for a hero image. Runs once (never loops) and only
 * touches a native transform, so it costs nothing after it finishes.
 */
export function useHeroDrift(from = 1.06, duration = 9000) {
  const reduced = useReducedMotion();
  const value = useAnimatedValue(reduced ? 1 : from);

  useEffect(() => {
    if (reduced) {
      value.setValue(1);
      return;
    }
    Animated.timing(value, {
      toValue: 1,
      duration,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [duration, reduced, value]);

  return value;
}

/** Gentle opacity pulse used by skeletons while data loads. */
export function useSkeletonPulse() {
  const reduced = useReducedMotion();
  const value = useAnimatedValue(0);

  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, {
          toValue: 1,
          duration: 820,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(value, {
          toValue: 0,
          duration: 820,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, value]);

  return value.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });
}

/** Fade used when content changes in place (tab switch, filter switch). */
export function useContentFade(key: string | number) {
  const reduced = useReducedMotion();
  const value = useAnimatedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      value.setValue(1);
      return;
    }
    value.setValue(0);
    Animated.timing(value, {
      toValue: 1,
      duration: motion.base,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [key, reduced, value]);

  return value;
}

/* -------------------------------------------------------------------------- */
/* Eye candy                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * One soft band of light that crosses its container once on mount, then rests
 * invisible. The band's opacity follows a sine envelope, so the animation can
 * restart without a visible jump — it reads as a single gleam passing over the
 * surface. The parent must clip (a rounded hero card already does).
 */
export function LightSweep({
  delay = 600,
  duration = 1200,
  strength = 0.24,
  bandWidth = 170,
}: {
  delay?: number;
  duration?: number;
  strength?: number;
  bandWidth?: number;
}) {
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      progress.value = 0;
      return;
    }
    progress.value = withDelay(delay, withTiming(1, { duration, easing: EASE_IN_OUT }));
    return () => cancelAnimation(progress);
  }, [delay, duration, progress, reduced]);

  const sweepStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const travel = bandWidth + 120;
    return {
      opacity: p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p),
      transform: [{ translateX: -travel + p * (width + travel * 2) }, { rotate: "12deg" }],
    };
  });

  if (reduced) return null;

  return (
    <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      <Reanimated.View
        style={[
          { position: "absolute", left: 0, top: -120, bottom: -120, width: bandWidth },
          sweepStyle,
        ]}
      >
        <LinearGradient
          colors={[
            "rgba(255,255,255,0)",
            `rgba(255,255,255,${strength})`,
            "rgba(255,255,255,0)",
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ flex: 1 }}
        />
      </Reanimated.View>
    </Reanimated.View>
  );
}

/**
 * A live-status dot: a solid core with a ring that quietly swells away from it
 * and dissolves. Used for "on now" markers; loops on the UI thread and renders
 * as a plain dot when the device asks for reduced motion.
 */
export function PulseDot({
  size = 6,
  color = colors.primaryBright,
  duration = 2000,
}: {
  size?: number;
  color?: string;
  duration?: number;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      progress.value = 0;
      return;
    }
    progress.value = withRepeat(withTiming(1, { duration, easing: EASE_IN_OUT }), -1, false);
    return () => cancelAnimation(progress);
  }, [duration, progress, reduced]);

  const ringStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: Math.sin(Math.PI * p) * 0.6,
      transform: [{ scale: 1 + p * 1.5 }],
    };
  });

  const halo = size * 3;

  return (
    <View
      accessible={false}
      style={{ width: halo, height: halo, alignItems: "center", justifyContent: "center" }}
    >
      <Reanimated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 1.5,
            borderColor: color,
          },
          ringStyle,
        ]}
      />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
    </View>
  );
}
