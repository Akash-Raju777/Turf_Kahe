/**
 * Route-guard decision matrix.
 *
 * The decision function is pure, so the whole redirect table can be checked in
 * Node without a device. The screen-level `AuthGate` only feeds it the session
 * state and the current segments.
 */
import { describe, expect, it } from "../test-helpers";
import {
  decideRoute,
  GUARD_HREFS,
  routeArea,
  toGuardInput,
  type GuardInput,
  type GuardSessionState,
} from "./routeGuard";

const STUDENT_VERIFIED: GuardInput = { status: "authenticated", role: "student", emailVerified: true };
const STUDENT_UNVERIFIED: GuardInput = { status: "authenticated", role: "student", emailVerified: false };
const ADMIN: GuardInput = { status: "authenticated", role: "admin", emailVerified: true };

const LOGIN = ["(auth)", "login"] as const;
const VERIFY = ["(auth)", "verify-email"] as const;
const SPLASH = ["(auth)", "splash"] as const;
const TABS = ["(tabs)", "index"] as const;
const ADMIN_HOME = ["(admin)", "index"] as const;
const DIRECT_TURF = ["turf", "[id]"] as const;
const DIRECT_BOOKING = ["booking", "[id]"] as const;
const DIRECT_PROFILE = ["profile", "edit"] as const;

describe("routeArea", () => {
  it("classifies groups and direct links", () => {
    expect(routeArea(undefined)).toBe("entry");
    expect(routeArea([])).toBe("entry");
    expect(routeArea(["(auth)", "login"])).toBe("auth");
    expect(routeArea(["(admin)", "index"])).toBe("admin");
    expect(routeArea(["(tabs)", "bookings"])).toBe("student");
    expect(routeArea(["turf", "[id]"])).toBe("student");
    expect(routeArea(["booking", "summary"])).toBe("student");
    expect(routeArea(["profile", "edit"])).toBe("student");
  });
});

describe("toGuardInput", () => {
  it("treats a missing emailVerified flag as verified, like the existing screens", () => {
    const state: GuardSessionState = {
      status: "authenticated",
      session: { user: { role: "student" } },
    };
    expect(toGuardInput(state)).toEqual({ status: "authenticated", role: "student", emailVerified: true });
  });

  it("keeps an explicit false", () => {
    const state: GuardSessionState = {
      status: "authenticated",
      session: { user: { role: "student", emailVerified: false } },
    };
    expect(toGuardInput(state)).toEqual({ status: "authenticated", role: "student", emailVerified: false });
  });
});

describe("decideRoute while the saved session is loading", () => {
  const loading: GuardInput = { status: "loading" };
  for (const route of [LOGIN, TABS, ADMIN_HOME, DIRECT_TURF, DIRECT_BOOKING, DIRECT_PROFILE]) {
    it(`waits on ${route.join("/")} instead of painting it`, () => {
      expect(decideRoute(loading, route)).toEqual({ type: "wait" });
    });
  }
  it("waits on the entry route too", () => {
    expect(decideRoute(loading, undefined)).toEqual({ type: "wait" });
  });
});

describe("decideRoute with no session", () => {
  const off: GuardInput = { status: "unauthenticated" };
  const broken: GuardInput = { status: "error" };

  for (const state of [off, broken]) {
    it(`allows the auth screens (${state.status})`, () => {
      expect(decideRoute(state, LOGIN)).toEqual({ type: "allow" });
      expect(decideRoute(state, ["(auth)", "register"])).toEqual({ type: "allow" });
    });

    it(`sends a direct link to Login (${state.status})`, () => {
      const login = { type: "redirect", href: GUARD_HREFS.login };
      expect(decideRoute(state, TABS)).toEqual(login);
      expect(decideRoute(state, ADMIN_HOME)).toEqual(login);
      expect(decideRoute(state, DIRECT_TURF)).toEqual(login);
      expect(decideRoute(state, DIRECT_BOOKING)).toEqual(login);
      expect(decideRoute(state, DIRECT_PROFILE)).toEqual(login);
    });

    it(`sends Verify Email to Login without an account (${state.status})`, () => {
      expect(decideRoute(state, VERIFY)).toEqual({ type: "redirect", href: GUARD_HREFS.login });
    });
  }

  it("leaves the entry route to app/index.tsx", () => {
    expect(decideRoute(off, undefined)).toEqual({ type: "allow" });
  });
});

