import { useRef, useState, useCallback } from "react";
import {
  Pressable,
  Text,
  View,
  Animated,
  Easing,
  StyleSheet,
  TextInput,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography, shadows, motion } from "@/src/theme";
import { ALLOWED_EMAIL_DOMAIN, isTestAdminSignInEnabled } from "@/src/config";
import { getApi } from "@/src/services/api";
import { authErrorMessage } from "@/src/services/firebase";
import { useSession } from "@/src/auth/session";
import { AppButton, Banner, FadeSlideIn, PressableScale } from "@/src/ui";
import { AuthField, AuthHeader, AuthScreen, BrandMark } from "@/src/ui/auth";

type FieldErrors = { email?: string; password?: string };

/**
 * Login — compact, balanced composition.
 *
 * The campus photograph fills the top ~30% and carries the brand; the white sheet
 * underneath owns the rest of the screen, so the form is never pushed down by an
 * empty green block. Flex ratios + safe-area insets mean the same composition
 * works on a 640 dp phone and a 900 dp one.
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

  const login = useCallback(
    async (mode: "student" | "admin") => {
      if (actionInProgress.current) return;
      setError("");
      setFieldErrors({});

      const trimmedEmail = email.trim().toLowerCase();
      const nextErrors: FieldErrors = {};
      if (!trimmedEmail) {
        nextErrors.email = "Enter your college email.";
      } else if (!trimmedEmail.endsWith(`@${ALLOWED_EMAIL_DOMAIN}`)) {
        nextErrors.email = `Use your @${ALLOWED_EMAIL_DOMAIN} college email.`;
      }
      if (!password) nextErrors.password = "Enter your password.";
      if (Object.keys(nextErrors).length > 0) {
        setFieldErrors(nextErrors);
        return;
      }

      actionInProgress.current = true;
      setLoading(true);
      try {
        const result =
          mode === "admin"
            ? await getApi().loginWithTestAdmin(trimmedEmail, password)
            : await getApi().loginWithEmail(trimmedEmail, password);
        await enter(result);
      } catch (e) {
        setError(authErrorMessage(e));
      } finally {
        actionInProgress.current = false;
        setLoading(false);
      }
    },
    [email, password]
  );

  /** After any successful sign-in: admins, unverified students, students. */
  const enter = async (result: {
    user: { role: "student" | "admin"; emailVerified?: boolean; email: string };
  }) => {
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
  };

  const loginWithGoogle = useCallback(
    async () => {
      if (actionInProgress.current) return;
      actionInProgress.current = true;
      setLoading(true);
      setError("");
      try {
        const result = await getApi().loginWithGoogle();
        await enter(result);
      } catch (e) {
        setError(authErrorMessage(e));
      } finally {
        actionInProgress.current = false;
        setLoading(false);
      }
    },
    []
  );

  /**
   * Guest access is local only: no Firebase call, no network, no user record.
   * It simply stores a typed guest session and opens the existing Dashboard.
   */
  const exploreAsGuest = useCallback(
    async () => {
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
    },
    []
  );

  const busy = loading || guestLoading;

  return (
    <AuthScreen
      layout="sheet"
      backdropImage={require("../../assets/login-bg.webp")}
      header={<AuthHeader onBack={() => router.replace("/(auth)/splash")} />}
      brand={
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
          <BrandMark size={52} />
          <View style={{ flex: 1 }}>
            <Text
              style={[typography.labelMd, { color: colors.onPrimary, letterSpacing: 0.2 }]}
              numberOfLines={1}
            >
              KAHE Campus Turf
            </Text>
            <Text
              style={[typography.fine, { color: "rgba(255,255,255,0.78)", marginTop: 2 }]}
              numberOfLines={1}
            >
              Official campus sports booking
            </Text>
          </View>
        </View>
      }
      busy={busy}
      busyLabel={guestLoading ? "Opening guest mode…" : "Signing you in…"}
    >
      <FadeSlideIn offset={12}>
        <Text
          style={{
            color: colors.onSurface,
            fontSize: 30,
            lineHeight: 36,
            fontWeight: "700",
            letterSpacing: -1,
          }}
        >
          Welcome Back.
        </Text>
        <Text
          style={[typography.bodyMd, { color: colors.onSurfaceMuted, lineHeight: 21, marginTop: 4 }]}
        >
          Sign in to continue your campus sports experience.
        </Text>
      </FadeSlideIn>

      <FadeSlideIn delay={90} offset={12} style={{ gap: spacing.lg, marginTop: spacing.xl }}>
        <AuthField
          label="College Email"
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
          style={{ alignSelf: "flex-end", marginTop: -spacing.sm }}
        >
          <Text style={[typography.labelMd, { color: colors.primary }]}>Forgot Password?</Text>
        </Pressable>
      </FadeSlideIn>

      {error ? (
        <Banner
          tone="error"
          message={error}
          style={[
            { marginTop: spacing.md },
            {
              borderRadius: radius.md,
              backgroundColor: colors.errorSoft,
              padding: spacing.md,
            },
          ]}
        />
      ) : null}

      <FadeSlideIn delay={170} offset={12} style={{ marginTop: spacing.lg, gap: spacing.md }}>
        <AppButton
          label="LOGIN"
          onPress={() => void login("student")}
          iconRight="arrow-forward"
          disabled={busy}
          loading={loading}
          style={{
            borderRadius: radius.lg,
            backgroundColor: colors.primary,
            ...shadows.sm,
          }}
        />

        {isTestAdminSignInEnabled() ? (
          <Pressable
            onPress={() => void login("admin")}
            disabled={busy}
            accessibilityRole="button"
            style={{
              alignItems: "center",
              paddingVertical: spacing.xs,
              marginTop: spacing.xs,
            }}
          >
            <Text style={[typography.fine, { color: colors.onSurfaceDisabled }]}>
              Sports Office staff sign in (development — email + password required)
            </Text>
          </Pressable>
        ) : null}

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 5,
            marginTop: spacing.xs,
          }}
        >
          <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]}>
            New to KAHE Turf?
          </Text>
          <Pressable
            onPress={() => router.push("/(auth)/register")}
            accessibilityRole="button"
            accessibilityLabel="Create an account"
            hitSlop={8}
          >
            <Text style={[typography.labelMd, { color: colors.primary }]}>Create an Account</Text>
          </Pressable>
        </View>
      </FadeSlideIn>

      {/* Guest access: deliberately secondary to LOGIN. */}
      <View
        style={{
          marginTop: spacing.xl,
          paddingTop: spacing.lg,
          borderTopWidth: 1,
          borderTopColor: colors.outlineVariant,
          gap: spacing.md,
        }}
      >
        <View style={{ alignItems: "center" }}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Explore as guest"
            accessibilityHint="Browse turfs and slot availability without signing in"
            onPress={() => void exploreAsGuest()}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
                height: 44,
                paddingHorizontal: spacing.lg,
                borderRadius: radius.full,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.outlineVariant,
              }}
            >
              <Ionicons name="compass-outline" size={16} color={colors.primary} />
              <Text style={[typography.labelMd, { color: colors.primary }]}>Explore as Guest</Text>
              <Ionicons name="arrow-forward" size={14} color={colors.primary} />
            </View>
          </PressableScale>
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: spacing.sm,
          }}
        >
          <Ionicons name="shield-checkmark-outline" size={13} color={colors.onSurfaceMuted} />
          <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>
            Verified @{ALLOWED_EMAIL_DOMAIN} accounts only
          </Text>
        </View>
      </View>
    </AuthScreen>
  );
}
