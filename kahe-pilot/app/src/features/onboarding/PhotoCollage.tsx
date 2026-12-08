/**
 * Animated photo collage behind the onboarding slides.
 *
 * Five supplied turf photos in an overlapping, gently rotated mosaic. The whole
 * collage drifts vertically against the FlatList scroll offset (parallax) while
 * each tile breathes on its own slow loop — depth without any new asset.
 * A top-to-bottom green gradient melts the collage into the copy panel.
 */
import { useEffect } from "react";
import { Image, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { colors, radius } from "@/src/theme";
import { COLLAGE_KEYS, collagePhoto } from "./content";

const TILE_LAYOUT = [
  { top: 0.04, left: 0.06, w: 0.5, ratio: 0.72, rotate: -6, depth: 0.16 },
  { top: 0.02, left: 0.6, w: 0.36, ratio: 1.1, rotate: 5, depth: 0.1 },
  { top: 0.34, left: 0.3, w: 0.56, ratio: 0.7, rotate: -2, depth: 0.22 },
  { top: 0.56, left: 0.04, w: 0.42, ratio: 1, rotate: 7, depth: 0.12 },
  { top: 0.62, left: 0.52, w: 0.44, ratio: 0.78, rotate: -5, depth: 0.18 },
];

type TileProps = {
  index: number;
  scrollY: SharedValue<number>;
};

function CollageTile({ index, scrollY }: TileProps) {
  const layout = TILE_LAYOUT[index];
  const { width, height } = useWindowDimensions();
  const tileW = width * layout.w;
  const tileH = tileW / layout.ratio;
  const source = collagePhoto(COLLAGE_KEYS[index] ?? "");
  const phase = useSharedValue(0);

  // Slow, staggered vertical breathing — pure decoration, never distracting.
  useEffect(() => {
    phase.value = withRepeat(
      withTiming(1, {
        duration: 4200 + index * 640,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true
    );
  }, [index, phase]);

  const style = useAnimatedStyle(() => {
    const drift = interpolate(scrollY.value, [-400, 400], [40, -40]);
    const bob = interpolate(phase.value, [0, 1], [-6, 6]);
    return {
      transform: [
        { translateY: drift * layout.depth + bob },
        { rotate: `${layout.rotate}deg` },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.tile,
        { top: height * layout.top, left: width * layout.left, width: tileW, height: tileH },
        style,
      ]}
      pointerEvents="none"
    >
      {source ? (
        <Image source={source} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityElementsHidden />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.placeholder]} />
      )}
      <View style={styles.tileEdge} />
    </Animated.View>
  );
}

export type PhotoCollageProps = {
  /** Raw vertical scroll offset of the slide list, as a shared value. */
  scrollY: SharedValue<number>;
};

export function PhotoCollage({ scrollY }: PhotoCollageProps) {
  return (
    <View style={styles.root} accessibilityElementsHidden importantForAccessibility="no">
      {TILE_LAYOUT.map((_, index) => (
        <CollageTile key={index} index={index} scrollY={scrollY} />
      ))}
      {/* Panel gradient: transparent at the top, primaryDeep at the bottom. */}
      <LinearGradient
        colors={[colors.gradientTop, colors.overlaySoft, colors.gradientBottom]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.primaryDeep,
    overflow: "hidden",
  },
  tile: {
    position: "absolute",
    borderRadius: radius.lg,
    overflow: "hidden",
    opacity: 0.9,
  },
  placeholder: {
    backgroundColor: colors.primary,
  },
  tileEdge: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: radius.lg,
  },
});
