/// <reference types="expo/types/metro-require" />

import { useCallback } from "react";
import { Alert, BackHandler, Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeIn, FadeInUp, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, layout, motion, radius, shadows, spacing, typography } from "@/src/theme";

const photos = require.context("../assets", false, /^\.\/landing\.jpg$/);
const hero = photos.keys().length ? (photos("./landing.jpg") as ImageSourcePropType) : undefined;

const photoEntrance = FadeIn.duration(motion.landingDuration);
const enterContent = (delay: number) => FadeInUp.duration(motion.landingDuration)
  .withInitialValues({ opacity: 0, transform: [{ translateY: spacing.md }] })
  .delay(delay);
const headlineEntrance = enterContent(0);
const subtitleEntrance = enterContent(motion.landingStagger);
const buttonEntrance = enterContent(2 * motion.landingStagger);

export default function Landing() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      BackHandler.exitApp();
      return true;
    });
    return () => subscription.remove();
  }, []));

  const getStarted = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    router.replace("/(auth)/login");
  };

  return (
    <View style={styles.root}>
      {hero && (
        <Animated.View entering={reduced ? undefined : photoEntrance} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Image source={hero} resizeMode="cover" style={styles.photo} accessible accessibilityLabel="Karpagam campus turf" />
          <LinearGradient
            colors={[colors.gradientTop, colors.primary, colors.primary]}
            locations={[0, 0.65, 1]}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}

      <Image
        source={require("../assets/logo-white.png")}
        resizeMode="contain"
        style={[styles.logo, { marginTop: insets.top + spacing.lg }]}
        accessible
        accessibilityLabel="Karpagam Turf logo"
      />

      <View style={[styles.panel, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Animated.Text entering={reduced ? undefined : headlineEntrance} accessibilityRole="header" style={styles.headline}>
          Book your turf in seconds
        </Animated.Text>
        <Animated.Text entering={reduced ? undefined : subtitleEntrance} style={styles.subtitle}>
          Pick a date and a session. Free for every Karpagam student.
        </Animated.Text>
        <Animated.View entering={reduced ? undefined : buttonEntrance} style={styles.action}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Get Started"
            onPress={getStarted}
            style={({ pressed }) => [styles.button, pressed && !reduced && styles.pressed]}
          >
            <Text style={styles.buttonText}>Get Started</Text>
          </Pressable>
        </Animated.View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>By continuing you agree to the</Text>
          <View style={styles.links}>
            <Pressable accessibilityRole="link" style={styles.link} onPress={() => Alert.alert("Terms", "Terms will be available here.")}>
              <Text style={styles.linkText}>Terms</Text>
            </Pressable>
            <Text style={styles.footerText}>and</Text>
            <Pressable accessibilityRole="link" style={styles.link} onPress={() => Alert.alert("Privacy Policy", "The Privacy Policy will be available here.")}>
              <Text style={styles.linkText}>Privacy Policy</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "space-between", backgroundColor: colors.primary },
  photo: { width: "100%", height: "100%" },
  logo: { width: layout.landingLogoWidth, height: layout.landingLogoHeight, alignSelf: "center" },
  panel: { backgroundColor: colors.primary, paddingHorizontal: spacing.xxl, paddingTop: spacing.lg },
  headline: { ...typography.headlineLg, color: colors.onPrimary },
  subtitle: { ...typography.bodyMd, color: colors.onPrimaryMuted, marginTop: spacing.sm },
  action: { marginTop: spacing.xxl },
  button: {
    ...shadows.sm,
    minHeight: layout.ctaHeight,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  pressed: { transform: [{ scale: motion.landingPressScale }] },
  buttonText: { ...typography.labelLg, color: colors.primary },
  footer: { marginTop: spacing.lg },
  footerText: { ...typography.fine, color: colors.onPrimaryMuted },
  links: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: spacing.sm },
  link: { minHeight: layout.touchTarget, minWidth: layout.touchTarget, justifyContent: "center" },
  linkText: { ...typography.fine, color: colors.onPrimary, textDecorationLine: "underline" },
});
