import { useEffect, useRef, type ReactNode } from "react";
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
  const zoom = useRef(new Animated.Value(0)).current;
  const blobA = useRef(new Animated.Value(0)).current;
  const blobB = useRef(new Animated.Value(0)).current;
  const sweep = useRef(new Animated.Value(0)).current;
  const veil = useRef(new Animated.Value(0)).current;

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
            One continuous gradient instead of stacked bands. The old version
            used five translucent boxes whose edges showed as faint horizontal
            lines across the flat sky — this has no internal edges at all.
            The stops are derived from the photograph's own sky (it already runs
            #1372D4 at the top to #67B3FA near the horizon) rather than the brand
            green, so the blue is preserved exactly; it is only a little deeper
            where the status bar, back button and brand line need contrast, and
            again at the very bottom so the photograph melts into the white sheet
            instead of ending on a hard edge.
          */}
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: veil.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }),
              },
            ]}
          >
            <LinearGradient
              pointerEvents="none"
              style={StyleSheet.absoluteFill}
              colors={[
                "rgba(6,58,110,0.42)",
                "rgba(6,58,110,0.12)",
                "rgba(6,58,110,0)",
                "rgba(4,44,86,0.12)",
                "rgba(4,44,86,0.34)",
              ]}
              locations={[0, 0.2, 0.45, 0.72, 1]}
            />
          </Animated.View>

          {/* The bottom of the gradient is handled by the same LinearGradient
              above: it fades in again toward the sheet so the photograph melts
              into the white form without ending on a hard edge. */}
        </>
      ) : (
        <>
          {/* Green atmosphere over the photo, or the solid brand green. */}
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: image ? "rgba(3,58,33,0.52)" : "rgba(7,91,53,1)" },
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
              backgroundColor: "rgba(3,58,33,0.30)",
            }}
          />
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: "28%",
              backgroundColor: "rgba(3,58,33,0.30)",
            }}
          />
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: "12%",
              backgroundColor: "rgba(3,58,33,0.28)",
            }}
          />
        </>
      )}

      {children}
    </View>
  );
}
