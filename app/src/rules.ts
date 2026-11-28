/**
 * Karpagam Campus Turf — business rules (source of truth on the client for Phase 1).
 * All functions are pure: pass in now(), bookings, settings, etc.
 * All times Asia/Kolkata.
 *
 * Phase 2: the server booking service mirrors these rules + database constraints.
 */

import {
  Booking,
  BlockedSlot,
  BookingStatus,
  SettingsEntry,
  SlotTemplate,
  Turf,
  User,
} from "./types";
import {
  addDaysKolkata,
  kolkataDateTime,
  kolkataWeekday,
  todayKolkata,
  timeToMinutes,
  isKolkataToday,
  isKolkataFuture,
  now,
} from "./utils/date";
import { DEFAULT_SETTINGS } from "./config";

type Settings = Record<string, SettingsEntry["value"]>;

function setting(settings: Settings, key: string, fallback: number | boolean | string): number | boolean | string {
  const v = settings[key];
  return v !== undefined ? v : fallback;
}

/** Active statuses. A booking that is active blocks its slot and its student's day. */
export const ACTIVE_STATUSES: BookingStatus[] = ["confirmed", "checked_in"];

/** Non-active statuses. */
export const NON_ACTIVE_STATUSES: BookingStatus[] = [
  "cancelled",
  "no_show",
  "completed",
  "cancelled_by_admin",
];

/**
 * Today's date in Asia/Kolkata (YYYY-MM-DD).
 */
export function getTodayKolkata(): string {
  return todayKolkata();
}

/**
 * Current instant as a JS Date (UTC instant). Use for comparisons with Kolkata zoned datetimes.
 */
export function getNow(): Date {
  return now();
}

/**
 * Combine a turf slot's start/end time with a date into Kolkata datetimes.
 */
export function slotDateTime(date: string, slot: SlotTemplate): {
  start: Date;
  end: Date;
} {
  return {
    start: kolkataDateTime(date, slot.startTime),
    end: kolkataDateTime(date, slot.endTime),
  };
}

/**
 * Is this slot already in the past (by Asia/Kolkata time)?
 * Past slots cannot be booked.
 */
export function isPastSlot(
  date: string,
  slot: SlotTemplate,
  referenceNow: Date = getNow()
): boolean {
  const { start } = slotDateTime(date, slot);
  return referenceNow > start;
}

/**
 * Has booking closed for this slot (15 minutes before start by default)?
 */
export function isBookingClosed(
  date: string,
  slot: SlotTemplate,
  settings: Settings,
  referenceNow: Date = getNow()
): boolean {
  const closesBefore = Number(
    setting(settings, "bookingClosesMinutesBeforeStart", DEFAULT_SETTINGS.bookingClosesMinutesBeforeStart)
  );
  const { start } = slotDateTime(date, slot);
  const closesAt = new Date(start.getTime() - closesBefore * 60 * 1000);
  return referenceNow > closesAt;
}

/**
 * Is the date within the booking window (today up to N days ahead)?
 */
export function isWithinBookingWindow(
  date: string,
  settings: Settings
): boolean {
  const windowDays = Number(
    setting(settings, "bookingWindowDays", DEFAULT_SETTINGS.bookingWindowDays)
  );
  const today = getTodayKolkata();
  if (date < today) return false;
  const maxDate = addDaysKolkata(today, windowDays);
  return date <= maxDate;
}

/**
 * Does the student already have an active booking on this date?
 * Unique (student, date) for active bookings. Cancelling frees the student.
 */
export function hasActiveBookingToday(
  studentId: string,
  date: string,
  bookings: Booking[]
): Booking | undefined {
  return bookings.find(
    (b) =>
      b.studentId === studentId &&
      b.date === date &&
      ACTIVE_STATUSES.includes(b.status as BookingStatus)
  );
}

/**
 * Is this turf+date+slot already booked by an active booking?
 * Unique (turf, date, slot) for active bookings.
 */
export function isSlotTaken(
  turfId: string,
  date: string,
  slotId: string,
  bookings: Booking[]
): Booking | undefined {
  return bookings.find(
    (b) =>
      b.turfId === turfId &&
      b.date === date &&
      b.slotId === slotId &&
      ACTIVE_STATUSES.includes(b.status as BookingStatus)
  );
}

