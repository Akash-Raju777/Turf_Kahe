/**
 * Karpagam Campus Turf — data API contract.
 *
 * HARD RULE: screens/components import ONLY from this file. They never touch
 * storage, HTTP, or business rules directly.
 *
 * Phase 1: implemented by MockApi (device-local). Phase 2: replaced by an
 * HTTP client hitting the Spring Boot server at API_BASE_URL. Screens do not
 * change between phases.
 */

import {
  User,
  Turf,
  SlotTemplate,
  Booking,
  BookingStatus,
  SettingsEntry,
  BlockedSlot,
  AuditLog,
  Notification,
  GuestSession,
  Session,
} from "../types";

// ---------------------------------------------------------------------------
// Auth / session
// ---------------------------------------------------------------------------

export type LoginResult = {
  user: User;
  token: string; // opaque session token (JWT-shaped in Phase 2)
};

export type CurrentUserResult = { user: User } | { error: "not_authenticated" };

/** Everything the multi-step registration collects. Passwords are never stored. */
export type StudentRegistrationInput = {
  fullName: string;
  email: string;
  password: string;
  rollNumber: string;
  departmentId: string;
  programmeId: string;
  programmeDurationYears: number;
  admissionYear: number;
  /** Optional: defaults to the academic-calendar suggestion. */
  currentYear?: number;
  currentSemester?: number;
  /** admissionYear + programme duration. */
  graduationYear?: number;
  academicSource?: "calendar" | "self_reported";
};

export type RegistrationResult = {
  user: User;
  token: string;
  /** False when the account is already verified (e.g. Firebase not configured). */
  emailVerificationRequired: boolean;
};

export type EmailVerificationCheck = {
  verified: boolean;
  /** True when verification was simulated locally (Firebase not configured). */
  simulated: boolean;
};

export interface Api {
  // Auth
  loginWithGoogle(): Promise<LoginResult>;
  loginWithEmail(email: string, password: string): Promise<LoginResult>;
  /** Creates the student account (Firebase when configured) and a local profile. */
  registerStudent(input: StudentRegistrationInput): Promise<RegistrationResult>;
  resendVerificationEmail(): Promise<void>;
  /** Re-checks Firebase for the verification state of the current account. */
  checkEmailVerification(): Promise<EmailVerificationCheck>;
  /** Reloads the profile and recomputes year/semester from the academic calendar. */
  refreshStudentProfile(): Promise<User>;
  /** Only fields a student may change themselves. */
  updateStudentProfile(patch: { name?: string }): Promise<User>;
  /** Phase 1 seeded staff account for exercising guarded admin screens. */
  loginWithTestAdmin(): Promise<LoginResult>;
  createGuestSession(): Promise<GuestSession>;
  getSession(): Promise<Session | null>;
  logout(): Promise<void>;
  currentUser(): Promise<CurrentUserResult>;

  // Local preferences (device-only, never sent to a server)
  /** True once the first-launch onboarding has been completed or skipped. */
  getOnboardingSeen(): Promise<boolean>;
  /** Marks onboarding complete. Rejects if the write fails, so callers never claim success falsely. */
  setOnboardingSeen(): Promise<void>;
  /** Development-only reset so onboarding can be replayed. */
  clearOnboardingSeen(): Promise<void>;

  // Turfs
  getTurfs(): Promise<Turf[]>;
  getTurf(id: string): Promise<Turf | null>;

  // Slots
  getSlotsForTurf(turfId: string): Promise<SlotTemplate[]>;
  getSlotsForTurfWeekday(turfId: string, weekday: number): Promise<SlotTemplate[]>;
  getBookedSlotIds(turfId: string, date: string): Promise<string[]>;

  // Bookings (student)
  getMyBookings(): Promise<Booking[]>;
  getBooking(id: string): Promise<Booking | null>;
  createBooking(input: {
    turfId: string;
    sport: string;
    date: string; // YYYY-MM-DD
    slotId: string;
  }): Promise<{ booking: Booking; qrData: string }>;
  cancelBooking(bookingId: string): Promise<Booking>;

  // Admin: turfs
  createTurf(turf: Omit<Turf, "id" | "createdAt" | "updatedAt">): Promise<Turf>;
  updateTurf(id: string, patch: Partial<Turf>): Promise<Turf>;
  deleteTurf(id: string): Promise<void>;
  setTurfEnabled(id: string, enabled: boolean): Promise<Turf>;

  // Admin: slots
  createSlot(slot: Omit<SlotTemplate, "id">): Promise<SlotTemplate>;
  updateSlot(id: string, patch: Partial<SlotTemplate>): Promise<SlotTemplate>;
  deleteSlot(id: string): Promise<void>;

  // Admin: bookings
  getAllBookings(filters?: {
    date?: string;
    turfId?: string;
    studentId?: string;
    status?: BookingStatus;
    search?: string;
  }): Promise<Booking[]>;
  adminCreateBooking(input: {
    turfId: string;
    sport: string;
    studentId: string;
    date: string;
    slotId: string;
    reason: string;
  }): Promise<Booking>;
  adminCancelBooking(bookingId: string, reason: string): Promise<Booking>;
  adminMoveBooking(
    bookingId: string,
    newTurfId: string,
    newDate: string,
    newSlotId: string,
    reason: string
  ): Promise<Booking>;

  // Admin: blocks
  getBlockedSlots(): Promise<BlockedSlot[]>;
  createBlockedSlot(input: {
    turfId: string;
    date?: string;
    slotId?: string;
    reason: string;
  }): Promise<BlockedSlot>;
  deleteBlockedSlot(id: string): Promise<void>;

  // Admin: settings
  getSettings(): Promise<SettingsEntry[]>;
  updateSetting(key: string, value: string | number | boolean): Promise<SettingsEntry>;

  // Admin: students
  getStudents(filters?: {
    search?: string;
    blocked?: boolean;
    departmentId?: string;
    needsVerification?: boolean;
  }): Promise<User[]>;
  blockStudent(studentId: string, reason: string, until?: string): Promise<User>;
  unblockStudent(studentId: string): Promise<User>;
  getStudentHistory(studentId: string): Promise<{ bookings: Booking[]; noShows: number }>;
  /** Confirms a student's identity details (audited). */
  adminVerifyStudent(studentId: string, note: string): Promise<User>;
  /** Corrects a student's academic year/semester (audited). */
  adminSetAcademicRecord(
    studentId: string,
    year: number,
    semester: number,
    reason: string
  ): Promise<User>;
  /** Flags a roll number that needs correction (audited, student can still book). */
  adminFlagStudent(studentId: string, reason: string): Promise<User>;

  // Admin: QR check-in
  scanQr(qrData: string): Promise<{ booking: Booking; checkedInAt: string }>;

  // Admin: audit log
  getAuditLog(limit?: number): Promise<AuditLog[]>;

  // Notifications
  getNotifications(): Promise<Notification[]>;
  markNotificationRead(id: string): Promise<void>;
}

// Re-export getApi singleton so screens import from api.ts interface
export { getApi } from "./mockApi";
