import { View } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { colors, spacing } from "@/src/theme";
import { ErrorState, FadeSlideIn, Screen } from "@/src/ui";

const ERRORS: Record<string, { title: string; body: string }> = {
  network: { title: "No network", body: "Check your internet connection and try again." },
  auth: { title: "Not signed in", body: "Please sign in with your college email." },
  domain: { title: "Wrong email", body: "Please sign in with your college email." },
  slot_taken: { title: "Slot taken", body: "Someone just booked this slot. Please choose another." },
  already_booked: {
    title: "Already booked today",
    body: "You already have a booking today. Cancel it first to pick a different slot.",
  },
  too_late_cancel: {
    title: "Cancellation closed",
    body: "Cancellation closed before the slot. Contact the sports office.",
  },
  suspended: { title: "Booking paused", body: "Booking is paused because of repeated no-shows." },
  generic: { title: "Something went wrong", body: "Please try again." },
};

export default function ErrorScreen() {
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type?: string }>();
  const info = ERRORS[type ?? "generic"] ?? ERRORS.generic;

  return (
    <Screen bg={colors.surfaceTint}>
      <View style={{ flex: 1, justifyContent: "center", paddingVertical: spacing.huge }}>
        <FadeSlideIn offset={14}>
          <ErrorState
            title={info.title}
            message={info.body}
            onRetry={() => router.back()}
            retryLabel="Go back"
          />
        </FadeSlideIn>
      </View>
    </Screen>
  );
}
