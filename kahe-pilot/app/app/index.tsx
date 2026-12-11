import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSession } from "@/src/auth/session";
import { colors } from "@/src/theme";

/**
 * Entry route. It only waits for the saved session, then sends the user on.
 *
 * The wait is painted in the same deep green the Get Started page starts on, so
 * the route into it is invisible: no flash, no fade from black, no second
 * splash. The launch film plays inside the Get Started page itself.
 */
export default function Index() {
  const router = useRouter();
  const { state } = useSession();
  const navigated = useRef(false);

  useEffect(() => {
    if (state.status === "loading" || navigated.current) return;
    navigated.current = true;

    if (state.status === "error") {
      // The saved session could not be checked (for example, no connection).
      // Show the welcome page instead of leaving the user on a blank screen;
      // the session bar still offers Retry.
      router.replace("/(auth)/splash");
    } else if (state.status === "authenticated") {
      const { user } = state.session;
      if (user.role === "admin") router.replace("/(admin)");
      else if (user.emailVerified === false) router.replace("/(auth)/verify-email");
      else router.replace("/(tabs)");
    } else if (state.status === "guest") {
      router.replace("/(tabs)");
    } else {
      router.replace("/(auth)/splash");
    }
  }, [router, state]);

  // Return a fully opaque green view to prevent any flicker
  // This matches the splash screen's primaryDeep color exactly
  return (
    <View style={styles.waiting}>
      <View style={{ flex: 1, backgroundColor: colors.primaryDeep }} />
    </View>
  );
}

const styles = StyleSheet.create({
  waiting: { flex: 1, backgroundColor: colors.primaryDeep },
});