/**
 * Is the turf enabled and open on this weekday?
 */
export function isTurfOpen(turf: Turf, weekday: number): boolean {
  return turf.enabled && turf.openDays.includes(weekday);
}

/**
 * Is the slot template enabled?
 */
export function isSlotEnabled(slot: SlotTemplate): boolean {
  return slot.enabled;
}

/**
 * Is the slot blocked (whole date or specific slot)?
 */
export function isBlocked(
  turfId: string,
  date: string,
  slotId: string,
  blockedSlots: BlockedSlot[]
): boolean {
  return blockedSlots.some((b) => {
    if (b.turfId !== turfId) return false;
    if (b.date && b.date !== date) return false;
    if (b.date && b.slotId && b.slotId !== slotId) return false;
    if (!b.date && b.slotId) return false; // slot-only blocks require a date
    return true;
  });
}

/**
 * Get blocked reason if any.
 */
export function getBlockedReason(
  turfId: string,
  date: string,
  slotId: string,
  blockedSlots: BlockedSlot[]
): string | undefined {
  const b = blockedSlots.find((bl) => {
    if (bl.turfId !== turfId) return false;
    if (bl.date && bl.date !== date) return false;
    if (bl.date && bl.slotId && bl.slotId !== slotId) return false;
    return true;
  });
  return b?.reason;
}

/**
 * Is the student blocked from booking?
 */
export function isStudentBlocked(user: User): { blocked: boolean; reason?: string; until?: string } {
  if (!user.blocked) return { blocked: false };
  return {
    blocked: true,
    reason: user.blockReason,
    until: user.blockUntil,
  };
}

/**
 * Full eligibility check: can this student book this turf/date/slot right now?
 * Returns { allowed: true } or { allowed: false, reason }.
 */
export function canBook({
  user,
  turf,
  date,
  slot,
  bookings,
  blockedSlots,
  settings,
  referenceNow = getNow(),
}: {
  user: User;
  turf: Turf;
  date: string;
  slot: SlotTemplate;
  bookings: Booking[];
  blockedSlots: BlockedSlot[];
  settings: Settings;
  referenceNow?: Date;
}): { allowed: true } | { allowed: false; reason: string } {
  // Student not blocked
  const block = isStudentBlocked(user);
  if (block.blocked) {
    return {
      allowed: false,
      reason: block.until
        ? `Booking is paused until ${block.until}.`
        : "Your account is blocked. Contact the sports office.",
    };
  }

  // Turf open (weekday of the Kolkata civil date, not of a UTC instant)
  const weekday = kolkataWeekday(date);
  if (!isTurfOpen(turf, weekday)) {
    return { allowed: false, reason: "This turf is closed on that day." };
  }

  // Slot enabled
  if (!isSlotEnabled(slot)) {
    return { allowed: false, reason: "This slot is not available." };
  }

  // Past slot — checked before the booking window so a date that has already
  // elapsed reports "past" rather than the misleading "too far ahead" message
  // (the window check reads the real clock, the past check uses referenceNow).
  if (isPastSlot(date, slot, referenceNow)) {
    return { allowed: false, reason: "Past slots cannot be booked." };
  }

  // Booking window
  if (!isWithinBookingWindow(date, settings)) {
    const windowDays = Number(
      setting(settings, "bookingWindowDays", DEFAULT_SETTINGS.bookingWindowDays)
    );
    return {
      allowed: false,
      reason: `You can book up to ${windowDays} days ahead.`,
    };
  }

  // Booking closed (15 min before start)
  if (isBookingClosed(date, slot, settings, referenceNow)) {
    return {
      allowed: false,
      reason: "Booking closed for this slot. Pick another time.",
    };
  }

  // Blocked
  const blockedReason = getBlockedReason(turf.id, date, slot.id, blockedSlots);
  if (blockedReason) {
    return { allowed: false, reason: blockedReason };
  }

  // One active booking per student per day
  const existing = hasActiveBookingToday(user.id, date, bookings);
  if (existing) {
    return {
      allowed: false,
      reason: "You already have a booking today. Cancel it first to pick a different slot.",
    };
  }

  // Slot not taken
  const taken = isSlotTaken(turf.id, date, slot.id, bookings);
  if (taken) {
    return {
      allowed: false,
      reason: "Someone just booked this slot. Please choose another.",
    };
  }

  return { allowed: true };
}

