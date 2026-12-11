/**
 * Floating particles for hero sections - subtle ambient animation.
 */
import { useEffect } from 'react';
import { View } from 'react-native';
import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { colors } from '../theme';

type Particle = {
  id: number;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
};

function FloatingParticle({ particle }: { particle: Particle }) {
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    setTimeout(() => {
      opacity.value = withSequence(
        withTiming(0.4, { duration: 800 }),
        withRepeat(
          withSequence(
            withTiming(0.6, { duration: particle.duration }),
            withTiming(0.4, { duration: particle.duration })
          ),
          -1,
          true
        )
      );

      translateY.value = withRepeat(
        withSequence(
          withTiming(-20, { duration: particle.duration, easing: Easing.bezier(0.37, 0, 0.63, 1) }),
          withTiming(0, { duration: particle.duration, easing: Easing.bezier(0.37, 0, 0.63, 1) })
        ),
        -1,
        true
      );
    }, particle.delay);
  }, [particle, translateY, opacity]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Reanimated.View
      style={[
        {
          position: 'absolute',
          left: `${particle.x}%`,
          top: `${particle.y}%`,
          width: particle.size,
          height: particle.size,
          borderRadius: particle.size / 2,
          backgroundColor: colors.onPrimary,
        },
        style,
      ]}
    />
  );
}

export function FloatingParticles({ count = 8 }: { count?: number }) {
  const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
    id: i,
    x: 10 + Math.random() * 80,
    y: 10 + Math.random() * 80,
    size: 2 + Math.random() * 3,
    duration: 3000 + Math.random() * 2000,
    delay: Math.random() * 2000,
  }));

  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      {particles.map((particle) => (
        <FloatingParticle key={particle.id} particle={particle} />
      ))}
    </View>
  );
}
