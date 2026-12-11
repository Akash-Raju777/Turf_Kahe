import { describe, expect, it } from "../test-helpers";
import { HttpApi, HttpApiError } from "./httpApi";

const bookingInput = { turfId: "turf-1", sport: "5-a-side Football", date: "2026-12-09", slotId: "slot-1" };
const user = { id: "user-1", role: "student", name: "Arjun", emailVerified: true };
const session = { id: user.id, mode: "authenticated", isAuthenticated: true, isGuest: false, user, token: "server-jwt" };
const booking = { ...bookingInput, id: "BK-2026-000001", studentName: "Arjun", slotStart: "15:30", slotEnd: "16:30" };

function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

async function rejects(request: Promise<unknown>, expected: { code: string; status?: number; message?: string }) {
  try {
    await request;
  } catch (error) {
    if (!(error instanceof HttpApiError)) throw error;
    expect(error.code).toBe(expected.code);
    if (expected.status !== undefined) expect(error.status).toBe(expected.status);
    if (expected.message !== undefined) expect(error.message).toBe(expected.message);
    return;
  }
  throw new Error(`Expected the request to fail with ${expected.code}`);
}

function fixture(handler: (url: URL, options: RequestInit) => Promise<Response> | Response, initialToken: string | null = null,
  confirmBlock?: (bookings: unknown[]) => Promise<boolean>, timeoutMs?: number) {
  let storedToken = initialToken;
  let clears = 0;
  let sequence = 0;
  const local = new Map<string, unknown>();
  const requests: { url: string; options: RequestInit }[] = [];
  const api = new HttpApi({
    baseUrl: "http://laptop.local:8080/api/",
    credentials: {
      read: async () => storedToken,
      write: async (token) => { storedToken = token; },
      clear: async () => { storedToken = null; clears++; },
    },
    device: {
      get: async <T>(key: string) => (local.get(key) as T | undefined) ?? null,
      set: async (key, value) => { local.set(key, value); },
      remove: async (key) => { local.delete(key); },
    },
    createId: () => `request-${++sequence}`,
    confirmBlock,
    timeoutMs,
    fetch: async (input, options = {}) => {
      const url = String(input);
      requests.push({ url, options });
      return handler(new URL(url), options);
    },
  });
  return { api, requests, local, stored: () => storedToken, clears: () => clears };
}

