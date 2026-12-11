import { useEffect, useState, type ReactNode } from "react";
import { Animated, Easing, StyleSheet, View, type ImageSourcePropType } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors } from "../../theme";
import { useReducedMotion } from "../motion";

/**
 * Shared atmosphere for every pre-dashboard screen.
 *
 * variant:
 * - "photo":       the campus photograph IS the screen. One continuous
 *                  top-to-bottom gradient sits over it — deep where the status
 *                  bar and brand line need contrast, clear through the middle
 *                  so the photograph stays the photograph, and deepening again
 *                  where it meets the white sheet. Used by Get Started and Login.
 *                  It is deliberately a single gradient rather than stacked
 *                  translucent bands: band edges are visible as faint horizontal
 *                  lines on the flat part of a sky.
 * - "atmosphere":  deep green wash with drifting light, for screens that have no
 *                  photograph of their own (registration, verification).
 *
 * Everything is a GPU transform/opacity, every loop is cleaned up on unmount, and
 * reduced-motion users get the exact same layout with no movement.
 */

function useBackAndForth(
  value: Animated.Value,
  duration: number,
  to: number,
  reduced: boolean
) {
  useEffect(() => {
    if (reduced) {
      value.setValue(to);
      return;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(value, {
          toValue: to,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(value, {
          toValue: 0,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [duration, reduced, to, value]);
}

export function AuthBackdrop({
  image,
  variant = "atmosphere",
  intensity = "deep",
  children,
}: {
  image?: ImageSourcePropType;
  variant?: "photo" | "atmosphere";
  intensity?: "deep" | "soft";
  children?: ReactNode;
}) {
  const reduced = useReducedMotion();
  const [zoom] = useState(() => new Animated.Value(0));
  const [blobA] = useState(() => new Animated.Value(0));
  const [blobB] = useState(() => new Animated.Value(0));
  const [sweep] = useState(() => new Animated.Value(0));
  const [veil] = useState(() => new Animated.Value(0));

  const photo = variant === "photo" && !!image;

  // Cinematic zoom: 26 s per pass, so the frame breathes instead of moving.
  useBackAndForth(zoom, photo ? 26000 : 14000, 1, reduced);
  useBackAndForth(blobA, 11000, 1, reduced || photo);
  useBackAndForth(blobB, 16000, 1, reduced || photo);
  useBackAndForth(veil, 9000, 1, reduced || !photo);

  useEffect(() => {
    if (reduced || photo) return;
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, {
          toValue: 1,
          duration: 9000,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(2600),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [photo, reduced, sweep]);

  const deep = intensity === "deep";

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.primaryDeep }]} />

      {image ? (
        <Animated.Image
          source={image}
          resizeMode="cover"
          accessible={false}
          style={[
            StyleSheet.absoluteFill,
            {
              width: "100%",
              height: "100%",
              transform: [
                {
                  scale: zoom.interpolate({
                    inputRange: [0, 1],
                    // Photo: barely-there drift. Atmosphere: a little more life.
                    outputRange: photo ? [1, 1.055] : [1, 1.08],
                  }),
                },
              ],
            },
          ]}
        />
      ) : null}

      {photo ? (
        <>
          {/*
            One neutral dark-green wash plus two scrims (DESIGN_SPEC.md §5.1).
            The old version tuned five stops to the photograph's blue sky, which
            made the only blue screen in a green app. Now the wash sits under
            everything, the top scrim protects the status bar and brand line,
            and the bottom scrim carries the type — three layers, no internal
            band edges.
          */}
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.heroScrim }]}
          />

          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { opacity: veil.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
            ]}
          >
            {/* Top 30 %: status bar and brand line. */}
            <LinearGradient
              pointerEvents="none"
              style={{ position: "absolute", left: 0, right: 0, top: 0, height: "30%" }}
              colors={[colors.scrimTop, colors.scrimClear]}
              locations={[0, 1]}
            />
            {/* Bottom 55 %: headline, CTA and footnote. */}
            <LinearGradient
              pointerEvents="none"
              style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "55%" }}
              colors={[colors.scrimClear, colors.scrimBottom]}
              locations={[0, 1]}
            />
          </Animated.View>
        </>
      ) : (
        <>
          {/* Green atmosphere over the photo, or the solid brand green. */}
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: image ? colors.scrimTop : colors.primary },
            ]}
          />

          {/* Soft lighter pool above the composition. */}
          <Animated.View
            style={{
              position: "absolute",
              top: "-24%",
              left: "-30%",
              width: "120%",
              height: "78%",
              borderRadius: 999,
              backgroundColor: colors.primaryAccent,
              opacity: deep ? 0.55 : 0.35,
              transform: [
                { translateY: blobA.interpolate({ inputRange: [0, 1], outputRange: [0, 26] }) },
                { translateX: blobA.interpolate({ inputRange: [0, 1], outputRange: [0, 14] }) },
              ],
            }}
          />

          {/* Two drifting translucent bodies keep the frame alive without noise. */}
          <Animated.View
            style={{
              position: "absolute",
              top: "34%",
              right: "-26%",
              width: 300,
              height: 300,
              borderRadius: 150,
              backgroundColor: colors.surface,
              opacity: 0.05,
              transform: [
                { translateY: blobB.interpolate({ inputRange: [0, 1], outputRange: [-16, 18] }) },
              ],
            }}
          />
          <Animated.View
            style={{
              position: "absolute",
              top: "12%",
              left: "-16%",
              width: 180,
              height: 180,
              borderRadius: 90,
              backgroundColor: colors.surface,
              opacity: 0.04,
              transform: [
                { translateY: blobA.interpolate({ inputRange: [0, 1], outputRange: [14, -14] }) },
              ],
            }}
          />

          {/* Light sweep across the frame. */}
          <Animated.View
            style={{
              position: "absolute",
              top: "-40%",
              bottom: "-40%",
              width: 190,
              backgroundColor: colors.surface,
              opacity: 0.05,
              transform: [
                { rotate: "18deg" },
                { translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-260, 620] }) },
              ],
            }}
          />

          {/* Layered vignette so white type always has contrast. */}
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: "46%",
              backgroundColor: colors.backdropLayer1,
            }}
          />
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: "28%",
              backgroundColor: colors.backdropLayer1,
            }}
          />
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: "12%",
              backgroundColor: colors.backdropLayer2,
            }}
          />
        </>
      )}

      {children}
    </View>
  );
}
