import { describe, expect, it } from "./test-helpers";
import { MockApi } from "./services/mockApi";

async function expectFailure(action: () => Promise<unknown>, text: string) {
  try {
    await action();
  } catch (error) {
    expect(error instanceof Error ? error.message : String(error)).toContain(text);
    return;
  }
  throw new Error(`Expected action to fail with: ${text}`);
}

describe("MockApi guest session", () => {
  it("creates a guest session and seeds public turf data without an account", async () => {
    const api = new MockApi();
    const session = await api.createGuestSession();

    expect(session.mode).toBe("guest");
    expect(session.isGuest).toBe(true);
    expect(session.isAuthenticated).toBe(false);
    expect((await api.getSession())?.mode).toBe("guest");
    expect((await api.getTurfs()).length).toBe(3);
    expect((await api.getSlotsForTurf("turf-1")).length).toBe(42);
  });

  it("persists guest mode across API instances and clears it on logout", async () => {
    const firstApi = new MockApi();
    const original = await firstApi.getSession();
    const reopenedApi = new MockApi();
    const restored = await reopenedApi.getSession();

    expect(original?.mode).toBe("guest");
    expect(restored?.mode).toBe("guest");
    await reopenedApi.logout();
    expect(await reopenedApi.getSession()).toBe(null);
  });

  it("replaces a guest session with a seeded student session on sign in", async () => {
    const api = new MockApi();
    await api.createGuestSession();
    const login = await api.loginWithEmail("student1@kahedu.edu.in", "Turf2026pass");
    const session = await api.getSession();

    expect(login.user.role).toBe("student");
    expect(session?.mode).toBe("authenticated");
    if (session?.mode === "authenticated") {
      expect(session.isGuest).toBe(false);
      expect(session.user.id).toBe(login.user.id);
    }
  });

  it("rejects Google sign-in because no provider is configured", async () => {
    const api = new MockApi();
    await expectFailure(() => api.loginWithGoogle(), "not configured");
  });

  it("rejects a seeded account when either credential is wrong", async () => {
    const api = new MockApi();
    await expectFailure(
      () => api.loginWithEmail("student1@kahedu.edu.in", "wrong-password"),
      "email or password is incorrect"
    );
    await expectFailure(
      () => api.loginWithEmail("student1@gmail.com", "Turf2026pass"),
      "college email"
    );
    await expectFailure(
      () => api.loginWithTestAdmin("admin@kahedu.edu.in", "wrong-password"),
      "email or password is incorrect"
    );
  });

  it("opens the seeded admin session for Phase 1 staff testing", async () => {
    const api = new MockApi();
    const login = await api.loginWithTestAdmin("admin@kahedu.edu.in", "Turf2026pass");
    const session = await api.getSession();

    expect(login.user.role).toBe("admin");
    expect(session?.mode).toBe("authenticated");
    if (session?.mode === "authenticated") expect(session.user.role).toBe("admin");
    expect((await api.getStudents()).length > 0).toBeTruthy();
  });

  it("lets admins edit rules, turf metadata and recurring slot timings", async () => {
    const api = new MockApi();
    await api.loginWithTestAdmin("admin@kahedu.edu.in", "Turf2026pass");
    const originalTurf = await api.getTurf("turf-1");
    const originalSettings = await api.getSettings();
    const originalSlot = (await api.getSlotsForTurfWeekday("turf-1", 0))[0];
    if (!originalTurf || !originalSlot) throw new Error("Expected seeded turf and slot data.");
    const originalDailyLimit = originalSettings.find((entry) => entry.key === "dailyLimit")?.value;
    const originalWindow = originalSettings.find((entry) => entry.key === "bookingWindowDays")?.value;

    try {
      await api.updateTurf("turf-1", { name: "North Campus Turf" });
      await Promise.all([
        api.updateSetting("dailyLimit", 2),
        api.updateSetting("bookingWindowDays", 12),
      ]);
      const changedSlot = await api.updateSlot(originalSlot.id, { startTime: "15:31", endTime: "16:31" });
      expect(changedSlot.startTime).toBe("15:31");
      expect(changedSlot.endTime).toBe("16:31");
      await expectFailure(
        () => api.updateSlot(originalSlot.id, { startTime: "16:40", endTime: "17:00" }),
        "overlaps"
      );

      const reopened = new MockApi();
      expect((await reopened.getTurf("turf-1"))?.name).toBe("North Campus Turf");
      expect((await reopened.getSettings()).find((entry) => entry.key === "dailyLimit")?.value).toBe(2);
      expect((await reopened.getBookingSettings()).bookingWindowDays).toBe(12);
    } finally {
      await api.updateTurf("turf-1", {
        name: originalTurf.name,
        description: originalTurf.description,
        sports: originalTurf.sports,
        amenities: originalTurf.amenities,
        openDays: originalTurf.openDays,
        enabled: originalTurf.enabled,
        photoUrl: originalTurf.photoUrl,
      });
      await api.updateSlot(originalSlot.id, {
        startTime: originalSlot.startTime,
        endTime: originalSlot.endTime,
        enabled: originalSlot.enabled,
      });
      if (typeof originalDailyLimit === "number") await api.updateSetting("dailyLimit", originalDailyLimit);
      if (typeof originalWindow === "number") await api.updateSetting("bookingWindowDays", originalWindow);
    }
  });

  it("denies guests booking writes and admin data while keeping personal reads empty", async () => {
    const api = new MockApi();
    await api.createGuestSession();
    expect(typeof (await api.getBookingSettings()).bookingWindowDays).toBe("number");

    // A guest has no identity, so personal reads return empty lists (the
    // Dashboard renders its normal empty states) instead of an auth error.
    expect((await api.getMyBookings()).length).toBe(0);
    expect((await api.getNotifications()).length).toBe(0);
    await api.markNotificationRead("notification-that-does-not-exist");
    await expectFailure(
      () => api.createBooking({ turfId: "turf-1", sport: "5-a-side Football", date: "2099-01-01", slotId: "slot-turf-1-0-0" }),
      "verified college email"
    );
    await expectFailure(() => api.getStudents(), "Admin access required");
    await expectFailure(
      () => api.createTurf({ name: "Guest turf", sports: ["5-a-side Football"], openDays: [], enabled: true }),
      "Admin access required"
    );
  });

  it("allows guests to read public availability without exposing booking records", async () => {
    const api = new MockApi();
    await api.createGuestSession();

    expect((await api.getBookedSlotIds("turf-1", "2099-01-01")).length).toBe(0);
    expect((await api.getSlotsForTurf("turf-1")).length).toBe(42);
  });
});
