/**
 * Central configuration for Karpagam Campus Turf app.
 * Phase 1: MockApi reads these defaults. Phase 2: API_BASE_URL points at the Spring Boot server.
 * Secrets must never be committed — keep them in .env only (not in this repo).
 */

declare const __DEV__: boolean;

export const APP_NAME = "Kahe Turf";

/**
 * True only in a development build (Metro dev server / Expo Go).
 * Used to hide developer-only affordances — never ship them to a store build.
 */
export const IS_DEV: boolean = typeof __DEV__ !== "undefined" ? __DEV__ : false;

/**
 * Phase 1 staff test sign-in opens an admin session without a credential check.
 * It is therefore allowed only in development builds, unless explicitly enabled
 * with EXPO_PUBLIC_ENABLE_TEST_ADMIN_SIGN_IN=1. Release builds must use a real
 * backend/admin login instead (see README.md).
 */
export function isTestAdminSignInEnabled(): boolean {
  const override = process.env.EXPO_PUBLIC_ENABLE_TEST_ADMIN_SIGN_IN;
  if (override === "1") return true;
  if (override === "0") return false;
  // __DEV__ is false in a release build; undefined in the Node test runner.
  return typeof __DEV__ !== "undefined" ? __DEV__ : true;
}

/**
 * Backend base URL. Phase 1 uses MockApi so this is unused at runtime,
 * but kept here so Phase 2 only needs to wire HTTP to this value.
 * Override via environment if Expo supports it at build time.
 */
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:8080";

/**
 * College email domain allowed to sign in. Placeholder until the college confirms.
 * Checked on the SERVER in Phase 2; the app only mirrors it for validation hints.
 */
export const ALLOWED_EMAIL_DOMAIN = process.env.EXPO_PUBLIC_ALLOWED_EMAIL_DOMAIN ?? "kahedu.edu.in";

/**
 * Timezone used everywhere. Asia/Kolkata (UTC+5:30, no DST).
 */
export const TIMEZONE = "Asia/Kolkata";

/**
 * Firebase configuration (Phase 2: real Firebase project values).
 * Phase 1: MockApi simulates Firebase Auth + Google Sign-In behavior.
 */
export const FIREBASE_CONFIG = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? "",
};

/**
 * Default business-rule settings (admin-editable, stored as data, never hard-coded
 * in rule logic). These are the Phase 1 seed defaults — confirm with the college.
 */
export const DEFAULT_SETTINGS = {
  dailyLimit: 1,                                    // max active bookings per student per day
  cancellationCutoffMinutes: 120,                   // 2 hours before slot start
  bookingWindowDays: 7,                             // book from today up to 7 days ahead
  bookingClosesMinutesBeforeStart: 15,              // booking closes 15 min before slot
  checkInWindowMinutesBefore: 15,                   // check-in from 15 min before start
  checkInWindowMinutesAfter: 15,                    // check-in until 15 min after start
  noShowThreshold: 3,                               // no-shows within window
  noShowWindowDays: 30,                             // suspension evaluation window
  noShowSuspensionDays: 7,                          // suspension length
} as const;

/**
 * Default PM slot templates for all turfs (admin-editable per turf/weekday).
 * Times are HH:mm in Asia/Kolkata.
 */
export const DEFAULT_SLOTS = [
  { startTime: "15:30", endTime: "16:30" },
  { startTime: "16:45", endTime: "17:45" },
  { startTime: "18:00", endTime: "19:00" },
  { startTime: "19:15", endTime: "20:15" },
  { startTime: "20:30", endTime: "21:30" },
  { startTime: "21:45", endTime: "22:45" },
] as const;

/**
 * The five campus amenities shown for every turf. This is the single source of
 * truth: the student turf details screen and the admin turf editor both read
 * it, so the two can never drift apart.
 *
 * Changing this list also changes the seeded turf records (see mockApi
 * ensureSeeded), which keeps amenities consistent on devices that already have
 * local data.
 */
export const AMENITY_OPTIONS: readonly string[] = [
  "Restrooms",
  "Drinking Water",
  "Clean & Safe",
  "Night Stadium Lighting",
  "First Aid",
];

/** One short, calm description per amenity. */
export const AMENITY_DETAILS: Record<string, string> = {
  Restrooms: "Clean and accessible restroom facilities.",
  "Drinking Water": "Drinking water facility available on campus.",
  "Clean & Safe": "Clean and properly maintained playing area.",
  "Night Stadium Lighting": "Stadium floodlights for evening and night matches.",
  "First Aid": "Basic first-aid assistance available on campus.",
};

/** Canonical display order: known amenities first, then anything unrecognised. */
export function amenityRank(amenity: string): number {
  const index = AMENITY_OPTIONS.indexOf(amenity);
  return index === -1 ? AMENITY_OPTIONS.length : index;
}

/**
 * All 3 campus turfs (seed data — real names/photos come from /assets later).
 */
export const DEFAULT_TURFS = [
  {
    id: "turf-1",
    name: "Turf 1",
    description: "Premium campus turf for box cricket and 5-a-side football.",
    sports: ["Box Cricket", "5-a-side Football"],
    amenities: [...AMENITY_OPTIONS],
    openDays: [0, 1, 2, 3, 4, 5, 6],
    enabled: true,
  },
  {
    id: "turf-2",
    name: "Turf 2",
    description: "Premium campus turf for box cricket and 5-a-side football.",
    sports: ["Box Cricket", "5-a-side Football"],
    amenities: [...AMENITY_OPTIONS],
    openDays: [0, 1, 2, 3, 4, 5, 6],
    enabled: true,
  },
  {
    id: "turf-3",
    name: "Turf 3",
    description: "Multi-sport campus turf for football and handball.",
    sports: ["5-a-side Football", "7-a-side Football", "Handball"],
    amenities: [...AMENITY_OPTIONS],
    openDays: [0, 1, 2, 3, 4, 5, 6],
    enabled: true,
  },
] as const;

/**
 * Phase 1 test accounts. No real auth yet — server will verify college email domain.
 */
export const TEST_ACCOUNTS = [
  { id: "user-1", email: `student1@${ALLOWED_EMAIL_DOMAIN}`, name: "Arjun Karthik", role: "student" as const, studentId: "KA21CS001", department: "CSE", year: 3 },
  { id: "user-2", email: `student2@${ALLOWED_EMAIL_DOMAIN}`, name: "Priya M.", role: "student" as const, studentId: "KA21CS002", department: "CSE", year: 3 },
  { id: "user-3", email: `admin@${ALLOWED_EMAIL_DOMAIN}`, name: "Sports Office Admin", role: "admin" as const, studentId: "STAFF001", department: "Sports", year: undefined },
] as const;
