import { useEffect, useState } from "react";
import { Animated, Easing, Text } from "react-native";
import { colors, motion, spacing, typography } from "../../theme";
import { SuccessMark, useReducedMotion } from "../motion";

/**
 * Full-screen success state used after account creation. The tick draws itself
 * once (SuccessMark), then the message fades up.
 */
export function SuccessOverlay({
  visible,
  title,
  caption,
}: {
  visible: boolean;
  title: string;
  caption?: string;
}) {
  const reduced = useReducedMotion();
  const [fade] = useState(() => new Animated.Value(0));
  const [rise] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) {
      fade.setValue(0);
      rise.setValue(0);
      return;
    }
    if (reduced) {
      fade.setValue(1);
      rise.setValue(1);
      return;
    }
    Animated.sequence([
      Animated.timing(fade, {
        toValue: 1,
        duration: motion.base,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(rise, {
        toValue: 1,
        duration: motion.slow,
        delay: motion.fast,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fade, reduced, rise, visible]);

  if (!visible) return null;

  return (
    <Animated.View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        backgroundColor: colors.surface,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: spacing.xxl,
        opacity: fade,
      }}
      accessibilityViewIsModal
      accessibilityLiveRegion="polite"
    >
      <SuccessMark size={104} />
      <Animated.View
        style={{
          alignItems: "center",
          gap: spacing.xs,
          marginTop: spacing.xl,
          opacity: rise,
          transform: [
            { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
          ],
        }}
      >
        <Text style={[typography.headlineLg, { color: colors.onSurface, textAlign: "center" }]}>
          {title}
        </Text>
        {caption ? (
          <Text
            style={[
              typography.bodyMd,
              { color: colors.onSurfaceMuted, textAlign: "center", maxWidth: 300, lineHeight: 21 },
            ]}
          >
            {caption}
          </Text>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}