describe("HttpApi", () => {
  it("persists the server token separately and sends it with authenticated requests", async () => {
    const { api, requests, local, stored } = fixture((url) => {
      if (url.pathname === "/api/auth/login") return json({ user, token: "server-jwt" });
      if (url.pathname === "/api/auth/session") return json(session);
      return json(["slot-1"]);
    });

    await api.loginWithEmail("student1@kahedu.edu.in", "demo-password");
    expect(stored()).toBe("server-jwt");
    expect(local.size).toBe(0);
    expect(new Headers(requests[0].options.headers).get("Authorization")).toBe(null);
    expect(await api.getSession()).toEqual(session);
    expect(await api.getBookedSlotIds("turf 1", bookingInput.date)).toEqual(["slot-1"]);
    expect(requests[2].url).toBe("http://laptop.local:8080/api/turfs/turf%201/booked-slot-ids?date=2026-12-09");
    expect(new Headers(requests[2].options.headers).get("Authorization")).toBe("Bearer server-jwt");
  });

  it("clears the expired JWT once and preserves invalid credential messages", async () => {
    const { api, stored, clears } = fixture((url) => url.pathname === "/api/auth/login"
      ? json({ code: "INVALID_CREDENTIALS", message: "Check your credentials." }, 401)
      : json({ code: "INVALID_SESSION" }, 401), "expired");
    let expirations = 0;
    const stop = api.subscribeToSessionExpiration(() => { expirations++; });

    await rejects(api.loginWithEmail("student1@kahedu.edu.in", "wrong"), { code: "INVALID_CREDENTIALS", message: "Check your credentials." });
    expect(stored()).toBe("expired");
    await Promise.all([
      rejects(api.getTurfs(), { code: "SESSION_EXPIRED", status: 401 }),
      rejects(api.getNotifications(), { code: "SESSION_EXPIRED", status: 401 }),
    ]);
    expect(stored()).toBe(null);
    expect(clears()).toBe(1);
    expect(expirations).toBe(1);
    expect(await api.getSession()).toBe(null);
    stop();
  });

  it("ignores a late 401 for the old token after a newer sign-in", async () => {
    let release: (response: Response) => void = () => undefined;
    const pending = new Promise<Response>((resolve) => { release = resolve; });
    let started: () => void = () => undefined;
    const requestStarted = new Promise<void>((resolve) => { started = resolve; });
    const { api, stored, clears } = fixture((url) => {
      if (url.pathname === "/api/auth/login") return json({ user, token: "replacement" });
      started();
      return pending;
    }, "old-token");

    const previous = rejects(api.getTurfs(), { code: "SESSION_EXPIRED" });
    await requestStarted;
    await api.loginWithEmail("student1@kahedu.edu.in", "demo-password");
    release(json({ code: "INVALID_SESSION" }, 401));
    await previous;
    expect(stored()).toBe("replacement");
    expect(clears()).toBe(0);
  });

  it("clears a persisted JWT when the server returns a null session", async () => {
    const { api, stored } = fixture(() => json(null), "unrecognized");
    expect(await api.getSession()).toBe(null);
    expect(stored()).toBe(null);
  });

  it("shows the backend's permission error without clearing the session", async () => {
    const { api, stored } = fixture(() => json({ code: "FORBIDDEN", message: "You do not have access to this action." }, 403), "student-jwt");
    await rejects(api.getAuditLog(10), {
      code: "FORBIDDEN", status: 403, message: "You do not have access to this action.",
    });
    expect(stored()).toBe("student-jwt");
  });

  it("preserves calm backend field errors so forms can show them beside inputs", async () => {
    const { api } = fixture(() => json({
      code: "INVALID_INPUT",
      message: "Please check the highlighted fields.",
      fieldErrors: { email: "Use your college email.", password: "Enter your password." },
    }, 400));
    try {
      await api.loginWithEmail("bad", "");
    } catch (error) {
      if (!(error instanceof HttpApiError)) throw error;
      expect(error.fieldErrors).toEqual({
        email: "Use your college email.",
        password: "Enter your password.",
      });
      return;
    }
    throw new Error("Expected field validation to fail.");
  });

  it("keeps the JWT when the server is unreachable and reconnects on retry", async () => {
    let online = false;
    const { api, stored } = fixture(() => {
      if (!online) throw new TypeError("Network request failed");
      return json(session);
    }, "server-jwt");
    const connection: boolean[] = [];
    const unsubscribe = api.subscribeToConnection((unreachable) => connection.push(unreachable));
    await rejects(api.getSession(), { code: "OFFLINE" });
    expect(stored()).toBe("server-jwt");
    online = true;
    expect(await api.getSession()).toEqual(session);
    expect(connection).toEqual([false, true, false]);
    unsubscribe();
  });

  it("times out a stalled request and still permits retry", async () => {
    let reachable = false;
    const { api } = fixture((_url, options) => {
      if (reachable) return json([]);
      return new Promise<Response>((_resolve, reject) => {
        options.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    }, null, undefined, 20);
    await rejects(api.getTurfs(), { code: "TIMEOUT" });
    reachable = true;
    expect(await api.getTurfs()).toEqual([]);
  });

  it("reuses a booking key after an uncertain failure and rotates it after success", async () => {
    let attempts = 0;
    const { api, requests } = fixture(() => {
      if (++attempts === 1) throw new TypeError("Response lost");
      return json({ booking }, 201);
    }, "server-jwt");
    await rejects(api.createBooking(bookingInput), { code: "OFFLINE" });
    expect(await api.createBooking(bookingInput)).toEqual({ booking });
    await api.createBooking(bookingInput);
    const headers = requests.map(({ options }) => new Headers(options.headers));
    expect(headers.map((header) => header.get("Idempotency-Key"))).toEqual(["request-1", "request-1", "request-2"]);
    expect(headers[1].get("X-Turf-Rules-Agreed")).toBe("true");
  });

  it("keeps a read-only guest session device-local", async () => {
    const guest = { id: "guest-1", mode: "guest", isGuest: true, isAuthenticated: false };
    const { api, requests, stored } = fixture(() => json(guest, 201));
    expect(await api.createGuestSession()).toEqual(guest);
    expect(await api.getSession()).toEqual(guest);
    await api.logout();
    expect(await api.getSession()).toBe(null);
    expect(stored()).toBe(null);
    expect(requests.map(({ url }) => new URL(url).pathname)).toEqual(["/api/auth/guest"]);
  });

  it("restores a saved token at startup and never puts it in the URL", async () => {
    const { api, requests } = fixture(() => json(session), "saved-jwt");
    expect(await api.getSession()).toEqual(session);
    expect(new Headers(requests[0].options.headers).get("Authorization")).toBe("Bearer saved-jwt");
    expect(requests[0].url.includes("saved-jwt")).toBe(false);
  });

  it("calls the backend before deleting the stored token on logout", async () => {
    let tokenDuringLogout: string | null | undefined;
    let clearsDuringLogout: number | undefined;
    const { api, stored, clears } = fixture((url) => {
      if (url.pathname === "/api/auth/logout") {
        tokenDuringLogout = stored();
        clearsDuringLogout = clears();
      }
      return new Response(null, { status: 204 });
    }, "server-jwt");

    await api.logout();
    // The server still had the token when the logout request was sent.
    expect(tokenDuringLogout).toBe("server-jwt");
    expect(clearsDuringLogout).toBe(0);
    expect(stored()).toBe(null);
    expect(clears()).toBe(1);
  });

  it("signs out locally during a connection failure and discards the stored token", async () => {
    const { api, requests, stored } = fixture(() => { throw new TypeError("Offline"); }, "server-jwt");
    await api.logout();
    expect(await api.getSession()).toBe(null);
    expect(stored()).toBe(null);
    expect(requests[0].url).toContain("/api/auth/logout");
    expect(new Headers(requests[0].options.headers).get("Authorization")).toBe("Bearer server-jwt");
  });

  it("resubmits a block only after reviewing the affected booking", async () => {
    let writes = 0;
    const { api, requests } = fixture((url) => {
      if (url.pathname === "/api/admin/bookings") return json([booking]);
      return ++writes === 1
        ? json({ code: "BLOCK_CONFIRMATION_REQUIRED", affectedBookingIds: [booking.id] }, 409)
        : json({ id: "block-1" }, 201);
    }, "staff-jwt", async (reviewed) => {
      expect(reviewed).toEqual([booking]);
      return true;
    });
    const block = { turfId: bookingInput.turfId, date: bookingInput.date, slotId: bookingInput.slotId, reason: "Maintenance" };
    expect(await api.createBlockedSlot(block)).toEqual({ id: "block-1" });
    expect(JSON.parse(String(requests[2].options.body))).toEqual({ ...block, confirmedBookingIds: [booking.id] });
  });
});
