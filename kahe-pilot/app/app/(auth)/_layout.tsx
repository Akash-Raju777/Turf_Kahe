/**
 * Auth group layout.
 *
 * The pre-dashboard flow has its own transition rhythm: the welcome screen and
 * verification fade, login slides in from the right, registration slides in as a
 * full step flow and password recovery rises from the bottom.
 */
import { Stack } from "expo-router";
import { colors } from "@/src/theme";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "fade",
        animationDuration: 240,
        contentStyle: { backgroundColor: colors.primaryDeep },
      }}
    >
      <Stack.Screen name="splash" options={{ animation: "fade" }} />
      <Stack.Screen name="login" options={{ animation: "slide_from_right" }} />
      <Stack.Screen name="register" options={{ animation: "slide_from_right" }} />
      <Stack.Screen name="forgot-password" options={{ animation: "slide_from_bottom" }} />
      <Stack.Screen name="verify-email" options={{ animation: "fade" }} />
    </Stack>
  );
}
