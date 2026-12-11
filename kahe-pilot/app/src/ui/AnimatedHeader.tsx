/**
 * Animated header that transitions from transparent to blurred background on scroll.
 * Premium feel for home screen and detail views.
 */

import { type ReactNode } from "react";
import { Animated, Platform } from "react-native";
import { BlurView } from "expo-blur";
import { colors } from "../theme";

type AnimatedHeaderProps = {
  scrollY: Animated.Value;
  children: ReactNode;
  /** Scroll distance where blur fully appears (default 80px) */
  threshold?: number;
};

/**
 * Header that fades in a blur background as the user scrolls.
 *
 * Usage:
 * ```tsx
 * const scrollY = useRef(new Animated.Value(0)).current;
 *
 * <AnimatedHeader scrollY={scrollY}>
 *   <AppBar title="Home" />
 * </AnimatedHeader>
 *
 * <Animated.ScrollView
 *   onScroll={Animated.event(
 *     [{ nativeEvent: { contentOffset: { y: scrollY } } }],
 *     { useNativeDriver: true }
 *   )}
 *   scrollEventThrottle={16}
 * >
 * ```
 */
export function AnimatedHeader({ scrollY, children, threshold = 80 }: AnimatedHeaderProps) {
  const backdropOpacity = scrollY.interpolate({
    inputRange: [0, threshold],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const shadowOpacity = scrollY.interpolate({
    inputRange: [0, threshold],
    outputRange: [0, 0.08],
    extrapolate: "clamp",
  });

  return (
    <Animated.View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 100,
        shadowColor: colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity,
        shadowRadius: 8,
        elevation: 4,
      }}
    >
      {Platform.OS === "ios" ? (
        <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: backdropOpacity }}>
          <BlurView intensity={80} tint="light" style={{ flex: 1 }} />
        </Animated.View>
      ) : (
        <Animated.View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: colors.surface,
            opacity: backdropOpacity,
          }}
        />
      )}
      {children}
    </Animated.View>
  );
}
