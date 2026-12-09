import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSession } from "@/src/auth/session";
import { AnimatedSplash } from "@/src/features/splash/AnimatedSplash";
import { colors } from "@/src/theme";

export default function Index() {
  const router = useRouter();
  const { state } = useSession();
  const [splashDone, setSplashDone] = useState(false);
  const navigated = useRef(false);

  useEffect(() => {
    if (!splashDone || state.status === "loading" || state.status === "error" || navigated.current) return;
    navigated.current = true;

    if (state.status === "authenticated") {
      const { user } = state.session;
      if (user.role === "admin") router.replace("/(admin)");
      else if (user.emailVerified === false) router.replace("/(auth)/verify-email");
      else router.replace("/(tabs)");
    } else if (state.status === "guest") {
      router.replace("/(tabs)");
    } else {
      router.replace("/landing");
    }
  }, [router, splashDone, state]);

  if (!splashDone) return <AnimatedSplash onDone={() => setSplashDone(true)} />;

  return <View style={styles.waiting} />;
}

const styles = StyleSheet.create({
  waiting: { flex: 1, backgroundColor: colors.primary },
});
