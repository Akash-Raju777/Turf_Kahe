/**
 * Route protection decisions.
 *
 * One pure function decides where a route may go, so the root navigator and the
 * three group layouts cannot drift apart. The server is still the real
 * protection: this only stops the app from showing a screen that the API would
 * refuse. Every branch is covered by `routeGuard.test.ts`.
 */

/** The part of the session state the decision needs (no React Native imports). */
export type GuardInput =
  | { status: "loading" }
  | { status: "unauthenticated" }
  | { status: "guest" }
  | { status: "error" }
  | { status: "authenticated"; role: "student" | "admin"; emailVerified: boolean };

/**
 * A structural view of `SessionState`. Keeping this local means the pure guard
 * can be compiled and tested in Node without importing the provider or React.
 */
export type GuardSessionState =
  | { status: "loading" }
  | { status: "unauthenticated" }
  | { status: "guest" }
  | { status: "error" }
  | {
      status: "authenticated";
      session: { user: { role: "student" | "admin"; emailVerified?: boolean } };
    };

export type GuardDecision =
  | { type: "wait" }
  | { type: "allow" }
  | { type: "redirect"; href: GuardHref };

export type GuardHref =
  | "/(auth)/login"
  | "/(auth)/verify-email"
  | "/(tabs)"
  | "/(admin)";

export const GUARD_HREFS = {
  login: "/(auth)/login",
  verifyEmail: "/(auth)/verify-email",
  student: "/(tabs)",
  admin: "/(admin)",
} as const satisfies Record<string, GuardHref>;

/**
 * The area a route belongs to.
 *
 * Expo Router hides group names from the URL but `useSegments` keeps them, so
 * `(auth)`, `(tabs)` and `(admin)` are reliable. A route outside a group (a
 * direct link to `turf/[id]`, `booking/*` or `profile/edit`) is treated as a
 * signed-in area. The entry route `/` is left to `app/index.tsx`, which owns the
 * splash/launch decision.
 */
export type RouteArea = "entry" | "auth" | "admin" | "student";

export function routeArea(segments: readonly string[] | undefined): RouteArea {
  const root = segments?.[0];
  if (!root) return "entry";
  if (root === "(auth)") return "auth";
  if (root === "(admin)") return "admin";
  // `(tabs)` and every ungrouped screen (turf, booking, profile) are protected.
  return "student";
}

function isVerifyEmail(segments: readonly string[] | undefined): boolean {
  return segments?.[0] === "(auth)" && segments?.[1] === "verify-email";
}

export function toGuardInput(state: GuardSessionState): GuardInput {
  switch (state.status) {
    case "authenticated":
      return {
        status: "authenticated",
        role: state.session.user.role,
        emailVerified: state.session.user.emailVerified !== false,
      };
    case "guest":
      return { status: "guest" };
    case "loading":
      return { status: "loading" };
    case "error":
      return { status: "error" };
    case "unauthenticated":
      return { status: "unauthenticated" };
  }
}

/**
 * Decide what to do with the current route and session.
 *
 * - loading: paint nothing protected while SecureStore is read.
 * - unauthenticated/error: only the auth screens are reachable; everything
 *   else goes to Login. The entry route is exempt because it is the welcome.
 * - guest: may browse the student area but not the staff area.
 * - admin: belongs in the staff area.
 * - unverified student: may only stay on Verify Email until verified.
 * - verified student: may use the student area, never the staff area.
 */
export function decideRoute(
  input: GuardInput,
  segments: readonly string[] | undefined
): GuardDecision {
  if (input.status === "loading") return { type: "wait" };

  const area = routeArea(segments);
  // `app/index.tsx` waits for the session and chooses splash, tabs or admin.
  if (area === "entry") return { type: "allow" };

  if (input.status === "unauthenticated" || input.status === "error") {
    // Verify Email needs a real account; everything else in the auth area is
    // the way back in.
    if (area === "auth" && !isVerifyEmail(segments)) return { type: "allow" };
    return { type: "redirect", href: GUARD_HREFS.login };
  }

  if (input.status === "guest") {
    if (area === "admin") return { type: "redirect", href: GUARD_HREFS.student };
    if (area === "auth" && isVerifyEmail(segments)) {
      return { type: "redirect", href: GUARD_HREFS.login };
    }
    return { type: "allow" };
  }

  if (input.role === "admin") {
    return area === "admin"
      ? { type: "allow" }
      : { type: "redirect", href: GUARD_HREFS.admin };
  }

  if (!input.emailVerified) {
    if (area === "auth" && isVerifyEmail(segments)) return { type: "allow" };
    return { type: "redirect", href: GUARD_HREFS.verifyEmail };
  }

  if (area === "auth" || area === "admin") {
    return { type: "redirect", href: GUARD_HREFS.student };
  }
  return { type: "allow" };
}
