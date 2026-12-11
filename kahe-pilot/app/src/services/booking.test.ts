import { describe, expect, it } from "../test-helpers";
import { MockApi } from "./mockApi";
import { storage } from "./storage";
import { addDaysKolkata, kolkataWeekday, kolkataYear, todayKolkata, todayKolkataAt } from "../utils/date";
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
  it("reads the Kolkata civil date on both sides of midnight", () => {
    expect(todayKolkataAt(new Date("2026-11-28T00:05:00+05:30"))).toBe("2026-11-28");
    expect(todayKolkataAt(new Date("2026-11-27T23:55:00+05:30"))).toBe("2026-11-27");
  });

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
    await api.loginWithEmail("concurrent@kahedu.edu.in", "Turf2026pass");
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

describe("Shared student and admin bookings", () => {
  it("shows a future booking, admin edits, and cancellation after switching roles", async () => {
    const studentApi = new MockApi();
    await studentApi.loginWithEmail("student1@kahedu.edu.in", BASE_STUDENT.password);
    const date = addDaysKolkata(todayKolkata(), 4);
    const [slot] = await studentApi.getSlotsForTurfWeekday("turf-1", kolkataWeekday(date));
    const { booking } = await studentApi.createBooking({
      turfId: "turf-1", sport: "Box Cricket", date, slotId: slot.id,
    });
    await studentApi.logout();

    const adminApi = new MockApi();
    await adminApi.loginWithTestAdmin("admin@kahedu.edu.in", BASE_STUDENT.password);
    expect((await adminApi.getAllBookings()).find((item) => item.id === booking.id)?.status)
      .toBe("confirmed");
    const newDate = addDaysKolkata(todayKolkata(), 5);
    const [newSlot] = await adminApi.getSlotsForTurfWeekday("turf-2", kolkataWeekday(newDate));
    await adminApi.adminMoveBooking(booking.id, "turf-2", newDate, newSlot.id, "Campus event", "5-a-side Football");
    expect((await adminApi.getBookedSlotIds("turf-1", date)).includes(slot.id)).toBe(false);
    expect((await adminApi.getBookedSlotIds("turf-2", newDate)).includes(newSlot.id)).toBe(true);
    expect((await adminApi.getAuditLog()).some((entry) =>
      entry.entityId === booking.id && entry.action === "admin_move_booking" && entry.reason === "Campus event"
    )).toBe(true);
    await adminApi.logout();

    await studentApi.loginWithEmail("student1@kahedu.edu.in", BASE_STUDENT.password);
    const updated = await studentApi.getBooking(booking.id);
    expect(updated?.turfId).toBe("turf-2");
    expect(updated?.sport).toBe("5-a-side Football");
    expect(updated?.date).toBe(newDate);
    expect(updated?.slotStart).toBe(newSlot.startTime);
    expect(updated?.slotEnd).toBe(newSlot.endTime);
    expect((await studentApi.getMyBookings()).find((item) => item.id === booking.id)?.date).toBe(newDate);
    const notifications = (await studentApi.getNotifications()).filter((item) => item.bookingId === booking.id);
    expect(notifications.some((item) => item.type === "booking_moved" && item.body.includes("Campus event"))).toBe(true);
    expect(notifications.length).toBe(2);
    await Promise.all(notifications.map(({ id }) => studentApi.markNotificationRead(id)));
    expect((await studentApi.getNotifications()).filter((item) => item.bookingId === booking.id && item.read).length).toBe(2);
    await studentApi.cancelBooking(booking.id);
    await studentApi.logout();

    await adminApi.loginWithTestAdmin("admin@kahedu.edu.in", BASE_STUDENT.password);
    expect((await adminApi.getAllBookings()).find((item) => item.id === booking.id)?.status)
      .toBe("cancelled");
    await adminApi.logout();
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
    await api.loginWithEmail("student1@kahedu.edu.in", "Turf2026pass");
    expect((await api.getSession())?.mode).toBe("authenticated");

    await api.logout();
    expect(await api.getSession()).toBe(null);
  });
});

describe("Storage resilience", () => {
  it("treats an unreadable session value as signed out instead of crashing", async () => {
    // The AsyncStorage module is mocked by run-tests.ts before the tests load,
    // so it must be read through require() to reach the mocked instance.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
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

describe("Legacy booking storage", () => {
  it("preserves reservations and history while removing gate pass data", async () => {
    const savedBookings = await storage.get<unknown[]>("bookings");
    const booking = {
      id: "BK-2026-999999",
      date: addDaysKolkata(todayKolkata(), 2),
      slotStart: "15:30",
      slotEnd: "16:30",
      qrToken: "old-token",
      checkedInAt: "2026-01-01T10:00:00Z",
      checkedInBy: "admin",
      checkedInByName: "KAHE Admin",
      checkedInMethod: "qr",
    };

    try {
      await storage.set("bookings", [
        { ...booking, status: "checked_in" },
        { ...booking, id: "BK-2026-999998", status: "no_show" },
      ]);
      const api = new MockApi();
      await api.loginWithTestAdmin("admin@kahedu.edu.in", "Turf2026pass");
      const records = await api.getAllBookings();
      const reservation = records.find(({ id }) => id === booking.id);
      expect(reservation?.status).toBe("confirmed");
      expect(reservation?.slotStart).toBe(booking.slotStart);
      expect(reservation?.slotEnd).toBe(booking.slotEnd);
      expect(records.find(({ id }) => id === "BK-2026-999998")?.status).toBe("completed");
      expect(records.some((record) => "qrToken" in record || "checkedInAt" in record)).toBe(false);
    } finally {
      await storage.set("bookings", savedBookings ?? []);
    }
  });
});