/**
 * Can the student cancel this booking? Until cutoff before start (default 2h).
 */
export function canCancel(
  booking: Booking,
  settings: Settings,
  referenceNow: Date = getNow()
): { allowed: boolean; reason?: string } {
  if (!ACTIVE_STATUSES.includes(booking.status as BookingStatus)) {
    return { allowed: false, reason: "This booking cannot be cancelled." };
  }

  const cutoff = Number(
    setting(settings, "cancellationCutoffMinutes", DEFAULT_SETTINGS.cancellationCutoffMinutes)
  );

  // Reconstruct slot start from snapshot
  const { start } = slotDateTime(booking.date, {
    id: booking.slotId,
    turfId: booking.turfId,
    weekday: 0,
    startTime: booking.slotStart,
    endTime: booking.slotEnd,
    order: 0,
    enabled: true,
  });

  const cutoffAt = new Date(start.getTime() - cutoff * 60 * 1000);
  if (referenceNow > cutoffAt) {
    return {
      allowed: false,
      reason: `Cancellation closed ${cutoff / 60} hours before the slot. Contact the sports office.`,
    };
  }

  return { allowed: true };
}

/**
 * Can this booking be checked in? Window: from 15 min before to 15 min after start.
 */
export function canCheckIn(
  booking: Booking,
  settings: Settings,
  referenceNow: Date = getNow()
): { allowed: boolean; reason?: string } {
  if (booking.status === "checked_in") {
    return { allowed: false, reason: "Already checked in." };
  }
  if (!ACTIVE_STATUSES.includes(booking.status as BookingStatus)) {
    return { allowed: false, reason: "This booking cannot be checked in." };
  }

  const before = Number(
    setting(settings, "checkInWindowMinutesBefore", DEFAULT_SETTINGS.checkInWindowMinutesBefore)
  );
  const after = Number(
    setting(settings, "checkInWindowMinutesAfter", DEFAULT_SETTINGS.checkInWindowMinutesAfter)
  );

  const { start } = slotDateTime(booking.date, {
    id: booking.slotId,
    turfId: booking.turfId,
    weekday: 0,
    startTime: booking.slotStart,
    endTime: booking.slotEnd,
    order: 0,
    enabled: true,
  });

  const windowStart = new Date(start.getTime() - before * 60 * 1000);
  const windowEnd = new Date(start.getTime() + after * 60 * 1000);

  if (referenceNow < windowStart) {
    return {
      allowed: false,
      reason: `Check-in opens ${before} minutes before the slot.`,
    };
  }
  if (referenceNow > windowEnd) {
    return {
      allowed: false,
      reason: "Check-in window has closed. This slot may be released as a walk-in.",
    };
  }

  return { allowed: true };
}

/**
 * Has the student become a no-show? Not checked in by 15 min after start.
 */
export function isNoShow(
  booking: Booking,
  settings: Settings,
  referenceNow: Date = getNow()
): boolean {
  if (booking.status !== "confirmed") return false;
  const { start } = slotDateTime(booking.date, {
    id: booking.slotId,
    turfId: booking.turfId,
    weekday: 0,
    startTime: booking.slotStart,
    endTime: booking.slotEnd,
    order: 0,
    enabled: true,
  });
  const after = Number(
    setting(settings, "checkInWindowMinutesAfter", DEFAULT_SETTINGS.checkInWindowMinutesAfter)
  );
  const noShowAt = new Date(start.getTime() + after * 60 * 1000);
  return referenceNow > noShowAt;
}

/**
 * Generate a human-readable booking ID: BK-YYYY-000001.
 */
export function generateBookingId(year: number, sequence: number): string {
  return `BK-${year}-${String(sequence).padStart(6, "0")}`;
}

/**
 * Get active slot templates for a turf on a given weekday, ordered.
 */
export function getSlotsForTurfWeekday(
  turf: Turf,
  slots: SlotTemplate[],
  weekday: number
): SlotTemplate[] {
  return slots
    .filter((s) => s.turfId === turf.id && s.weekday === weekday && s.enabled)
    .sort((a, b) => a.order - b.order);
}