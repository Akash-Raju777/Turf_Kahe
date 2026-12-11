/**
 * Premium success celebration animation for booking confirmation.
 * Animated confetti burst + scale pulse.
 */

import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import { colors } from "../theme";
import { useReducedMotion } from "./motion";

type Particle = {
  x: Animated.Value;
  y: Animated.Value;
  rotation: Animated.Value;
  opacity: Animated.Value;
  color: string;
  size: number;
};

/**
 * Confetti celebration that bursts from center on mount.
 * Reduced motion: static success mark only.
 */
export function SuccessCelebration({ size = 120 }: { size?: number }) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(0)).current;
  const particles = useRef<Particle[]>(
    Array.from({ length: 12 }, () => ({
      x: new Animated.Value(0),
      y: new Animated.Value(0),
      rotation: new Animated.Value(0),
      opacity: new Animated.Value(1),
      color: [colors.primary, colors.success, colors.onPrimary][Math.floor(Math.random() * 3)],
      size: 4 + Math.random() * 4,
    }))
  ).current;

  useEffect(() => {
    if (reduced) {
      scale.setValue(1);
      return;
    }

    // Success mark scale
    const scaleAnim = Animated.sequence([
      Animated.spring(scale, {
        toValue: 1.1,
        friction: 6,
        tension: 100,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 8,
        tension: 80,
        useNativeDriver: true,
      }),
    ]);

    // Confetti burst
    const confetti = particles.map((particle, index) => {
      const angle = (index / particles.length) * Math.PI * 2;
      const distance = 60 + Math.random() * 40;
      const duration = 800 + Math.random() * 400;

      return Animated.parallel([
        Animated.timing(particle.x, {
          toValue: Math.cos(angle) * distance,
          duration,
          useNativeDriver: true,
        }),
        Animated.timing(particle.y, {
          toValue: Math.sin(angle) * distance - 20,
          duration,
          useNativeDriver: true,
        }),
        Animated.timing(particle.rotation, {
          toValue: Math.random() * 720 - 360,
          duration,
          useNativeDriver: true,
        }),
        Animated.timing(particle.opacity, {
          toValue: 0,
          duration,
          useNativeDriver: true,
        }),
      ]);
    });

    Animated.parallel([scaleAnim, Animated.stagger(30, confetti)]).start();
  }, [reduced, scale, particles]);

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      {/* Confetti particles */}
      {!reduced &&
        particles.map((particle, index) => (
          <Animated.View
            key={index}
            style={{
              position: "absolute",
              width: particle.size,
              height: particle.size,
              borderRadius: particle.size / 2,
              backgroundColor: particle.color,
              opacity: particle.opacity,
              transform: [
                { translateX: particle.x },
                { translateY: particle.y },
                { rotate: particle.rotation.interpolate({ inputRange: [0, 360], outputRange: ["0deg", "360deg"] }) },
              ],
            }}
          />
        ))}

      {/* Success mark (animated scale) */}
      <Animated.View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.success,
          alignItems: "center",
          justifyContent: "center",
          transform: [{ scale }],
        }}
      >
        <View
          style={{
            width: size * 0.35,
            height: size * 0.65,
            borderBottomWidth: size * 0.12,
            borderRightWidth: size * 0.12,
            borderColor: colors.onPrimary,
            transform: [{ rotate: "45deg" }, { translateY: -size * 0.05 }],
          }}
        />
      </Animated.View>
    </View>
  );
}
