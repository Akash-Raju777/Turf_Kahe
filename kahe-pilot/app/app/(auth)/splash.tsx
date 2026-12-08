import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, shadows, spacing, typography } from "@/src/theme";
import { AmbientBackground, AppButton, LightSweep, useReducedMotion } from "@/src/ui";
import { KaheLoader } from "@/src/ui/auth";
import { useSession } from "@/src/auth/session";

/**
 * Get Started — the universal opener.
 *
 * One photograph, one brand line, one action. The frame is built from four layers
 * only: the photo, a uniform green wash that pulls it into the two-colour system,
 * a top scrim for the header and a base scrim for the copy. Both scrims are true
 * SVG gradients (react-native-svg is already a project dependency), so there is
 * no banding, no seam and no stacked-view trickery over the photograph.
 *
 * The photo itself is `opener-bg.jpg`: the campus turf photograph, cropped above
 * the foreground ball so nothing sits behind the headline, the button or the
 * footer. No generated or downloaded imagery is used anywhere.
 */

/** A full-bleed vertical gradient from brand green to transparent. */
function Scrim({
  edge,
  size,
  strength,
}: {
  edge: "top" | "bottom";
  size: number;
  strength: number;
}) {
  const id = `opener-scrim-${edge}`;
  const fromTop = edge === "top";
  return (
    <Svg
      width="100%"
      height={size}
      pointerEvents="none"
      style={{ position: "absolute", left: 0, right: 0, ...(fromTop ? { top: 0 } : { bottom: 0 }) }}
    >
      <Defs>
        <LinearGradient
          id={id}
          x1="0"
          y1={fromTop ? "0" : "1"}
          x2="0"
          y2={fromTop ? "1" : "0"}
        >
          <Stop offset="0" stopColor={colors.primaryDeep} stopOpacity={strength} />
          <Stop offset="1" stopColor={colors.primaryDeep} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

export default function Splash() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const { state } = useSession();
  const reduced = useReducedMotion();

  const drift = useRef(new Animated.Value(0)).current;
  const header = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const copy = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const cta = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  // A 24-second breath on the photograph: alive, never a moving background.
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: 12000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: 12000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [drift, reduced]);

  useEffect(() => {
    if (reduced) {
      header.setValue(1);
      copy.setValue(1);
      cta.setValue(1);
      return;
    }

    const entrance = Animated.sequence([
      Animated.spring(header, { toValue: 1, friction: 9, tension: 60, useNativeDriver: true }),
      Animated.timing(copy, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cta, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    entrance.start();
    return () => entrance.stop();
  }, [copy, cta, header, reduced]);

  // A signed-in student never sees the welcome or login screens again.
  useEffect(() => {
    if (state.status !== "authenticated") return;
    const user = state.session.user;
    const target =
      user.role === "admin"
        ? "/(admin)"
        : user.emailVerified === false
          ? "/(auth)/verify-email"
          : "/(tabs)";
    const timer = setTimeout(() => router.replace(target), 300);
    return () => clearTimeout(timer);
  }, [router, state]);

  const checking = state.status === "loading";

  return (
    <View style={{ flex: 1, backgroundColor: colors.primaryDeep }}>
      <Animated.Image
        source={require("../../assets/opener-bg.jpg")}
        resizeMode="cover"
        accessible={false}
        style={[
          StyleSheet.absoluteFill,
          {
            width: "100%",
            height: "100%",
            transform: [
              { scale: drift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.045] }) },
            ],
          },
        ]}
      />

      {/* One wash pulls the photograph into the green/white system. */}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(3,58,33,0.18)" }]}
      />

      <Scrim edge="top" size={screenHeight * 0.34} strength={0.45} />
      <Scrim edge="bottom" size={screenHeight * 0.58} strength={0.82} />
      <AmbientBackground tone="green" />
      {/* A single gleam drifts across the photograph once, after the copy lands. */}
      <LightSweep delay={1500} duration={1600} strength={0.16} bandWidth={220} />

      <View style={{ flex: 1, paddingTop: insets.top + spacing.sm }}>
        <Animated.View
          style={{
            paddingHorizontal: spacing.page,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: spacing.sm,
            opacity: header,
            transform: [
              { translateY: header.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) },
            ],
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flex: 1 }}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={({ pressed }) => ({
                width: 34,
                height: 34,
                borderRadius: 12,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "rgba(3,58,33,0.52)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.28)",
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Ionicons name="arrow-back" size={17} color={colors.onPrimary} />
            </Pressable>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
                height: 44,
                paddingLeft: 4,
                paddingRight: spacing.lg,
                borderRadius: radius.full,
                backgroundColor: "rgba(255,255,255,0.97)",
                ...shadows.md,
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: colors.primary,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="football" size={19} color={colors.onPrimary} />
              </View>
              <Text
                numberOfLines={1}
                style={{
                  color: colors.primary,
                  fontSize: 14.5,
                  lineHeight: 18,
                  fontWeight: "600",
                  letterSpacing: 0.1,
                }}
              >
                KAHE TURF
              </Text>
            </View>
          </View>

          <View
            style={{
              height: 32,
              justifyContent: "center",
              paddingHorizontal: spacing.md,
              borderRadius: radius.full,
              backgroundColor: "rgba(3,58,33,0.48)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.28)",
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                color: colors.onPrimary,
                fontSize: 10.5,
                lineHeight: 14,
                fontWeight: "600",
                letterSpacing: 1.3,
              }}
            >
              CAMPUS SPORTS
            </Text>
          </View>
        </Animated.View>

        <View style={{ flex: 1 }} />

        <View
          style={{ paddingHorizontal: spacing.page, paddingBottom: insets.bottom + spacing.xxl }}
        >
          <Animated.View
            style={{
              opacity: copy,
              transform: [
                { translateY: copy.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
              ],
            }}
          >
            <Text
              style={{
                color: "rgba(255,255,255,0.92)",
                fontSize: 11,
                lineHeight: 15,
                fontWeight: "600",
                letterSpacing: 2.1,
              }}
            >
              KAHE SPORTS ARENA
            </Text>

            <Text
              style={{
                color: colors.onPrimary,
                fontSize: 31,
                lineHeight: 35,
                fontWeight: "700",
                letterSpacing: -0.9,
                marginTop: spacing.sm,
              }}
            >
              {"CAMPUS TURF\nBOOKING"}
            </Text>

            <Text
              style={{
                color: "rgba(255,255,255,0.88)",
                fontSize: 15.5,
                lineHeight: 23,
                fontWeight: "400",
                marginTop: spacing.sm,
                maxWidth: 300,
              }}
            >
              Play. Book. Enjoy. Reserve your pitch in seconds.
            </Text>
          </Animated.View>

          <Animated.View
            style={{
              marginTop: spacing.xxl,
              opacity: cta,
              transform: [
                { translateY: cta.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
              ],
            }}
          >
            {checking ? (
              <View style={{ height: 56, alignItems: "center", justifyContent: "center" }}>
                <KaheLoader tone="dark" compact label="Checking your session" />
              </View>
            ) : (
              <AppButton
                label="GET STARTED"
                onPress={() => router.push("/(auth)/login")}
                variant="secondary"
                iconRight="arrow-forward"
                accessibilityHint="Opens the sign in screen"
                style={{
                  height: 56,
                  borderRadius: radius.full,
                  borderWidth: 0,
                  paddingHorizontal: spacing.xl,
                  ...shadows.lg,
                }}
              />
            )}

            <Text
              style={{
                color: "rgba(255,255,255,0.82)",
                fontSize: 11,
                lineHeight: 15,
                fontWeight: "500",
                letterSpacing: 0.2,
                textAlign: "center",
                marginTop: spacing.lg,
              }}
            >
              3 Turfs • Live Slots
            </Text>
          </Animated.View>
        </View>
      </View>
    </View>
  );
}
