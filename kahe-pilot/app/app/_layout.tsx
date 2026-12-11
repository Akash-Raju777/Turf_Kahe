import { useEffect, type ReactNode } from "react";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from "@expo-google-fonts/inter";
import { Stack, useRouter, useSegments } from "expo-router";
import { StyleSheet, View } from "react-native";
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider, useSession } from "@/src/auth/session";
import { decideRoute, toGuardInput } from "@/src/auth/routeGuard";
import { colors, motion } from "@/src/theme";

// Keep the native (green) splash up until the first React frame is ready, so
// there is no white flash between the OS splash and the animated splash.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

/**
 * Root navigator.
 *
 * Fonts gate the whole tree: the native splash stays up until Inter is loaded
 * (or has failed — in that case the system sans takes over rather than leaving
 * the app on the splash screen forever). Pushed screens slide in from the right
 * while fading, tab groups and the auth group cross-fade, and the booking
 * confirmation fades so the success mark owns the transition.
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  const ready = fontsLoaded || fontError;

  // This file holds the native splash back, so it must release it again. It is
  // released on the first frame that can actually be drawn, and a timer guards
  // the case where fonts never resolve.
  useEffect(() => {
    if (!ready) return;
    // Hide splash screen immediately when fonts are ready to prevent flicker
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => undefined);
    }, 10);
    return () => clearTimeout(timer);
  }, [ready]);

  useEffect(() => {
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => undefined);
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  if (!ready) return null;

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <SessionProvider>
        <AuthGate>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: "slide_from_right",
              animationDuration: motion.base,
              gestureEnabled: true,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="index" options={{ animation: "none" }} />
            {/* Short fade so the launch screen hands over to the welcome without a beat. */}
            <Stack.Screen name="(auth)" options={{ animation: "fade", animationDuration: 180 }} />
            <Stack.Screen name="(tabs)" options={{ animation: "fade", animationDuration: 220 }} />
            <Stack.Screen name="(admin)" options={{ animation: "fade", animationDuration: 220 }} />
            <Stack.Screen name="booking/confirmed/[id]" options={{ animation: "fade" }} />
          </Stack>
        </AuthGate>
      </SessionProvider>
    </SafeAreaProvider>
  );
}

/**
 * Route protection.
 *
 * One pure decision (`src/auth/routeGuard.ts`) classifies the current route and
 * the session, and this component enforces it for every group at once: the tab
 * screens, the staff screens and the direct links (turf, booking, profile) that
 * sit outside any group. While the saved session is still loading — or while a
 * redirect has been decided but has not run yet — the gate paints the brand
 * colour over the navigator, so protected content is never visible, not even
 * for one frame.
 *
 * This is a convenience, not the security boundary. A direct API request with a
 * stolen token is refused by the server; the gate only stops the app from
 * showing a screen whose data the API would refuse to send.
 */
function AuthGate({ children }: { children: ReactNode }) {
  const { state } = useSession();
  const segments = useSegments();
  const router = useRouter();
  const decision = decideRoute(toGuardInput(state), segments);
  const href = decision.type === "redirect" ? decision.href : null;

  useEffect(() => {
    if (href === null) return;
    router.replace(href);
  }, [href, router]);

  return (
    <View style={styles.gateHost}>
      {children}
      {decision.type === "allow" ? null : <View style={styles.gate} />}
    </View>
  );
}

const styles = StyleSheet.create({
  gateHost: { flex: 1 },
  gate: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.primaryDeep,
  },
});
