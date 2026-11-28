/**
 * Cold-start entry point.
 *
 * Renders the animated brand splash, then routes exactly once based on the
 * resolved session and the persisted onboarding flag:
 *
 *   authenticated → admin / verify-email / tabs   (unchanged app routing)
 *   guest         → tabs                          (guests browse read-only)
 *   loading       → wait, with a 2s safety fallback so we can never hang
 *   unauth/error  → onboarding (first run) or login
 *
 * Every exit uses `router.replace`, so the splash never stacks in history and
 * the back button cannot return to it.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import { useSession } from "@/src/auth/session";
import { getApi } from "@/src/services/api";
import { AnimatedSplash } from "@/src/features/splash/AnimatedSplash";

type Destination =
  | { replace: "/(admin)" | "/(tabs)" | "/(auth)/verify-email" | "/(auth)/login" | "/onboarding" }
  | null;

export default function Index() {
  const router = useRouter();
  const { state } = useSession();
  const [splashDone, setSplashDone] = useState(false);
  const navigated = useRef(false);

  /** Compute the single destination for the current session + onboarding state. */
  const resolve = useCallback(async (): Promise<Destination> => {
    if (state.status === "loading") return null;

    if (state.status === "authenticated") {
      const user = state.session.user;
      if (user.role === "admin") return { replace: "/(admin)" };
      if (user.emailVerified === false) return { replace: "/(auth)/verify-email" };
      return { replace: "/(tabs)" };
    }

    if (state.status === "guest") return { replace: "/(tabs)" };

    // error or unauthenticated → onboarding on first run, otherwise login.
    const seen = await getApi().getOnboardingSeen();
    return { replace: seen ? "/(auth)/login" : "/onboarding" };
  }, [state]);

  const navigate = useCallback(
    (destination: Destination) => {
      if (!destination || navigated.current) return;
      navigated.current = true;
      router.replace(destination.replace);
    },
    [router]
  );

  // Splash finished: try to route as soon as the session resolves.
  useEffect(() => {
    if (!splashDone) return;
    let cancelled = false;
    resolve()
      .then((destination) => {
        if (!cancelled) navigate(destination);
      })
      .catch(() => {
        // Never trap the user: fall back to login if resolution fails.
        if (!cancelled) navigate({ replace: "/(auth)/login" });
      });
    return () => {
      cancelled = true;
    };
  }, [navigate, resolve, splashDone]);

  // Safety net: if the session is still loading after the splash, leave anyway.
  useEffect(() => {
    if (!splashDone) return;
    const timer = setTimeout(() => {
      resolve()
        .then((destination) => navigate(destination ?? { replace: "/(auth)/login" }))
        .catch(() => navigate({ replace: "/(auth)/login" }));
    }, 2000);
    return () => clearTimeout(timer);
  }, [navigate, resolve, splashDone]);

  if (!splashDone) {
    return <AnimatedSplash onDone={() => setSplashDone(true)} />;
  }

  // Brief blank frame while the destination resolves; keeps the green→white
  // hand-off clean instead of flashing the old screen.
  return null;
}
