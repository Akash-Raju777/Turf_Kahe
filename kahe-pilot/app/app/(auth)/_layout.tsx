/**
 * Auth group layout.
 *
 * The pre-dashboard flow has its own transition rhythm with premium, smooth animations:
 * - Splash to login: gentle crossfade (400ms)
 * - Login/register: smooth slide from right (340ms)
 * - Forgot password: rise from bottom (380ms)
 * - Verification: soft fade (280ms)
 */
import { Stack } from "expo-router";
import { colors } from "@/src/theme";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "fade",
        animationDuration: 300,
        contentStyle: { backgroundColor: colors.primaryDeep },
      }}
    >
      <Stack.Screen
        name="splash"
        options={{
          animation: "fade",
          animationDuration: 400,
        }}
      />
      <Stack.Screen
        name="login"
        options={{
          animation: "slide_from_right",
          animationDuration: 340,
        }}
      />
      <Stack.Screen
        name="register"
        options={{
          animation: "slide_from_right",
          animationDuration: 340,
        }}
      />
      <Stack.Screen
        name="forgot-password"
        options={{
          animation: "slide_from_bottom",
          animationDuration: 380,
        }}
      />
      <Stack.Screen
        name="verify-email"
        options={{
          animation: "fade",
          animationDuration: 280,
        }}
      />
    </Stack>
  );
}
