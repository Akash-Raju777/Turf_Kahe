import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { colors, motion, radius, shadows, spacing, typography } from "@/src/theme";
import { ALLOWED_EMAIL_DOMAIN, isTestAdminSignInEnabled } from "@/src/config";
import { getApi, HttpApiError } from "@/src/services/api";
import { useSession } from "@/src/auth/session";
import { collegeEmailProblem, loginPasswordProblem } from "@/src/validation/fields";
import { Banner, FadeSlideIn, PressableScale, useReducedMotion } from "@/src/ui";
import { AuthField, AuthHeader, AuthScreen, BrandMark } from "@/src/ui/auth";

type FieldErrors = { email?: string; password?: string };

function authErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Could not complete the request. Please try again.";
}

/**
 * The sign-in button: one green pill, a white arrow in a bubble, and a band of
 * light that crosses it every few seconds. Pressed, it dips a little.
 */
function LoginButton({
  label,
  loading,
  disabled,
  onPress,
}: {
  label: string;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const sheen = useSharedValue(0);
  const glow = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      sheen.value = 0;
      glow.value = 0;
      return;
    }
    sheen.value = withDelay(
      1200,
      withRepeat(withTiming(1, { duration: 5200, easing: Easing.bezier(0.4, 0, 0.2, 1) }), -1, false)
    );
    // Subtle pulsing glow
    glow.value = withDelay(
      800,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 2400, easing: Easing.bezier(0.37, 0, 0.63, 1) }),
          withTiming(0, { duration: 2400, easing: Easing.bezier(0.37, 0, 0.63, 1) })
        ),
        -1,
        false
      )
    );
    return () => {
      cancelAnimation(sheen);
      cancelAnimation(glow);
    };
  }, [reduced, sheen, glow]);

  const sheenStyle = useAnimatedStyle(() => {
    'worklet';
    const s = sheen.value;
    return {
      opacity: s <= 0 || s >= 1 ? 0 : Math.sin(Math.PI * Math.pow(s, 0.9)) * 0.22,
      transform: [{ translateX: -120 + s * (width + 120) }, { rotate: "18deg" }],
    };
  });

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value * 0.18,
    transform: [{ scale: 1 + glow.value * 0.03 }],
  }));

  return (
    <View style={{ position: 'relative' }}>
      {/* Pulsing glow ring */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            top: -3,
            left: -3,
            right: -3,
            bottom: -3,
            borderRadius: radius.full,
            backgroundColor: colors.primary,
          },
          glowStyle,
        ]}
      />
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Signs you in with your college email and password"
        onPress={onPress}
        disabled={disabled}
        scaleTo={motion.landingPressScale}
        style={{
          minHeight: 56,
          borderRadius: radius.full,
          backgroundColor: colors.primary,
          justifyContent: "center",
          overflow: "hidden",
          opacity: disabled ? 0.85 : 1,
          ...shadows.lg,
        }}
      >
        <Animated.View pointerEvents="none" style={[styles.ctaSheen, sheenStyle]}>
          <LinearGradient
            colors={[
              colors.primaryDeep,
              colors.primary,
              colors.onPrimary,
              colors.primary,
              colors.primaryDeep,
            ]}
            locations={[0, 0.3, 0.5, 0.7, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1 }}
          />
        </Animated.View>

        <View style={styles.ctaInner}>
          <View style={{ width: 26 }} />
          {loading ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <Text style={[typography.labelLg, { color: colors.onPrimary, letterSpacing: 0.3 }]}>{label}</Text>
          )}
          <View style={styles.ctaBubble}>
            <Ionicons name="arrow-forward" size={15} color={colors.primary} />
          </View>
        </View>
      </PressableScale>
    </View>
  );
}

/**
 * Login — one calm, branded sign-in surface.
 *
 * A deep green head carries the crest, the campus name and a soft light scene.
 * The white sheet rises over it and holds the form, so the page reads as brand
 * first, action second. Every part enters in order: head, sheet, fields, button.
 */
