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
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { colors, motion, shadows } from "../theme";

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
 */
export function FadeSlideIn({
  children,
  delay = 0,
  duration = motion.slow,
  offset = 14,
  scaleFrom,
  style,
}: FadeSlideInProps) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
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
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }) },
            ...(scaleFrom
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

/** Scale-down press feedback for any Pressable. */
export function usePressScale(scaleTo: number = motion.pressScale) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  const onPressIn = () => {
    if (reduced) return;
    Animated.spring(scale, {
      toValue: scaleTo,
      useNativeDriver: true,
      speed: 40,
      bounciness: 0,
    }).start();
  };

  const onPressOut = () => {
    if (reduced) return;
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 22,
      bounciness: 5,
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

/** Springy emphasis for a selected item (slot rows, chips, tabs). */
export function useSelectionPop(selected: boolean, scaleTo = 1.012) {
  const reduced = useReducedMotion();
  const value = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduced) {
      value.setValue(1);
      return;
    }
    Animated.spring(value, {
      toValue: selected ? scaleTo : 1,
      useNativeDriver: true,
      speed: 28,
      bounciness: 6,
    }).start();
  }, [selected, reduced, scaleTo, value]);

  return value;
}

/* -------------------------------------------------------------------------- */
/* Success mark                                                               */
/* -------------------------------------------------------------------------- */

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * Booking success mark: the green disc scales in and the checkmark draws
 * itself. No confetti, no looping.
 */
export function SuccessMark({ size = 92 }: { size?: number }) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(reduced ? 1 : 0.62)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const draw = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) {
      scale.setValue(1);
      opacity.setValue(1);
      draw.setValue(1);
      return;
    }
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: motion.base,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
    Animated.timing(draw, {
      toValue: 1,
      duration: 460,
      delay: 150,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [reduced, scale, opacity, draw]);

  return (
    <Animated.View
      accessible={false}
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
  const value = useRef(new Animated.Value(reduced ? 1 : from)).current;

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
  const value = useRef(new Animated.Value(0)).current;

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
  const value = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) {
      value.setValue(1);
      return;
    }
    value.setValue(0);
    Animated.timing(value, {
      toValue: 1,
      duration: motion.base,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [key, reduced, value]);

  return value;
}