describe("decideRoute for a guest", () => {
  const guest: GuardInput = { status: "guest" };

  it("browses the student area read-only", () => {
    expect(decideRoute(guest, TABS)).toEqual({ type: "allow" });
    expect(decideRoute(guest, DIRECT_TURF)).toEqual({ type: "allow" });
    expect(decideRoute(guest, ["turf", "turf-1"])).toEqual({ type: "allow" });
  });

  it("never reaches the staff area", () => {
    expect(decideRoute(guest, ADMIN_HOME)).toEqual({ type: "redirect", href: GUARD_HREFS.student });
    expect(decideRoute(guest, ["(admin)", "settings"])).toEqual({ type: "redirect", href: GUARD_HREFS.student });
  });

  it("can still open Login, but not Verify Email", () => {
    expect(decideRoute(guest, LOGIN)).toEqual({ type: "allow" });
    expect(decideRoute(guest, VERIFY)).toEqual({ type: "redirect", href: GUARD_HREFS.login });
  });
});

describe("decideRoute for a signed-in admin", () => {
  it("uses the staff area", () => {
    expect(decideRoute(ADMIN, ADMIN_HOME)).toEqual({ type: "allow" });
    expect(decideRoute(ADMIN, ["(admin)", "students"])).toEqual({ type: "allow" });
  });

  it("is sent out of every student screen and direct link", () => {
    const admin = { type: "redirect", href: GUARD_HREFS.admin };
    expect(decideRoute(ADMIN, TABS)).toEqual(admin);
    expect(decideRoute(ADMIN, DIRECT_TURF)).toEqual(admin);
    expect(decideRoute(ADMIN, DIRECT_BOOKING)).toEqual(admin);
    expect(decideRoute(ADMIN, DIRECT_PROFILE)).toEqual(admin);
  });

  it("does not linger on the auth screens", () => {
    expect(decideRoute(ADMIN, SPLASH)).toEqual({ type: "redirect", href: GUARD_HREFS.admin });
    expect(decideRoute(ADMIN, LOGIN)).toEqual({ type: "redirect", href: GUARD_HREFS.admin });
  });
});

describe("decideRoute for a verified student", () => {
  it("uses the student area", () => {
    expect(decideRoute(STUDENT_VERIFIED, TABS)).toEqual({ type: "allow" });
    expect(decideRoute(STUDENT_VERIFIED, DIRECT_TURF)).toEqual({ type: "allow" });
    expect(decideRoute(STUDENT_VERIFIED, DIRECT_BOOKING)).toEqual({ type: "allow" });
    expect(decideRoute(STUDENT_VERIFIED, DIRECT_PROFILE)).toEqual({ type: "allow" });
  });

  it("is refused the staff area by the app as well as the server", () => {
    expect(decideRoute(STUDENT_VERIFIED, ADMIN_HOME)).toEqual({ type: "redirect", href: GUARD_HREFS.student });
  });

  it("leaves the auth screens for the tabs", () => {
    expect(decideRoute(STUDENT_VERIFIED, LOGIN)).toEqual({ type: "redirect", href: GUARD_HREFS.student });
    expect(decideRoute(STUDENT_VERIFIED, SPLASH)).toEqual({ type: "redirect", href: GUARD_HREFS.student });
  });
});

describe("decideRoute for an unverified student", () => {
  it("may only stay on Verify Email", () => {
    expect(decideRoute(STUDENT_UNVERIFIED, VERIFY)).toEqual({ type: "allow" });
    const verify = { type: "redirect", href: GUARD_HREFS.verifyEmail };
    expect(decideRoute(STUDENT_UNVERIFIED, TABS)).toEqual(verify);
    expect(decideRoute(STUDENT_UNVERIFIED, ADMIN_HOME)).toEqual(verify);
    expect(decideRoute(STUDENT_UNVERIFIED, DIRECT_BOOKING)).toEqual(verify);
    expect(decideRoute(STUDENT_UNVERIFIED, LOGIN)).toEqual(verify);
    expect(decideRoute(STUDENT_UNVERIFIED, SPLASH)).toEqual(verify);
  });
});

describe("entry route", () => {
  it("is left to app/index.tsx for every settled session state", () => {
    for (const state of [
      { status: "unauthenticated" } as GuardInput,
      { status: "guest" } as GuardInput,
      STUDENT_VERIFIED,
      STUDENT_UNVERIFIED,
      ADMIN,
    ]) {
      expect(decideRoute(state, [])).toEqual({ type: "allow" });
      expect(decideRoute(state, undefined)).toEqual({ type: "allow" });
    }
  });
});
