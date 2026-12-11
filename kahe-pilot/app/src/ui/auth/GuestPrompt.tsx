import { Modal, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, shadows, spacing, typography } from "../../theme";
import { AppButton } from "../Buttons";

/**
 * Premium sign-in prompt shown when a guest reaches a student-only action
 * (booking, cancelling, history). "Continue Browsing" simply closes it, so the
 * guest stays exactly where they were.
 */
export function GuestPrompt({
  visible,
  onSignIn,
  onContinue,
  title = "Sign in to book",
  message = "Sign in with your verified KAHE college email to book a turf.",
}: {
  visible: boolean;
  onSignIn: () => void;
  onContinue: () => void;
  title?: string;
  message?: string;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onContinue}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: colors.overlay,
          justifyContent: "center",
          padding: spacing.page,
        }}
      >
        <Pressable
          style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
          onPress={onContinue}
          accessibilityRole="button"
          accessibilityLabel="Continue browsing"
        />

        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: radius.xxl,
            padding: spacing.xl,
            gap: spacing.sm,
            ...shadows.lg,
          }}
          accessibilityViewIsModal
        >
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: 23,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: colors.surfaceContainer,
              marginBottom: spacing.xs,
            }}
          >
            <Ionicons name="lock-closed-outline" size={21} color={colors.primary} />
          </View>

          <Text style={[typography.headlineMd, { color: colors.onSurface }]}>{title}</Text>
          <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted, lineHeight: 20 }]}>
            {message}
          </Text>

          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            <AppButton label="Sign in" onPress={onSignIn} iconRight="arrow-forward" />
            <AppButton label="Keep browsing" onPress={onContinue} variant="outline" size="sm" />
          </View>
        </View>
      </View>
    </Modal>
  );
}
