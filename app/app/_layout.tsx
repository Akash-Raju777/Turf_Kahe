import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider } from "@/src/auth/session";
import { colors, motion } from "@/src/theme";

/**
 * Root navigator.
 *
 * Pushed screens slide in from the right while fading, tab groups and the auth
 * group cross-fade, and the booking confirmation fades so the success mark owns
 * the transition.
 */
export default function RootLayout() {
  return (
    <SafeAreaProvider>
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
          <Stack.Screen name="(auth)" options={{ animation: "fade", animationDuration: 220 }} />
          <Stack.Screen name="(tabs)" options={{ animation: "fade", animationDuration: 220 }} />
          <Stack.Screen name="(admin)" options={{ animation: "fade", animationDuration: 220 }} />
          <Stack.Screen name="booking/confirmed/[id]" options={{ animation: "fade" }} />
        </Stack>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
