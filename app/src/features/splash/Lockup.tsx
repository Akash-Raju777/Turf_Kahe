/**
 * The official KAHE lockup split into two clipped bands (emblem + wordmark).
 *
 * Each band is the same full-size image shifted inside an `overflow: hidden`
 * window, so nothing is stretched, cropped incorrectly or redrawn — the supplied
 * artwork stays at its true aspect ratio.
 */
import { Image, StyleSheet, View, type ImageSourcePropType } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { EMBLEM_END, LOGO_ASPECT, WORD_END, WORD_START } from "./logo";

export type LockupProps = {
  source: ImageSourcePropType;
  logoWidth: number;
  /** When false the lockup renders its final, settled composition. */
  animated: boolean;
  emblemScale: SharedValue<number>;
  emblemOpacity: SharedValue<number>;
  wordOpacity: SharedValue<number>;
  reveal: SharedValue<number>;
};

export function Lockup({
  source,
  logoWidth,
  animated,
  emblemScale,
  emblemOpacity,
  wordOpacity,
  reveal,
}: LockupProps) {
  const fullHeight = logoWidth * LOGO_ASPECT;
  const emblemHeight = fullHeight * EMBLEM_END;
  const gap = fullHeight * (WORD_START - EMBLEM_END);
  const wordHeight = fullHeight * (WORD_END - WORD_START);
  const wordOffset = fullHeight * WORD_START;

  const emblemStyle = useAnimatedStyle(() => ({
    opacity: animated ? emblemOpacity.value : 1,
    transform: [{ scale: animated ? emblemScale.value : 1 }],
  }));

  const wordStyle = useAnimatedStyle(() => ({
    opacity: animated ? wordOpacity.value : 1,
  }));

  const maskStyle = useAnimatedStyle(() => ({
    width: animated ? reveal.value * logoWidth : logoWidth,
  }));

  return (
    <View style={{ width: logoWidth, height: fullHeight }} accessibilityElementsHidden>
      <Animated.View style={[styles.band, { width: logoWidth, height: emblemHeight }, emblemStyle]}>
        <Image
          source={source}
          resizeMode="contain"
          style={[styles.image, { width: logoWidth, height: fullHeight }]}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.band,
          { position: "absolute", left: 0, top: emblemHeight + gap, width: logoWidth, height: wordHeight },
          wordStyle,
        ]}
      >
        <Animated.View style={[styles.band, { height: wordHeight }, maskStyle]}>
          <Image
            source={source}
            resizeMode="contain"
            style={[styles.image, { width: logoWidth, height: fullHeight, top: -wordOffset }]}
          />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    overflow: "hidden",
  },
  image: {
    position: "absolute",
    left: 0,
  },
});
