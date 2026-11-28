import { describe, expect, it } from "../test-helpers";
import { MockApi } from "./mockApi";
import { addDaysKolkata, kolkataWeekday, kolkataYear, todayKolkata } from "../utils/date";
import { generateBookingId } from "../rules";

const BASE_STUDENT = {
  password: "Turf2026pass",
  departmentId: "cse",
  programmeId: "be-cse",
  programmeDurationYears: 4,
  admissionYear: 2024,
  currentYear: 2,
  currentSemester: 3,
  academicSource: "self_reported" as const,
};

describe("Kolkata date helpers", () => {
  it("reads the weekday of the civil date, not of a UTC instant", () => {
    // 2026-11-30 is a Monday in Kolkata. A UTC-midnight instant built from the
    // date with +05:30 is Sunday 18:30Z, which used to return 0.
    expect(kolkataWeekday("2026-11-30")).toBe(1);
    expect(kolkataWeekday("2026-11-29")).toBe(0);
  });

  it("reads the calendar year from the date string", () => {
    expect(kolkataYear("2026-01-01")).toBe(2026);
    expect(kolkataYear("2025-12-31")).toBe(2025);
  });

  it("keeps the documented booking-id shape", () => {
    expect(generateBookingId(2026, 7)).toBe("BK-2026-000007");
  });
});

describe("Booking write serialisation", () => {
  it("never double-books a slot when two requests overlap", async () => {
    const api = new MockApi();
    await api.registerStudent({
      ...BASE_STUDENT,
      fullName: "Concurrent Student",
      email: "concurrent@kahedu.edu.in",
      rollNumber: "24BTCS101",
    });

    const date = addDaysKolkata(todayKolkata(), 2);
    const slots = await api.getSlotsForTurfWeekday("turf-1", kolkataWeekday(date));
    expect(slots.length > 0).toBeTruthy();
    const slot = slots[0];

    const attempt = () =>
      api.createBooking({ turfId: "turf-1", sport: "Box Cricket", date, slotId: slot.id });

    const results = await Promise.allSettled([attempt(), attempt()]);
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");

    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);

    const first = fulfilled[0];
    if (first.status === "fulfilled") {
      // The booking-id year comes from the Kolkata date, never from a UTC instant.
      expect(first.value.booking.id.startsWith(`BK-${kolkataYear(date)}-`)).toBe(true);
    }

    expect((await api.getMyBookings()).length).toBe(1);
  });

  it("refuses a second booking on the same day for the same student", async () => {
    const date = addDaysKolkata(todayKolkata(), 3);
    const api = new MockApi();
    await api.loginWithEmail("concurrent@kahedu.edu.in", "local-dev");
    const slots = await api.getSlotsForTurfWeekday("turf-2", kolkataWeekday(date));

    const create = (slotId: string) =>
      api.createBooking({ turfId: "turf-2", sport: "5-a-side Football", date, slotId });

    // First booking on the day succeeds.
    await create(slots[0].id);

    // A different slot on the same day must be refused (one per student per day).
    try {
      await create(slots[1].id);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).toContain("already have a booking");
      return;
    }
    throw new Error("Expected the second booking on the same day to be refused.");
  });
});

describe("Guest access", () => {
  it("is a local read-only session that never becomes an authenticated user", async () => {
    const api = new MockApi();
    const guest = await api.createGuestSession();
    expect(guest.mode).toBe("guest");
    expect(guest.isGuest).toBe(true);

    const session = await api.getSession();
    expect(session?.mode).toBe("guest");

    // The Dashboard reads that need an identity return empty lists, not errors.
    expect((await api.getMyBookings()).length).toBe(0);
    expect((await api.getNotifications()).length).toBe(0);

    // Browsing still works.
    expect((await api.getTurfs()).length).toBe(3);
    const date = addDaysKolkata(todayKolkata(), 2);
    expect((await api.getSlotsForTurfWeekday("turf-1", kolkataWeekday(date))).length > 0).toBe(
      true
    );

    // Booking is refused at the service level, not only by a hidden button.
    try {
      await api.createBooking({
        turfId: "turf-1",
        sport: "Box Cricket",
        date,
        slotId: "slot-turf-1-0-0",
      });
      throw new Error("Expected a guest booking to be refused.");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).toContain("college email");
    }

    // Admin endpoints stay closed to guests.
    try {
      await api.getStudents();
      throw new Error("Expected admin data to be refused for a guest.");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).toContain("Admin access required");
    }

    // A guest session is replaced (never merged) by a real sign-in.
    await api.loginWithEmail("student1@kahedu.edu.in", "local-dev");
    expect((await api.getSession())?.mode).toBe("authenticated");

    await api.logout();
    expect(await api.getSession()).toBe(null);
  });
});

describe("Storage resilience", () => {
  it("treats an unreadable session value as signed out instead of crashing", async () => {
    const AsyncStorage = require("@react-native-async-storage/async-storage").default as {
      setItem: (key: string, value: string) => Promise<void>;
      removeItem: (key: string) => Promise<void>;
    };
    await AsyncStorage.setItem("kahe_turf_v1:session", "{not valid json");
    const api = new MockApi();
    expect(await api.getSession()).toBe(null);
    await AsyncStorage.removeItem("kahe_turf_v1:session");
  });
});
