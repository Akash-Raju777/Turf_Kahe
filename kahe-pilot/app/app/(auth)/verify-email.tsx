import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "@/src/theme";
import { getApi } from "@/src/services/api";
import { useSession } from "@/src/auth/session";
import { AppButton, Banner, maskEmail, useReducedMotion } from "@/src/ui";
import { AuthHeader, AuthScreen } from "@/src/ui/auth";

/**
 * Shown after registration, and whenever an unverified account signs in.
 * The account is not considered registered until the college email is verified.
 */
export default function VerifyEmail() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const { state, refreshSession } = useSession();
  const email =
    params.email ?? (state.status === "authenticated" ? state.session.user.email : "");

  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const navigateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (navigateTimer.current) clearTimeout(navigateTimer.current);
    },
    []
  );

  const checkStatus = async () => {
    if (checking) return;
    setChecking(true);
    setError("");
    setNotice("");
    try {
      const result = await getApi().checkEmailVerification();
      if (!result.verified) {
        setError("Not verified yet. Open the link in your college inbox, then check again.");
        return;
      }
      if (result.simulated) {
        setNotice("Email verified.");
      }
      await refreshSession();
      navigateTimer.current = setTimeout(
        () => router.replace("/(tabs)"),
        result.simulated ? 900 : 250
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not check the verification status.");
    } finally {
      setChecking(false);
    }
  };

  const resend = async () => {
    if (resending) return;
    setResending(true);
    setError("");
    setNotice("");
    try {
      await getApi().resendVerificationEmail();
      setNotice("Verification email sent. Check your college inbox and spam folder.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the verification email.");
    } finally {
      setResending(false);
    }
  };

  const switchAccount = async () => {
    await getApi().logout();
    await refreshSession();
    router.replace("/(auth)/login");
  };

  return (
    <AuthScreen
      layout="bottom"
      busy={checking}
      busyLabel="Checking your email…"
      header={
        <AuthHeader
          onBack={() => (router.canGoBack() ? router.back() : router.replace("/(auth)/login"))}
          label="ONE LAST STEP"
        />
      }
    >
      <EnvelopeMark />

      <Text
        style={[
          typography.headlineLg,
          { color: colors.onSurface, marginTop: spacing.lg, letterSpacing: -0.6 },
        ]}
      >
        Verify Your Email
      </Text>
      <Text
        style={[
          typography.bodyMd,
          { color: colors.onSurfaceMuted, marginTop: spacing.xs, lineHeight: 21 },
        ]}
      >
        We have sent a verification link to your registered email address. Verify it to unlock campus
        turf booking.
      </Text>

      {email ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
            alignSelf: "flex-start",
            marginTop: spacing.md,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            borderRadius: radius.full,
            backgroundColor: colors.background,
          }}
        >
          <Ionicons name="at-outline" size={14} color={colors.primary} />
          <Text style={[typography.labelMd, { color: colors.onSurface }]}>{maskEmail(email)}</Text>
        </View>
      ) : null}

      <View style={{ marginTop: spacing.xl, gap: spacing.md }}>
        {notice ? <Banner tone="success" message={notice} /> : null}
        {error ? <Banner tone="error" message={error} /> : null}

        <AppButton
          label="I'VE VERIFIED MY EMAIL"
          onPress={() => void checkStatus()}
          iconRight="refresh-outline"
          disabled={checking}
        />
        <AppButton
          label="Resend Verification Email"
          onPress={() => void resend()}
          variant="secondary"
          disabled={resending || checking}
        />

        <Pressable
          onPress={() => void switchAccount()}
          accessibilityRole="button"
          style={{ alignSelf: "center", paddingVertical: spacing.sm }}
        >
          <Text style={[typography.labelMd, { color: colors.primary }]}>
            Wrong email? Use a different account
          </Text>
        </Pressable>

        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: spacing.sm,
            marginTop: spacing.xs,
            paddingTop: spacing.md,
            borderTopWidth: 1,
            borderTopColor: colors.outlineVariant,
          }}
        >
          <Ionicons
            name="information-circle-outline"
            size={15}
            color={colors.primary}
            style={{ marginTop: 1 }}
          />
          <Text style={[typography.fine, { color: colors.onSurfaceMuted, flex: 1, lineHeight: 17 }]}>
            You can close the app and verify later — signing in again brings you back here. Booking
            stays locked until the email is verified.
          </Text>
        </View>
      </View>
    </AuthScreen>
  );
}

/** Envelope with a soft pulse ring and a slow float. */
function EnvelopeMark() {
  const reduced = useReducedMotion();
  const [ring] = useState(() => new Animated.Value(0));
  const [float] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) return;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(ring, {
          toValue: 1,
          duration: 1900,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(ring, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    const drift = Animated.loop(
      Animated.sequence([
        Animated.timing(float, {
          toValue: 1,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(float, {
          toValue: 0,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    drift.start();
    return () => {
      pulse.stop();
      drift.stop();
    };
  }, [float, reduced, ring]);

  return (
    <View style={{ height: 96, alignItems: "center", justifyContent: "center" }}>
      <Animated.View
        style={{
          position: "absolute",
          width: 88,
          height: 88,
          borderRadius: 44,
          backgroundColor: colors.surfaceContainer,
          opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
          transform: [
            { scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.35] }) },
          ],
        }}
      />
      <Animated.View
        style={{
          width: 76,
          height: 76,
          borderRadius: 26,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.outlineVariant,
          transform: [
            { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [2, -4] }) },
          ],
        }}
      >
        <Ionicons name="mail-outline" size={32} color={colors.primary} />
      </Animated.View>
    </View>
  );
}
