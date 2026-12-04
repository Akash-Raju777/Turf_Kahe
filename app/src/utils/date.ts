/**
 * Asia/Kolkata date/time helpers for booking rules.
 * Kolkata = UTC+5:30, no DST. Offset is constant.
 * All business-rule time math uses UTC instants so device clock never matters.
 */
const KOLKATA_OFFSET_MINUTES = 5 * 60 + 30; // +5:30

/**
 * Current time as a JS Date (UTC instant).
 */
export function now(): Date {
  return new Date();
}

/**
 * Combine a Kolkata date (YYYY-MM-DD) with HH:mm time into a UTC-instant Date.
 * Example: "2026-11-28" + "15:30" → a Date whose getUTCHours() === 10.
 */
export function kolkataDateTime(dateStr: string, timeStr: string): Date {
  const [hh, mm] = timeStr.split(":").map(Number);
  const [yyyy, mo, dd] = dateStr.split("-").map(Number);
  // Kolkata wall-clock (yyyy,mo,dd,hh,mm) = UTC - 5:30
  const utcMs = Date.UTC(yyyy, mo - 1, dd, hh, mm) - KOLKATA_OFFSET_MINUTES * 60 * 1000;
  return new Date(utcMs);
}

/**
 * The Kolkata civil date (YYYY-MM-DD) for a given instant.
 *
 * Business-rule checks take an injectable `referenceNow` so they can be tested;
 * this keeps "today" anchored to that instant instead of the device clock.
 */
export function todayKolkataAt(reference: Date): string {
  // Shift UTC forward by 5:30 to get the Kolkata wall-clock date.
  const kolkataMs = reference.getTime() + KOLKATA_OFFSET_MINUTES * 60 * 1000;
  const d = new Date(kolkataMs);
  const yyyy = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mo}-${dd}`;
}

/**
 * Today's date in Asia/Kolkata as YYYY-MM-DD.
 */
export function todayKolkata(): string {
  return todayKolkataAt(now());
}

/**
 * Add days to a Kolkata date string.
 */
export function addDaysKolkata(dateStr: string, days: number): string {
  const [yyyy, mo, dd] = dateStr.split("-").map(Number);
  const d = new Date(Date.UTC(yyyy, mo - 1, dd));
  d.setUTCDate(d.getUTCDate() + days);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Is the given Kolkata date today?
 */
export function isKolkataToday(dateStr: string): boolean {
  return dateStr === todayKolkata();
}

/**
 * Is the given Kolkata date strictly in the future (after today)?
 */
export function isKolkataFuture(dateStr: string): boolean {
  return dateStr > todayKolkata();
}

/**
 * Weekday (0=Sun … 6=Sat) of a Kolkata civil date.
 *
 * Do NOT build an instant such as `new Date(date + "T00:00:00+05:30")` and read
 * getUTCDay(): Kolkata midnight is the previous day in UTC, so that returns the
 * wrong weekday. Treat the YYYY-MM-DD parts as a plain calendar date instead.
 */
export function kolkataWeekday(dateStr: string): number {
  const [yyyy, mo, dd] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(yyyy, mo - 1, dd)).getUTCDay();
}

/** Calendar year of a Kolkata date string (booking IDs use this). */
export function kolkataYear(dateStr: string): number {
  return Number(dateStr.slice(0, 4));
}

/**
 * Parse HH:mm to minutes since midnight.
 */
export function timeToMinutes(timeStr: string): number {
  const [hh, mm] = timeStr.split(":").map(Number);
  return hh * 60 + mm;
}
