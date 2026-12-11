import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { getApi, subscribeToApiConnection, subscribeToApiSessionExpiration } from "@/src/services/api";
import { colors, spacing } from "@/src/theme";
import { AuthenticatedSession, GuestSession, Session } from "@/src/types";
import { AppButton } from "@/src/ui/Buttons";
import { Banner, LoadingIndicator } from "@/src/ui/States";

export type SessionState =
  | { status: "loading" }
  | { status: "unauthenticated" }
  | { status: "guest"; session: GuestSession }
  | { status: "authenticated"; session: AuthenticatedSession }
  | { status: "error"; message: string };

type SessionContextValue = {
  state: SessionState;
  refreshSession: () => Promise<Session | null>;
  /** Starts a read-only guest session using the selected adapter. */
  startGuest: () => Promise<GuestSession>;
  /** Clears a guest session so the user can sign in normally. */
  endGuest: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

function toState(session: Session | null): SessionState {
  if (!session) return { status: "unauthenticated" };
  return session.mode === "guest"
    ? { status: "guest", session }
    : { status: "authenticated", session };
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "loading" });
  const [unreachable, setUnreachable] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const revision = useRef(0);

  const refreshSession = useCallback(async () => {
    const request = ++revision.current;
    try {
      const session = await getApi().getSession();
      if (request === revision.current) {
        setState(toState(session));
        setRestoreError(null);
      }
      return session;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not load your session.";
      if (request === revision.current) {
        // A transient refresh failure should not sign out an existing session.
        setState((previous) => previous.status === "authenticated" || previous.status === "guest"
          ? previous : { status: "error", message });
      }
      throw error;
    }
  }, []);

  useEffect(() => {
    let active = true;
    let restoring = true;
    const invalidatePendingRefresh = () => { revision.current++; };
    const stopConnection = subscribeToApiConnection(setUnreachable);
    const stopExpiration = subscribeToApiSessionExpiration(() => {
      invalidatePendingRefresh();
      setState({ status: "unauthenticated" });
      setRestoreError(null);
      // On cold start, let the splash route after it finishes.
      if (!restoring) router.replace("/(auth)/splash");
    });
    const initial = refreshSession();
    const request = revision.current;
    void initial.catch((error: unknown) => {
      if (active && request === revision.current) {
        setRestoreError(error instanceof Error ? error.message : "Could not load your session.");
      }
    }).finally(() => {
      restoring = false;
    });
    return () => {
      active = false;
      invalidatePendingRefresh();
      stopConnection();
      stopExpiration();
    };
  }, [refreshSession]);

  const retryRestore = async () => {
    setRetrying(true);
    const result = refreshSession();
    const request = revision.current;
    try {
      const session = await result;
      if (!session || request !== revision.current) return;
      if (session.mode === "guest") router.replace("/(tabs)");
      else if (session.user.role === "admin") router.replace("/(admin)");
      else if (session.user.emailVerified === false) router.replace("/(auth)/verify-email");
      else router.replace("/(tabs)");
    } catch (error) {
      if (request === revision.current) {
        setRestoreError(error instanceof Error ? error.message : "Could not load your session.");
      }
    } finally {
      setRetrying(false);
    }
  };

  const startGuest = useCallback(async () => {
    const session = await getApi().createGuestSession();
    revision.current++;
    setState({ status: "guest", session });
    setRestoreError(null);
    return session;
  }, []);

  const endGuest = useCallback(async () => {
    await getApi().logout();
    revision.current++;
    setState({ status: "unauthenticated" });
    setRestoreError(null);
  }, []);

  const value = useMemo(
    () => ({ state, refreshSession, startGuest, endGuest }),
    [state, refreshSession, startGuest, endGuest]
  );
  return (
    <SessionContext.Provider value={value}>
      <View style={{ flex: 1 }}>
        {restoreError || unreachable || retrying ? (
          <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.surface, padding: spacing.sm }}>
            {retrying ? <LoadingIndicator size="small" label="Checking your session…" /> : (
              <Banner tone="warning" message={restoreError ?? "Booking server unreachable. Check your connection and try again."}>
                {restoreError ? (
                  <AppButton label="Retry" size="sm" variant="outline" fullWidth={false} onPress={() => void retryRestore()} />
                ) : null}
              </Banner>
            )}
          </SafeAreaView>
        ) : null}
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider.");
  return value;
}
