import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { colors, spacing, typography } from "@/src/theme";
import { ALLOWED_EMAIL_DOMAIN } from "@/src/config";
import { AppButton, Banner, FadeSlideIn } from "@/src/ui";
import { AuthField, AuthHeader, AuthScreen, BrandMark } from "@/src/ui/auth";

export default function ForgotPassword() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const loading = false;

  const submit = () => {
    setError("");
    setMessage("");
    if (!email.trim().toLowerCase().endsWith(`@${ALLOWED_EMAIL_DOMAIN}`)) {
      setError(`Use your @${ALLOWED_EMAIL_DOMAIN} college email.`);
      return;
    }
    setError("Password reset is unavailable.");
  };

  const sent = message.length > 0;

  return (
    <AuthScreen
      layout="center"
      header={<AuthHeader onBack={() => router.back()} label="ACCOUNT RECOVERY" />}
      busy={loading}
      busyLabel="Sending reset link…"
    >
      <FadeSlideIn offset={12}>
      <BrandMark size={48} />

      <Text
        style={[typography.headlineLg, { color: colors.onSurface, marginTop: spacing.lg }]}
      >
        {sent ? "Check your inbox." : "Forgot your password?"}
      </Text>
      <Text
        style={[
          typography.bodyMd,
          { color: colors.onSurfaceMuted, marginTop: spacing.xs, lineHeight: 21 },
        ]}
      >
        {sent
          ? "If an account exists for that address, a secure reset link is on its way. The link expires in one hour."
          : "Enter your registered college email address and we will send you a password reset link."}
      </Text>

      {sent ? (
        <View style={{ marginTop: spacing.xl, gap: spacing.lg }}>
          <View style={{ gap: 4 }}>
            <Text style={[typography.labelSm, { color: colors.onSurfaceMuted, letterSpacing: 0.6 }]}>
              RESET LINK SENT TO
            </Text>
            <Text style={[typography.bodyLg, { color: colors.onSurface }]} numberOfLines={1}>
              {message}
            </Text>
          </View>

          <AppButton label="BACK TO LOGIN" onPress={() => router.replace("/(auth)/login")} iconRight="arrow-forward" />
          <Pressable
            onPress={() => {
              setMessage("");
              setEmail("");
            }}
            accessibilityRole="button"
            style={{ alignSelf: "center", paddingVertical: spacing.sm }}
          >
            <Text style={[typography.labelMd, { color: colors.primary }]}>Use a different email</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ marginTop: spacing.xl, gap: spacing.lg }}>
          <AuthField
            label="College Email"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              setError("");
            }}
            placeholder={`name@${ALLOWED_EMAIL_DOMAIN}`}
            icon="mail-outline"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={() => void submit()}
            editable={!loading}
          />

          {error ? <Banner tone="error" message={error} /> : null}

          <AppButton
            label="SEND RESET LINK"
            onPress={() => void submit()}
            iconRight="paper-plane-outline"
            disabled={loading}
          />

          <Text style={[typography.fine, { color: colors.onSurfaceMuted, lineHeight: 17 }]}>
            Only verified @{ALLOWED_EMAIL_DOMAIN} addresses can receive a reset link.
          </Text>
        </View>
      )}
      </FadeSlideIn>
    </AuthScreen>
  );
}
