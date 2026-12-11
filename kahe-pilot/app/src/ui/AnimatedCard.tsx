/**
 * Enhanced card components with premium animations and eye candy.
 */
import { useEffect } from 'react';
import { View, type ViewStyle } from 'react-native';
import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { colors, radius } from '../theme';

/**
 * Animated card wrapper with entrance animation and optional glow.
 */
export function AnimatedCard({
  children,
  style,
  delay = 0,
  glow = false,
  glowColor = colors.primary,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  delay?: number;
  glow?: boolean;
  glowColor?: string;
}) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(12);
  const scale = useSharedValue(0.96);
  const glowOpacity = useSharedValue(0);

  useEffect(() => {
    // Entrance animation
    opacity.value = withTiming(1, { duration: 420, easing: Easing.bezier(0.22, 1, 0.36, 1) });
    translateY.value = withTiming(0, { duration: 420, easing: Easing.bezier(0.22, 1, 0.36, 1) });
    scale.value = withSpring(1, { damping: 15, stiffness: 180 });

    // Optional glow pulse
    if (glow) {
      setTimeout(() => {
        glowOpacity.value = withRepeat(
          withSequence(
            withTiming(0.15, { duration: 2800, easing: Easing.bezier(0.37, 0, 0.63, 1) }),
            withTiming(0, { duration: 2800, easing: Easing.bezier(0.37, 0, 0.63, 1) })
          ),
          -1,
          false
        );
      }, delay + 400);
    }
  }, [opacity, translateY, scale, glowOpacity, delay, glow]);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <View>
      {glow ? (
        <Reanimated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: -3,
              left: -3,
              right: -3,
              bottom: -3,
              borderRadius: radius.xl,
              backgroundColor: glowColor,
              zIndex: -1,
            },
            glowStyle,
          ]}
        />
      ) : null}
      <Reanimated.View style={[style, cardStyle]}>
        {children}
      </Reanimated.View>
    </View>
  );
}

/**
 * Shimmer sweep effect for loading states or emphasis.
 */
export function ShimmerOverlay({
  active = true,
  delay = 0,
  duration = 1400,
  strength = 0.3,
}: {
  active?: boolean;
  delay?: number;
  duration?: number;
  strength?: number;
}) {
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (!active) {
      sweep.value = 0;
      return;
    }
    setTimeout(() => {
      sweep.value = withTiming(1, { duration, easing: Easing.bezier(0.4, 0, 0.2, 1) });
    }, delay);
  }, [active, delay, duration, sweep]);

  const style = useAnimatedStyle(() => {
    'worklet';
    const s = sweep.value;
    return {
      opacity: s <= 0 || s >= 1 ? 0 : Math.sin(Math.PI * s) * strength,
      transform: [{ translateX: -120 + s * 400 }, { rotate: '12deg' }],
    };
  });

  if (!active) return null;

  return (
    <Reanimated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          top: -40,
          bottom: -40,
          width: 80,
          backgroundColor: colors.onPrimary,
        },
        style,
      ]}
    />
  );
}

/**
 * Pulsing glow ring for emphasis.
 */
export function PulsingGlow({
  active = true,
  color = colors.primary,
  size = 'md',
  borderRadius = radius.full,
}: {
  active?: boolean;
  color?: string;
  size?: 'sm' | 'md' | 'lg';
  borderRadius?: number;
}) {
  const opacity = useSharedValue(0);
  const scale = useSharedValue(1);

  const inset = size === 'sm' ? 2 : size === 'lg' ? 6 : 4;

  useEffect(() => {
    if (!active) {
      opacity.value = 0;
      scale.value = 1;
      return;
    }
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.2, { duration: 2800, easing: Easing.bezier(0.37, 0, 0.63, 1) }),
        withTiming(0, { duration: 2800, easing: Easing.bezier(0.37, 0, 0.63, 1) })
      ),
      -1,
      false
    );
    scale.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 2800, easing: Easing.bezier(0.37, 0, 0.63, 1) }),
        withTiming(1, { duration: 2800, easing: Easing.bezier(0.37, 0, 0.63, 1) })
      ),
      -1,
      false
    );
  }, [active, opacity, scale]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  if (!active) return null;

  return (
    <Reanimated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          top: -inset,
          left: -inset,
          right: -inset,
          bottom: -inset,
          borderRadius,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}
