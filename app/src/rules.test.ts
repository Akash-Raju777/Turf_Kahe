/**
 * Unit tests for Karpagam Campus Turf business rules (src/rules.ts).
 * Run: npx tsc --noEmit  (type check)
 *      then compile + node (see package.json "test" script)
 *
 * All times Asia/Kolkata.
 */
import { describe, it, expect } from "./test-helpers";
import {
  canBook,
  canCancel,
  generateBookingId,
  getNow,
  getTodayKolkata,
  hasActiveBookingToday,
  isPastSlot,
  isSlotTaken,
  isWithinBookingWindow,
  slotDateTime,
} from "./rules";
import { addDaysKolkata } from "./utils/date";
import { User, Turf, SlotTemplate, Booking, BookingStatus } from "./types";
import { DEFAULT_SETTINGS } from "./config";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: "u-1",
    email: "student1@karpagam.edu.in",
    name: "Test Student",
    role: "student",
    studentId: "KA21CS001",
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeTurf(overrides: Partial<Turf> = {}): Turf {
  return {
    id: "t-1",
    name: "Turf A",
    sports: ["5-a-side Football"],
    openDays: [0, 1, 2, 3, 4, 5, 6],
    enabled: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeSlot(
  turfId: string,
  overrides: Partial<SlotTemplate> = {}
): SlotTemplate {
  return {
    id: "s-1",
    turfId,
    weekday: 1,
    startTime: "15:30",
    endTime: "16:30",
    order: 0,
    enabled: true,
    ...overrides,
  };
}

function makeBooking(
  overrides: Partial<Booking> = {}
): Booking {
  return {
    id: "BK-2026-000001",
    turfId: "t-1",
    sport: "5-a-side Football",
    date: "2026-11-28",
    slotId: "s-1",
    slotStart: "15:30",
    slotEnd: "16:30",
    studentId: "u-1",
    studentName: "Test Student",
    studentEmail: "student1@karpagam.edu.in",
    status: "confirmed",
    createdAt: "2026-11-27T10:00:00.000Z",
    ...overrides,
  };
}

const settings: Record<string, string | number | boolean> = {
  ...DEFAULT_SETTINGS,
};

// Use a fixed reference now: 2026-11-27 14:00 Asia/Kolkata (before the 15:30 slot)
const referenceNow = new Date("2026-11-27T08:30:00.000Z"); // 14:00 Kolkata

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("getTodayKolkata", () => {
  it("returns a YYYY-MM-DD string", () => {
    const d = getTodayKolkata();
    expect(/^\d{4}-\d{2}-\d{2}$/.test(d)).toBe(true);
  });
});

describe("slotDateTime", () => {
  it("combines date and slot time into start/end datetimes", () => {
    const slot = makeSlot("t-1", { startTime: "15:30", endTime: "16:30" });
    const { start, end } = slotDateTime("2026-11-28", slot);
    // start = 2026-11-28 15:30 Kolkata = 10:00 UTC
    expect(start.getUTCHours()).toBe(10);
    expect(start.getUTCMinutes()).toBe(0);
    expect(end.getUTCHours()).toBe(11);
    expect(end.getUTCMinutes()).toBe(0);
  });
});

describe("isPastSlot", () => {
  it("returns false for a future slot", () => {
    const slot = makeSlot("t-1", { startTime: "15:30" });
    expect(isPastSlot("2026-11-28", slot, referenceNow)).toBe(false);
  });

  it("returns true for a slot whose start has passed", () => {
    const nowAfterStart = new Date("2026-11-27T11:00:00.000Z"); // 16:30 Kolkata, slot ended at 16:30
    const slot = makeSlot("t-1", { startTime: "15:30", endTime: "16:30" });
    expect(isPastSlot("2026-11-27", slot, nowAfterStart)).toBe(true);
  });
});

describe("isWithinBookingWindow", () => {
  it("allows today", () => {
    const today = getTodayKolkata();
    expect(isWithinBookingWindow(today, settings)).toBe(true);
  });

  it("allows 7 days ahead", () => {
    const today = getTodayKolkata();
    const ahead7 = addDaysKolkata(today, 7);
    expect(isWithinBookingWindow(ahead7, settings)).toBe(true);
  });

  it("rejects 8 days ahead", () => {
    const today = getTodayKolkata();
    const ahead8 = addDaysKolkata(today, 8);
    expect(isWithinBookingWindow(ahead8, settings)).toBe(false);
  });

  it("rejects past dates", () => {
    const today = getTodayKolkata();
    const yesterday = addDaysKolkata(today, -1);
    expect(isWithinBookingWindow(yesterday, settings)).toBe(false);
  });
});

describe("hasActiveBookingToday", () => {
  it("finds an active booking for student+date", () => {
    const bookings: Booking[] = [makeBooking({ status: "confirmed" })];
    const found = hasActiveBookingToday("u-1", "2026-11-28", bookings);
    expect(found?.id).toBe("BK-2026-000001");
  });

  it("returns undefined for cancelled booking", () => {
    const bookings: Booking[] = [makeBooking({ status: "cancelled" })];
    expect(hasActiveBookingToday("u-1", "2026-11-28", bookings)).toBeUndefined();
  });

  it("returns undefined for different student", () => {
    const bookings: Booking[] = [makeBooking({ studentId: "u-2" })];
    expect(hasActiveBookingToday("u-1", "2026-11-28", bookings)).toBeUndefined();
  });
});

describe("isSlotTaken", () => {
  it("finds an active booking for turf+date+slot", () => {
    const bookings: Booking[] = [makeBooking({ status: "confirmed" })];
    const found = isSlotTaken("t-1", "2026-11-28", "s-1", bookings);
    expect(found?.id).toBe("BK-2026-000001");
  });

  it("returns undefined for different slot", () => {
    const bookings: Booking[] = [makeBooking({ slotId: "s-2" })];
    expect(isSlotTaken("t-1", "2026-11-28", "s-1", bookings)).toBeUndefined();
  });
});

describe("canBook", () => {
  const user = makeUser();
  const turf = makeTurf();
  const slot = makeSlot("t-1", { startTime: "15:30", endTime: "16:30" });
  const date = "2026-11-28"; // future date
  const bookings: Booking[] = [];
  const blocked: never[] = [];

  it("allows a valid booking", () => {
    const result = canBook({ user, turf, date, slot, bookings, blockedSlots: blocked, settings, referenceNow });
    expect(result).toEqual({ allowed: true });
  });

  it("rejects past slot", () => {
    const nowAfterStart = new Date("2026-11-27T11:00:00.000Z"); // 16:30 Kolkata
    const result = canBook({
      user, turf, date: "2026-11-27", slot,
      bookings, blockedSlots: blocked, settings, referenceNow: nowAfterStart,
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.reason).toContain("Past slots");
  });

  it("rejects when student already has a booking today", () => {
    const existing: Booking[] = [makeBooking({ status: "confirmed" })];
    const result = canBook({ user, turf, date: "2026-11-28", slot, bookings: existing, blockedSlots: blocked, settings, referenceNow });
    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.reason).toContain("already have a booking today");
  });

  it("rejects when slot is taken", () => {
    const taken: Booking[] = [makeBooking({ status: "confirmed", studentId: "u-2" })];
    const result = canBook({ user, turf, date: "2026-11-28", slot, bookings: taken, blockedSlots: blocked, settings, referenceNow });
    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.reason).toContain("Someone just booked this slot");
  });

  it("rejects blocked student", () => {
    const blockedUser = makeUser({ blocked: true, blockReason: "misconduct", blockUntil: "2026-12-01" });
    const result = canBook({ user: blockedUser, turf, date, slot, bookings, blockedSlots: blocked, settings, referenceNow });
    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.reason).toContain("paused until");
  });

  it("rejects closed turf", () => {
    const closedTurf = makeTurf({ enabled: false });
    const result = canBook({ user, turf: closedTurf, date, slot, bookings, blockedSlots: blocked, settings, referenceNow });
    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.reason).toContain("closed");
  });

  it("rejects disabled slot", () => {
    const disabledSlot = makeSlot("t-1", { enabled: false });
    const result = canBook({ user, turf, date, slot: disabledSlot, bookings, blockedSlots: blocked, settings, referenceNow });
    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.reason).toContain("not available");
  });
});

describe("canCancel", () => {
  it("allows cancellation of confirmed bookings regardless of slot time", () => {
    const future = makeBooking({ status: "confirmed", date: "2099-01-01" });
    const past = makeBooking({ status: "confirmed", date: "2020-01-01" });
    expect(canCancel(future).allowed).toBe(true);
    expect(canCancel(past).allowed).toBe(true);
  });

  it("rejects cancelled and completed bookings", () => {
    expect(canCancel(makeBooking({ status: "cancelled" })).allowed).toBe(false);
    expect(canCancel(makeBooking({ status: "cancelled_by_admin" })).allowed).toBe(false);
    expect(canCancel(makeBooking({ status: "completed" })).allowed).toBe(false);
  });
});

describe("generateBookingId", () => {
  it("formats as BK-YYYY-000001", () => {
    expect(generateBookingId(2026, 1)).toBe("BK-2026-000001");
    expect(generateBookingId(2026, 42)).toBe("BK-2026-000042");
    expect(generateBookingId(2027, 999)).toBe("BK-2027-000999");
  });
});
