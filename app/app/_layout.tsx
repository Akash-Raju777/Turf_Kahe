import * as SplashScreen from "expo-splash-screen";
import { Stack } from "expo-router";
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider } from "@/src/auth/session";
import { colors, motion } from "@/src/theme";

// Keep the native (green) splash up until the first React frame is ready, so
// there is no white flash between the OS splash and the animated splash.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

/**
 * Root navigator.
 *
 * Pushed screens slide in from the right while fading, tab groups and the auth
 * group cross-fade, and the booking confirmation fades so the success mark owns
 * the transition.
 */
export default function RootLayout() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <SessionProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "slide_from_right",
            animationDuration: motion.base,
            gestureEnabled: true,
            contentStyle: { backgroundColor: colors.surfaceTint },
          }}
        >
          <Stack.Screen name="index" options={{ animation: "none" }} />
          <Stack.Screen name="onboarding" options={{ animation: "fade", animationDuration: 220 }} />
          <Stack.Screen name="(auth)" options={{ animation: "fade", animationDuration: 220 }} />
          <Stack.Screen name="(tabs)" options={{ animation: "fade", animationDuration: 220 }} />
          <Stack.Screen name="(admin)" options={{ animation: "fade", animationDuration: 220 }} />
          <Stack.Screen name="booking/confirmed/[id]" options={{ animation: "fade" }} />
        </Stack>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
