import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getApi } from "@/src/services/api";
import { AuthenticatedSession, GuestSession, Session } from "@/src/types";

export type SessionState =
  | { status: "loading" }
  | { status: "unauthenticated" }
  | { status: "guest"; session: GuestSession }
  | { status: "authenticated"; session: AuthenticatedSession }
  | { status: "error"; message: string };

type SessionContextValue = {
  state: SessionState;
  refreshSession: () => Promise<Session | null>;
  /** Local-only guest session. Never touches Firebase, Google or the network. */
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

  const refreshSession = useCallback(async () => {
    try {
      const session = await getApi().getSession();
      setState(toState(session));
      return session;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not load your session.";
      setState({ status: "error", message });
      throw error;
    }
  }, []);

  useEffect(() => {
    let active = true;
    getApi().getSession().then((session) => {
      if (active) setState(toState(session));
    }).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : "Could not load your session.";
      if (active) setState({ status: "error", message });
    });
    return () => {
      active = false;
    };
  }, []);

  const startGuest = useCallback(async () => {
    const session = await getApi().createGuestSession();
    setState({ status: "guest", session });
    return session;
  }, []);

  const endGuest = useCallback(async () => {
    await getApi().logout();
    setState({ status: "unauthenticated" });
  }, []);

  const value = useMemo(
    () => ({ state, refreshSession, startGuest, endGuest }),
    [state, refreshSession, startGuest, endGuest]
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider.");
  return value;
}