export default function Login() {
  const router = useRouter();
  const { refreshSession, startGuest } = useSession();
  const actionInProgress = useRef(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);

  /** After any successful sign-in: admins, unverified students, students. */
  async function enter(result: {
    user: { role: "student" | "admin"; emailVerified?: boolean; email: string };
  }) {
    await refreshSession();
    if (result.user.role === "admin") {
      router.replace("/(admin)");
      return;
    }
    if (result.user.emailVerified === false) {
      router.replace({
        pathname: "/(auth)/verify-email",
        params: { email: result.user.email },
      });
      return;
    }
    router.replace("/(tabs)");
  }

  const login = useCallback(
    async (mode: "student" | "admin") => {
      if (actionInProgress.current) return;
      setError("");
      setFieldErrors({});

      const nextErrors: FieldErrors = {};
      const emailProblem = collegeEmailProblem(email, ALLOWED_EMAIL_DOMAIN);
      const passwordProblem = loginPasswordProblem(password);
      if (emailProblem) nextErrors.email = emailProblem;
      if (passwordProblem) nextErrors.password = passwordProblem;
      if (Object.keys(nextErrors).length > 0) {
        setFieldErrors(nextErrors);
        return;
      }
      const trimmedEmail = email.trim().toLowerCase();

      actionInProgress.current = true;
      setLoading(true);
      try {
        const result =
          mode === "admin"
            ? await getApi().loginWithTestAdmin(trimmedEmail, password)
            : await getApi().loginWithEmail(trimmedEmail, password);
        await enter(result);
      } catch (e) {
        if (e instanceof HttpApiError && Object.keys(e.fieldErrors).length > 0) {
          setFieldErrors({ email: e.fieldErrors.email, password: e.fieldErrors.password });
        }
        setError(authErrorMessage(e));
      } finally {
        actionInProgress.current = false;
        setLoading(false);
      }
    },
    [email, password, enter]
  );

  /**
   * Guest access is local only: no network or user record.
   * It simply stores a typed guest session and opens the existing Dashboard.
   */
  const exploreAsGuest = useCallback(async () => {
    if (actionInProgress.current) return;
    actionInProgress.current = true;
    setGuestLoading(true);
    setError("");
    try {
      await startGuest();
      router.replace("/(tabs)");
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      actionInProgress.current = false;
      setGuestLoading(false);
    }
  }, [router, startGuest]);

  const busy = loading || guestLoading;

  return (
    <AuthScreen
      layout="sheet"
      header={
        <AuthHeader
          onBack={() => (router.canGoBack() ? router.back() : router.replace("/(auth)/splash"))}
          label="SIGN IN"
        />
      }
      brand={
        <View style={styles.brandRow}>
          <BrandMark size={56} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[typography.titleMd, { color: colors.onPrimary }]} numberOfLines={1}>
              KAHE Turf
            </Text>
            <Text
              style={[typography.fine, { color: colors.onPrimaryMuted, marginTop: 3, lineHeight: 15 }]}
              numberOfLines={2}
            >
              Karpagam Academy of Higher Education
            </Text>
          </View>
        </View>
      }
      busy={busy}
      busyLabel={guestLoading ? "Opening guest mode…" : "Signing you in…"}
    >
      <FadeSlideIn offset={8} duration={420}>
        <Text style={[typography.display, { color: colors.onSurface }]}>Welcome back.</Text>
        <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted, marginTop: 6 }]}>
          Sign in with your college account to book a slot.
        </Text>
      </FadeSlideIn>

      <FadeSlideIn delay={80} offset={8} duration={380} style={{ gap: spacing.md, marginTop: spacing.xl }}>
        <AuthField
          label="College email"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (fieldErrors.email) setFieldErrors((current) => ({ ...current, email: undefined }));
          }}
          placeholder={`name@${ALLOWED_EMAIL_DOMAIN}`}
          icon="mail-outline"
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          error={fieldErrors.email}
          editable={!busy}
        />
        <AuthField
          label="Password"
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            if (fieldErrors.password) {
              setFieldErrors((current) => ({ ...current, password: undefined }));
            }
          }}
          placeholder="Enter your password"
          icon="lock-closed-outline"
          secure
          autoComplete="password"
          textContentType="password"
          error={fieldErrors.password}
          editable={!busy}
          returnKeyType="go"
          onSubmitEditing={() => void login("student")}
        />

        <Pressable
          onPress={() => router.push("/(auth)/forgot-password")}
          accessibilityRole="button"
          hitSlop={8}
          style={styles.forgot}
        >
          <Text style={[typography.labelMd, { color: colors.primary }]}>Forgot password?</Text>
          <Ionicons name="chevron-forward" size={13} color={colors.primary} />
        </Pressable>
      </FadeSlideIn>

      {error ? (
        <FadeSlideIn offset={-4} duration={320} style={{ marginTop: spacing.md }}>
          <Banner
            tone="error"
            message={error}
            style={{
              borderRadius: radius.md,
              backgroundColor: colors.errorSoft,
              padding: spacing.md,
            }}
          />
        </FadeSlideIn>
      ) : null}

      <FadeSlideIn delay={150} offset={8} duration={380} style={{ marginTop: spacing.xl, gap: spacing.md }}>
        <LoginButton
          label="LOGIN"
          loading={loading}
          disabled={busy}
          onPress={() => void login("student")}
        />

        <View style={styles.newRow}>
          <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]}>New to KAHE Turf?</Text>
          <Pressable
            onPress={() => router.push("/(auth)/register")}
            accessibilityRole="button"
            accessibilityLabel="Create an account"
            hitSlop={8}
          >
            <Text style={[typography.labelMd, { color: colors.primary }]}>Create an account</Text>
          </Pressable>
        </View>

        {isTestAdminSignInEnabled() ? (
          <Pressable
            onPress={() => void login("admin")}
            accessibilityRole="button"
            style={styles.staffLink}
          >
            <Text style={[typography.fine, { color: colors.onSurfaceDisabled }]}>
              KAHE staff sign in
            </Text>
          </Pressable>
        ) : null}
      </FadeSlideIn>

      {/* A quiet rule, then guest access: deliberately secondary to LOGIN. */}
      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={[typography.fine, { color: colors.onSurfaceDisabled }]}>or</Text>
        <View style={styles.dividerLine} />
      </View>

      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Explore as guest"
        accessibilityHint="Browse turfs and slot availability without signing in"
        onPress={() => void exploreAsGuest()}
        scaleTo={motion.landingPressScale}
        style={[styles.guest, { ...shadows.sm }]}
      >
        <Ionicons name="compass-outline" size={18} color={colors.primary} />
        <Text style={[typography.labelMd, { color: colors.primary, flex: 1 }]}>Explore as guest</Text>
        <Ionicons name="arrow-forward" size={15} color={colors.primary} />
      </PressableScale>

      <View style={styles.verifiedRow}>
        <Ionicons name="shield-checkmark-outline" size={13} color={colors.onSurfaceMuted} />
        <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>
          Verified @{ALLOWED_EMAIL_DOMAIN} accounts only
        </Text>
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  ctaInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    minHeight: 56,
  },
  ctaBubble: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  ctaSheen: { position: "absolute", top: -40, bottom: -40, width: 120 },
  forgot: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    alignSelf: "flex-end",
    marginTop: -spacing.xs,
  },
  newRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  staffLink: { alignItems: "center", paddingVertical: spacing.xs },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
  },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant },
  guest: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surface,
  },
  verifiedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
});
