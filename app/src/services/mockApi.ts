/**
 * Karpagam Campus Turf — MockApi (Phase 1).
 * Implements src/services/api.ts using device-local AsyncStorage.
 * Enforces src/rules.ts on every write. Screens never import this directly.
 *
 * Phase 2: delete/replace this file with an HTTP client; the api.ts interface
 * and all screens stay unchanged.
 */

import {
  Api,
  EmailVerificationCheck,
  RegistrationResult,
  StudentRegistrationInput,
} from "./api";
import { storage } from "./storage";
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
  AuthenticatedSession,
  GuestSession,
  Session,
} from "../types";
import {
  ACTIVE_STATUSES,
  canBook,
  canCancel,
  generateBookingId,
  getNow,
} from "../rules";
import {
  DEFAULT_SETTINGS,
  DEFAULT_SLOTS,
  DEFAULT_TURFS,
  TEST_ACCOUNTS,
  ALLOWED_EMAIL_DOMAIN,
  LOCAL_TEST_PASSWORD,
  isTestAdminSignInEnabled,
} from "../config";
import { kolkataYear, timeToMinutes, todayKolkata } from "../utils/date";
import {
  isFirebaseConfigured,
  reloadFirebaseUser,
  registerWithCollegeEmail,
  sendCollegeVerificationEmail,
  setFirebaseDisplayName,
  signInWithCollegeEmail,
  signOutOfFirebase,
} from "./firebase";
import { ACADEMIC_CALENDAR, findDepartment, findProgramme } from "../academic/catalogue";
import {
  checkRollAgainstSelection,
  isValidCollegeEmail,
  kolkataDateParts,
  normaliseRollNumber,
  parseRollNumber,
  passwordProblems,
  resolveAcademicStanding,
} from "../academic/standing";
import { hashPassword, hashesMatch } from "./password";

// ---------------------------------------------------------------------------
// Storage keys
// ---------------------------------------------------------------------------

const USERS_KEY = "users";
const TURFS_KEY = "turfs";
const SLOTS_KEY = "slots";
const SETTINGS_KEY = "settings";
const BOOKINGS_KEY = "bookings";
const BLOCKS_KEY = "blocked_slots";
const AUDIT_KEY = "audit_log";
const NOTIFICATIONS_KEY = "notifications";
const SESSION_KEY = "session";
const SEQUENCE_KEY = "booking_sequence";
const ONBOARDING_KEY = "onboarding_seen";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function nowIso(): string {
  return getNow().toISOString();
}

function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Serialises read-modify-write sequences.
 *
 * AsyncStorage has no transactions. Without this queue, two overlapping calls
 * (double tap, two awaited actions) can both validate against the same snapshot
 * and both write — creating duplicate bookings or losing a profile update. Every
 * mutation that enforces a uniqueness rule runs through here; plain reads stay
 * parallel.
 */
class SerialQueue {
  private tail: Promise<unknown> = Promise.resolve();

  run<T>(task: () => Promise<T>): Promise<T> {
    const result = this.tail.then(task, task);
    // Keep the chain alive even when a task rejects.
    this.tail = result.then(
      () => undefined,
      () => undefined
    );
    return result;
  }
}

async function getJson<T>(key: string, fallback: T | null = null): Promise<T> {
  const value = await storage.get<T>(key);
  if (value !== null) return value;
  return (fallback ?? []) as T;
}

async function setJson<T>(key: string, value: T): Promise<void> {
  await storage.set(key, value);
}

function pushAudit(
  adminId: string,
  adminName: string,
  action: string,
  entityType: string,
  entityId: string,
  oldValue?: string,
  newValue?: string,
  reason?: string
): Promise<void> {
  const log: AuditLog = {
    id: uid(),
    adminId,
    adminName,
    action,
    entityType,
    entityId,
    oldValue,
    newValue,
    reason,
    createdAt: nowIso(),
  };
  return (async () => {
    const logs = await getJson<AuditLog[]>(AUDIT_KEY, null);
    logs.push(log);
    await setJson(AUDIT_KEY, logs);
  })();
}

const notificationWrites = new SerialQueue();

function addNotification(
  userId: string,
  n: Omit<Notification, "id" | "createdAt" | "userId" | "read">
): Promise<void> {
  const notif: Notification = {
    ...n,
    id: uid(),
    userId,
    createdAt: nowIso(),
    read: false,
  };
  return notificationWrites.run(async () => {
    const list = await getJson<Notification[]>(NOTIFICATIONS_KEY, null);
    list.push(notif);
    await setJson(NOTIFICATIONS_KEY, list);
  });
}

function isActive(status: BookingStatus): boolean {
  return ACTIVE_STATUSES.includes(status);
}

function validateClock(value: string, label: string): number {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new Error(`${label} must use HH:mm format (00:00 to 23:59).`);
  }
  return timeToMinutes(value);
}

function validateSlotTimes(
  slot: Pick<SlotTemplate, "turfId" | "weekday" | "startTime" | "endTime" | "enabled">,
  all: SlotTemplate[],
  ignoreId?: string
): void {
  const start = validateClock(slot.startTime, "Start time");
  const end = validateClock(slot.endTime, "End time");
  if (start >= end) throw new Error("End time must be after start time.");
  if (!slot.enabled) return;

  const overlaps = all.some((other) => {
    if (!other.enabled || other.id === ignoreId) return false;
    if (other.turfId !== slot.turfId || other.weekday !== slot.weekday) return false;
    const otherStart = timeToMinutes(other.startTime);
    const otherEnd = timeToMinutes(other.endTime);
    return start < otherEnd && end > otherStart;
  });
  if (overlaps) throw new Error("This timing overlaps another enabled slot on the same day.");
}

const SETTING_LIMITS: Record<string, [number, number]> = {
  dailyLimit: [1, 20],
  bookingWindowDays: [0, 90],
  bookingClosesMinutesBeforeStart: [0, 24 * 60],
};

function validateSettingValue(key: string, value: string | number | boolean): void {
  const limits = SETTING_LIMITS[key];
  if (!limits) throw new Error(`Unknown setting: ${key}.`);
  if (typeof value !== "number" || !Number.isInteger(value) || value < limits[0] || value > limits[1]) {
    throw new Error(`${key} must be a whole number between ${limits[0]} and ${limits[1]}.`);
  }
}

// ---------------------------------------------------------------------------
// Seed initialization (runs once on first load)
// ---------------------------------------------------------------------------

async function ensureSeeded(): Promise<void> {
  const [existingTurfs, existingSlots, existingSettings, bookings, blocks, audit, notifications, sequence] = await Promise.all([
    storage.get<Turf[]>(TURFS_KEY),
    storage.get<SlotTemplate[]>(SLOTS_KEY),
    storage.get<SettingsEntry[]>(SETTINGS_KEY),
    storage.get<Booking[]>(BOOKINGS_KEY),
    storage.get<BlockedSlot[]>(BLOCKS_KEY),
    storage.get<AuditLog[]>(AUDIT_KEY),
    storage.get<Notification[]>(NOTIFICATIONS_KEY),
    storage.get<number>(SEQUENCE_KEY),
  ]);

  // Repair public demo data without overwriting existing user bookings/settings.
  if (!existingTurfs) {
    const turfs = [...DEFAULT_TURFS].map((t) => ({
      ...t,
      openDays: [...t.openDays],
      amenities: [...t.amenities],
      sports: [...t.sports],
      createdAt: nowIso(),
      updatedAt: nowIso(),
    }));
    await setJson<Turf[]>(TURFS_KEY, turfs);
  } else {
    // Repair only missing metadata; administrator edits must persist.
    const updatedTurfs = existingTurfs.map((turf) => {
      const seed = DEFAULT_TURFS.find((candidate) => candidate.id === turf.id);
      if (!seed) return turf;
      return {
        ...turf,
        name: turf.name || seed.name,
        description: turf.description ?? seed.description,
        sports: turf.sports && turf.sports.length > 0 ? turf.sports : [...seed.sports],
        amenities: turf.amenities ? [...turf.amenities] : [...seed.amenities],
      };
    });
    // Only write when the seed actually differs — this used to re-write every
    // turf on every launch.
    const seedChanged = updatedTurfs.some(
      (turf, index) => JSON.stringify(turf) !== JSON.stringify(existingTurfs[index])
    );
    if (seedChanged) await setJson<Turf[]>(TURFS_KEY, updatedTurfs);
  }

  // Seed default slots for all weekdays on all turfs
  if (!existingSlots) {
    const slots: SlotTemplate[] = [];
    [...DEFAULT_TURFS].forEach((t) => {
      for (let weekday = 0; weekday < 7; weekday++) {
        [...DEFAULT_SLOTS].forEach((s, i) => {
          slots.push({
            id: `slot-${t.id}-${weekday}-${i}`,
            turfId: t.id,
            weekday,
            startTime: s.startTime,
            endTime: s.endTime,
            order: i,
            enabled: true,
          });
        });
      }
    });
    await setJson<SlotTemplate[]>(SLOTS_KEY, slots);
  }

  if (!existingSettings) {
    const settings: SettingsEntry[] = Object.entries(DEFAULT_SETTINGS).map(([k, v]) => ({ key: k, value: v }));
    await setJson<SettingsEntry[]>(SETTINGS_KEY, settings);
  } else {
    const settings = existingSettings.filter(({ key }) => key in DEFAULT_SETTINGS);
    if (settings.length !== existingSettings.length) await setJson(SETTINGS_KEY, settings);
  }
  if (!bookings) {
    await setJson<Booking[]>(BOOKINGS_KEY, []);
  } else {
    type StoredBooking = Omit<Booking, "status"> & {
      status: BookingStatus | "checked_in" | "no_show";
      qrToken?: string;
      checkedInAt?: string;
      checkedInBy?: string;
      checkedInByName?: string;
      checkedInMethod?: string;
    };
    const migratedBookings: Booking[] = (bookings as StoredBooking[]).map((stored) => {
      const { status, qrToken, checkedInAt, checkedInBy, checkedInByName, checkedInMethod, ...booking } = stored;
      return {
        ...booking,
        sport: booking.sport ?? "5-a-side Football",
        status: status === "checked_in" ? "confirmed" : status === "no_show" ? "completed" : status,
      };
    });
    await setJson<Booking[]>(BOOKINGS_KEY, migratedBookings);
  }
  if (!blocks) await setJson<BlockedSlot[]>(BLOCKS_KEY, []);
  if (!audit) await setJson<AuditLog[]>(AUDIT_KEY, []);
  if (!notifications) {
    await setJson<Notification[]>(NOTIFICATIONS_KEY, []);
  } else {
    const current = notifications.filter(({ type }) => String(type) !== "no_show_recorded");
    if (current.length !== notifications.length) await setJson(NOTIFICATIONS_KEY, current);
  }
  if (sequence === null) await setJson<number>(SEQUENCE_KEY, 1);
}

/**
 * Recomputes the current year/semester from the admission year and the academic
 * calendar. Never trusts a stored year: progression happens on every load.
 */
function withAcademicStanding(user: User): { user: User; changed: boolean } {
  if (user.role !== "student" || !user.admissionYear) return { user, changed: false };
  // A confirmed student selection is kept as entered; only calendar-derived
  // profiles advance automatically.
  if (user.academicSource === "self_reported" && user.currentYear && user.currentSemester) {
    return { user, changed: false };
  }

  const standing = resolveAcademicStanding({
    admissionYear: user.admissionYear,
    programmeDurationYears: user.programmeDurationYears,
    today: kolkataDateParts(),
  });

  const changed =
    user.currentYear !== standing.year ||
    user.currentSemester !== standing.semester ||
    user.academicYearLabel !== standing.academicYearLabel ||
    user.academicStatus !== standing.status;

  if (!changed) return { user, changed: false };

  return {
    changed: true,
    user: {
      ...user,
      currentYear: standing.year,
      currentSemester: standing.semester,
      academicYearLabel: standing.academicYearLabel,
      academicStatus: standing.status,
      academicUpdatedAt: nowIso(),
      year: standing.year ?? user.year,
    },
  };
}

/** Admission year implied by "this is my Nth year" in the current academic year. */
function admissionYearForStudyYear(studyYear: number): number {
  const today = kolkataDateParts();
  const academicYearStart =
    today.month >= ACADEMIC_CALENDAR.academicYearStartMonth ? today.year : today.year - 1;
  return academicYearStart - (studyYear - 1);
}

/**
 * Phase 1 demo accounts are seeded before registration exists. Fill in their
 * academic profile once, without touching anything a student edited later.
 */
function backfillDemoProfile(user: User): User {
  const isDemo = TEST_ACCOUNTS.some((account) => account.id === user.id);
  if (!isDemo || user.role !== "student" || user.admissionYear) return user;
  const programme = findProgramme("be-cse");
  const department = findDepartment("cse");
  return {
    ...user,
    uid: user.uid ?? user.id,
    rollNumber: user.rollNumber ?? user.studentId,
    departmentId: user.departmentId ?? department?.id,
    degree: user.degree ?? programme?.degree,
    programmeId: user.programmeId ?? programme?.id,
    programmeName: user.programmeName ?? programme?.name,
    programmeDurationYears: user.programmeDurationYears ?? programme?.durationYears ?? 4,
    admissionYear: admissionYearForStudyYear(user.year ?? 1),
    academicSource: "calendar",
    emailVerified: user.emailVerified ?? true,
    profileComplete: true,
    accountStatus: user.blocked ? "blocked" : "active",
    rollNumberVerified: true,
  };
}

async function ensureTestAccounts(): Promise<User[]> {
  const users = await storage.get<User[]>(USERS_KEY);
  if (users?.length) {
    const migrated = users.map(backfillDemoProfile);
    if (migrated.some((entry, index) => entry !== users[index])) {
      await setJson<User[]>(USERS_KEY, migrated);
    }
    return migrated;
  }
  const seeded = [...TEST_ACCOUNTS].map((u) =>
    backfillDemoProfile({ ...u, createdAt: nowIso() } as User)
  );
  await setJson<User[]>(USERS_KEY, seeded);
  return seeded;
}

async function getSettingsMap(): Promise<Record<string, SettingsEntry["value"]>> {
  const list = await getJson<SettingsEntry[]>(SETTINGS_KEY, null);
  const map: Record<string, SettingsEntry["value"]> = {};
  list.forEach((s) => {
    map[s.key] = s.value;
  });
  return map;
}

// ---------------------------------------------------------------------------
// MockApi class
// ---------------------------------------------------------------------------

export class MockApi implements Api {
  private initialized = false;
  private initializing: Promise<void> | null = null;
  private readonly mutations = new SerialQueue();

  private async init(): Promise<void> {
    if (this.initialized) return;
    if (!this.initializing) {
      this.initializing = ensureSeeded().then(() => {
        this.initialized = true;
      }).catch((error) => {
        this.initializing = null;
        throw error;
      });
    }
    await this.initializing;
  }

  /** Writes a profile patch and returns the record with year/semester refreshed. */
  private async patchUser(userId: string, patch: Partial<User>): Promise<User> {
    const users = await getJson<User[]>(USERS_KEY, null);
    const index = users.findIndex((entry) => entry.id === userId);
    if (index === -1) throw new Error("Student profile not found.");
    const updated = withAcademicStanding({ ...users[index], ...patch }).user;
    users[index] = updated;
    await setJson<User[]>(USERS_KEY, users);
    return updated;
  }

  async loginWithGoogle(): Promise<{ user: User; token: string }> {
    // No Google OAuth provider is configured for this project. The previous
    // Phase-1 implementation signed in as the first seeded student without any
    // credential, which is an authentication bypass. Fail explicitly until a
    // real provider (and its ID-token exchange) is wired up.
    throw new Error(
      "Google sign-in is not configured. Use your college email and password."
    );
  }

  async loginWithEmail(email: string, password: string): Promise<{ user: User; token: string }> {
    await this.init();
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidCollegeEmail(normalizedEmail, ALLOWED_EMAIL_DOMAIN)) {
      throw new Error("Please sign in with your college email.");
    }

    if (!password) throw new Error("Enter your password.");

    // Phase 1 (Firebase values absent): match the locally registered profile by
    // email and verify the stored local password hash before creating a session.
    // stored on the device — real credential checks require the Firebase config.
    if (!isFirebaseConfigured()) {
      const users = await ensureTestAccounts();
      const existing = users.find((user) => user.email.toLowerCase() === normalizedEmail);
      if (!existing) {
        throw new Error("No account found for this email. Create a student account to register.");
      }
      const expectedHash = existing.passwordHash ??
        (TEST_ACCOUNTS.some((account) => account.email.toLowerCase() === normalizedEmail)
          ? await hashPassword(LOCAL_TEST_PASSWORD)
          : undefined);
      const providedHash = await hashPassword(password);
      if (!hashesMatch(expectedHash, providedHash)) {
        throw new Error("The email or password is incorrect.");
      }
      const token = `local_session_${uid()}`;
      await setJson(SESSION_KEY, { mode: "authenticated", userId: existing.id, token, createdAt: nowIso() });
      return { user: existing, token };
    }

    const credential = await signInWithCollegeEmail(normalizedEmail, password);
    const users = await ensureTestAccounts();
    const existing = users.find((user) => user.email.toLowerCase() === normalizedEmail);
    const user: User = existing ?? {
      id: credential.user.uid,
      uid: credential.user.uid,
      email: normalizedEmail,
      name: credential.user.displayName ?? normalizedEmail.split("@")[0],
      role: "student",
      emailVerified: credential.user.emailVerified,
      profileComplete: false,
      accountStatus: credential.user.emailVerified ? "active" : "pending_verification",
      createdAt: nowIso(),
    };
    if (!existing) {
      users.push(user);
      await setJson<User[]>(USERS_KEY, users);
    }
    const token = await credential.user.getIdToken();
    await setJson(SESSION_KEY, { mode: "authenticated", userId: user.id, token, createdAt: nowIso() });
    // Unverified or half-registered accounts are routed by the login screen, not
    // blocked here, so the student can finish verification.
    return { user, token };
  }

  async registerStudent(input: StudentRegistrationInput): Promise<RegistrationResult> {
    return this.mutations.run(() => this.registerStudentLocked(input));
  }

  private async registerStudentLocked(
    input: StudentRegistrationInput
  ): Promise<RegistrationResult> {
    await this.init();

    const fullName = input.fullName.trim().replace(/\s+/g, " ");
    const email = input.email.trim().toLowerCase();
    const rollNumber = normaliseRollNumber(input.rollNumber ?? "");

    if (fullName.length < 3) throw new Error("Enter your full name.");
    if (!isValidCollegeEmail(email, ALLOWED_EMAIL_DOMAIN)) {
      throw new Error(`Use your @${ALLOWED_EMAIL_DOMAIN} college email.`);
    }
    const weak = passwordProblems(input.password);
    if (weak.length > 0) throw new Error(weak[0]);

    const programme = findProgramme(input.programmeId);
    const department = findDepartment(input.departmentId);
    if (!programme) throw new Error("Select your programme.");
    if (!department || programme.departmentId !== department.id) {
      throw new Error("Select a programme offered by the selected department.");
    }
    if (!input.admissionYear) throw new Error("Select your admission year.");
    if (!rollNumber) throw new Error("Enter your roll number.");

    const users = await ensureTestAccounts();
    if (users.some((user) => user.email.toLowerCase() === email)) {
      throw new Error("An account already exists for this email. Please log in instead.");
    }
    if (users.some((user) => normaliseRollNumber(user.rollNumber ?? "") === rollNumber)) {
      throw new Error("This roll number is already registered. Contact the sports office if this is a mistake.");
    }

    const parsed = parseRollNumber(rollNumber);
    const check = checkRollAgainstSelection(parsed, {
      programmeId: programme.id,
      admissionYear: input.admissionYear,
    });
    // A readable roll number that disagrees with the picked programme/year is a
    // hard error. An unreadable one is accepted and flagged for admin review.
    if (parsed.ok && !check.matches && !check.needsManualSelection) {
      throw new Error(check.problems[0] ?? "The roll number does not match your programme.");
    }

    let uidValue = `local-${uid()}`;
    let token = `local_session_${uid()}`;
    let emailVerified = false;
    let verificationSimulated = true;

    if (isFirebaseConfigured()) {
      const credential = await registerWithCollegeEmail(email, input.password);
      uidValue = credential.user.uid;
      await setFirebaseDisplayName(fullName);
      emailVerified = credential.user.emailVerified;
      verificationSimulated = false;
      token = await credential.user.getIdToken();
    }

    const standing = resolveAcademicStanding({
      admissionYear: input.admissionYear,
      programmeDurationYears: programme.durationYears,
      today: kolkataDateParts(),
    });
    // The student's confirmed selection is authoritative; the calendar value is
    // kept alongside it so the sports office can compare the two.
    const currentYear = input.currentYear ?? standing.year;
    const currentSemester = input.currentSemester ?? standing.semester;
    const graduationYear =
      input.graduationYear ?? input.admissionYear + programme.durationYears;
    const academicSource = input.academicSource ?? "calendar";
    const rollVerified = parsed.ok && check.matches;

    const user: User = {
      id: uidValue,
      uid: uidValue,
      email,
      name: fullName,
      role: "student",
      studentId: rollNumber,
      rollNumber,
      department: department.name,
      departmentId: department.id,
      degree: programme.degree,
      programmeId: programme.id,
      programmeName: programme.name,
      programmeDurationYears: programme.durationYears,
      admissionYear: input.admissionYear,
      academicSource,
      currentYear,
      currentSemester,
      suggestedYear: standing.year,
      suggestedSemester: standing.semester,
      academicYearLabel: standing.academicYearLabel,
      academicStatus: standing.status,
      graduationYear,
      academicUpdatedAt: nowIso(),
      year: currentYear ?? standing.year ?? undefined,
      rollNumberVerified: rollVerified,
      verificationNote: rollVerified
        ? undefined
        : check.needsManualSelection
          ? "Roll number could not be matched automatically. The sports office will verify your details."
          : check.problems[0],
      emailVerified,
      emailVerificationSimulated: verificationSimulated,
      profileComplete: true,
      accountStatus: emailVerified ? "active" : "pending_verification",
      passwordHash: isFirebaseConfigured() ? undefined : await hashPassword(input.password),
      createdAt: nowIso(),
    };

    users.push(user);
    await setJson<User[]>(USERS_KEY, users);
    await setJson(SESSION_KEY, { mode: "authenticated", userId: user.id, token, createdAt: nowIso() });

    return { user, token, emailVerificationRequired: !emailVerified };
  }

  async resendVerificationEmail(): Promise<void> {
    await this.init();
    if (!isFirebaseConfigured()) {
      throw new Error(
        "Verification emails need Firebase. Add the EXPO_PUBLIC_FIREBASE_* values to .env to enable them."
      );
    }
    await sendCollegeVerificationEmail();
  }

  async checkEmailVerification(): Promise<EmailVerificationCheck> {
    await this.init();
    const session = await this.getSession();
    if (!session || session.mode !== "authenticated") {
      return { verified: false, simulated: false };
    }

    if (!isFirebaseConfigured()) {
      await this.patchUser(session.user.id, {
        emailVerified: true,
        emailVerificationSimulated: true,
        accountStatus: "active",
      });
      return { verified: true, simulated: true };
    }

    const verified = await reloadFirebaseUser();
    if (verified) {
      await this.patchUser(session.user.id, {
        emailVerified: true,
        accountStatus: "active",
      });
    }
    return { verified, simulated: false };
  }

  async refreshStudentProfile(): Promise<User> {
    await this.init();
    const session = await this.getSession();
    if (!session || session.mode !== "authenticated") {
      throw new Error("Sign in to view your profile.");
    }
    return session.user;
  }

  async updateStudentProfile(patch: { name?: string }): Promise<User> {
    await this.init();
    const session = await this.getSession();
    if (!session || session.mode !== "authenticated") {
      throw new Error("Sign in to update your profile.");
    }
    const name = patch.name?.trim().replace(/\s+/g, " ");
    if (patch.name !== undefined && (!name || name.length < 3)) {
      throw new Error("Enter your full name.");
    }
    const updated = await this.patchUser(session.user.id, name ? { name } : {});
    return updated;
  }

  async loginWithTestAdmin(email: string, password: string): Promise<{ user: User; token: string }> {
    if (!isTestAdminSignInEnabled()) {
      throw new Error("Staff test sign-in is disabled outside development builds.");
    }
    await this.init();
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidCollegeEmail(normalizedEmail, ALLOWED_EMAIL_DOMAIN)) {
      throw new Error("Please sign in with your college email.");
    }
    if (!password) throw new Error("Enter your password.");
    const users = await ensureTestAccounts();
    const user = users.find((item) => item.role === "admin" && item.email.toLowerCase() === normalizedEmail);
    if (!user) throw new Error("The Phase 1 staff test account is unavailable.");
    const expectedHash = user.passwordHash ?? await hashPassword(LOCAL_TEST_PASSWORD);
    const providedHash = await hashPassword(password);
    if (!hashesMatch(expectedHash, providedHash)) {
      throw new Error("The email or password is incorrect.");
    }
    const token = `mock_admin_test_token_${user.id}_${Date.now()}`;
    await setJson(SESSION_KEY, { mode: "authenticated", userId: user.id, token, createdAt: nowIso() });
    return { user, token };
  }

  async createGuestSession(): Promise<GuestSession> {
    // Guest access only initializes local demo data; it never invokes Firebase or network auth.
    await this.init();
    const session: GuestSession = {
      id: `guest-${uid()}`,
      mode: "guest",
      isAuthenticated: false,
      isGuest: true,
      createdAt: nowIso(),
    };
    await setJson(SESSION_KEY, session);
    return session;
  }

  async getSession(): Promise<Session | null> {
    await this.init();
    const stored = await storage.get<GuestSession | { mode?: string; userId: string; token: string; createdAt?: string; loggedInAt?: string }>(SESSION_KEY);
    if (!stored) return null;
    if (stored.mode === "guest" && "isGuest" in stored && stored.isGuest) return stored;

    if ("userId" in stored && stored.userId && stored.token) {
      const users = await getJson<User[]>(USERS_KEY, null);
      const found = users.find((entry) => entry.id === stored.userId);
      if (!found) {
        await storage.remove(SESSION_KEY);
        return null;
      }
      // Academic standing advances with the calendar, so recompute on every load.
      const { user, changed } = withAcademicStanding(backfillDemoProfile(found));
      if (changed) {
        const index = users.findIndex((entry) => entry.id === user.id);
        users[index] = user;
        await setJson<User[]>(USERS_KEY, users);
      }
      const session: AuthenticatedSession = {
        id: user.id,
        mode: "authenticated",
        isAuthenticated: true,
        isGuest: false,
        user,
        token: stored.token,
        createdAt: stored.createdAt ?? stored.loggedInAt ?? nowIso(),
      };
      return session;
    }
    await storage.remove(SESSION_KEY);
    return null;
  }

  async logout(): Promise<void> {
    await storage.remove(SESSION_KEY);
    if (isFirebaseConfigured()) {
      try {
        await signOutOfFirebase();
      } catch {
        // Local session is already cleared; a Firebase sign-out failure is safe to ignore.
      }
    }
  }

  async currentUser(): Promise<{ user: User } | { error: "not_authenticated" }> {
    const session = await this.getSession();
    return session?.mode === "authenticated" ? { user: session.user } : { error: "not_authenticated" };
  }

  // ---------------------------------------------------------------------------
  // Local preferences (device only — no server call exists for these)
  // ---------------------------------------------------------------------------

  /**
   * A missing, unreadable or unparseable entry counts as "not seen": onboarding
   * is cheap to show again and losing it never blocks the app.
   */
  async getOnboardingSeen(): Promise<boolean> {
    try {
      return (await storage.get<unknown>(ONBOARDING_KEY)) === true;
    } catch {
      return false;
    }
  }

  /** Rejects on a failed write so the screen can report it instead of pretending it saved. */
  async setOnboardingSeen(): Promise<void> {
    await storage.set(ONBOARDING_KEY, true);
  }

  async clearOnboardingSeen(): Promise<void> {
    await storage.remove(ONBOARDING_KEY);
  }

  // ---------------------------------------------------------------------------
  // Turfs
  // ---------------------------------------------------------------------------

  async getTurfs(): Promise<Turf[]> {
    await this.init();
    return getJson<Turf[]>(TURFS_KEY, null);
  }

  async getTurf(id: string): Promise<Turf | null> {
    await this.init();
    const turfs = await getJson<Turf[]>(TURFS_KEY, null);
    return turfs.find((t) => t.id === id) ?? null;
  }

  // ---------------------------------------------------------------------------
  // Slots
  // ---------------------------------------------------------------------------

  async getBookingSettings(): Promise<Record<string, SettingsEntry["value"]>> {
    await this.init();
    const settings = await getSettingsMap();
    return Object.fromEntries(Object.entries(DEFAULT_SETTINGS).map(([key, fallback]) =>
      [key, settings[key] ?? fallback]
    ));
  }

  async getSlotsForTurf(turfId: string): Promise<SlotTemplate[]> {
    await this.init();
    const slots = await getJson<SlotTemplate[]>(SLOTS_KEY, null);
    return slots.filter((s) => s.turfId === turfId);
  }

  async getSlotsForTurfWeekday(turfId: string, weekday: number): Promise<SlotTemplate[]> {
    await this.init();
    const slots = await getJson<SlotTemplate[]>(SLOTS_KEY, null);
    return slots.filter(
      (s) => s.turfId === turfId && s.weekday === weekday && s.enabled
    );
  }

  async getBookedSlotIds(turfId: string, date: string): Promise<string[]> {
    await this.init();
    const bookings = await getJson<Booking[]>(BOOKINGS_KEY, null);
    return [...new Set(bookings
      .filter((booking) => booking.turfId === turfId && booking.date === date && isActive(booking.status))
      .map((booking) => booking.slotId))];
  }

  private async requireStudentSession(): Promise<AuthenticatedSession> {
    const session = await this.getSession();
    if (!session || session.mode !== "authenticated" || session.user.role !== "student") {
      throw new Error("Sign in with your verified college email to continue.");
    }
    return session;
  }

  private async requireAdminSession(): Promise<AuthenticatedSession> {
    const session = await this.getSession();
    if (!session || session.mode !== "authenticated" || session.user.role !== "admin") {
      throw new Error("Admin access required.");
    }
    return session;
  }

  // ---------------------------------------------------------------------------
  // Bookings (student)
  // ---------------------------------------------------------------------------

  async getMyBookings(): Promise<Booking[]> {
    await this.init();
    const session = await this.getSession();
    // A guest (or a signed-out caller) has no personal bookings. Returning an
    // empty list keeps the Dashboard's existing empty state; booking actions
    // themselves stay blocked in createBooking/cancelBooking.
    if (!session || session.mode !== "authenticated" || session.user.role !== "student") {
      return [];
    }
    const bookings = await getJson<Booking[]>(BOOKINGS_KEY, null);
    return bookings
      .filter((b) => b.studentId === session.user.id)
      // Stable order: date, then slot start, so the list never reshuffles.
      .sort((a, b) => a.date.localeCompare(b.date) || a.slotStart.localeCompare(b.slotStart));
  }

  async getBooking(id: string): Promise<Booking | null> {
    await this.init();
    const session = await this.requireStudentSession();
    const bookings = await getJson<Booking[]>(BOOKINGS_KEY, null);
    return bookings.find((b) => b.id === id && b.studentId === session.user.id) ?? null;
  }

  async createBooking(input: {
    turfId: string;
    sport: string;
    date: string;
    slotId: string;
  }): Promise<{ booking: Booking }> {
    return this.mutations.run(() => this.createBookingLocked(input));
  }

  private async createBookingLocked(input: {
    turfId: string;
    sport: string;
    date: string;
    slotId: string;
  }): Promise<{ booking: Booking }> {
    await this.init();
    const session = await this.requireStudentSession();
    const user = session.user;

    const turfs = await getJson<Turf[]>(TURFS_KEY, null);
    const turf = turfs.find((t) => t.id === input.turfId);
    if (!turf) throw new Error("Turf not found.");
    if (!turf.sports.includes(input.sport)) throw new Error("Choose a sport available on this turf.");

    const slots = await getJson<SlotTemplate[]>(SLOTS_KEY, null);
    const slot = slots.find((s) => s.id === input.slotId && s.turfId === input.turfId);
    if (!slot) throw new Error("Slot not found.");

    const bookings = await getJson<Booking[]>(BOOKINGS_KEY, null);
    const blocked = await getJson<BlockedSlot[]>(BLOCKS_KEY, null);
    const settings = await getSettingsMap();

    const eligible = canBook({
      user,
      turf,
      date: input.date,
      slot,
      bookings,
      blockedSlots: blocked,
      settings,
    });
    if (!eligible.allowed) throw new Error(eligible.reason);

    const year = kolkataYear(input.date);
    const seq = (await getJson<number>(SEQUENCE_KEY, 1)) as number;
    const bookingId = generateBookingId(year, seq);
    await setJson<number>(SEQUENCE_KEY, seq + 1);

    const booking: Booking = {
      id: bookingId,
      turfId: input.turfId,
      turfName: turf.name,
      sport: input.sport,
      date: input.date,
      slotId: input.slotId,
      slotStart: slot.startTime,
      slotEnd: slot.endTime,
      studentId: user.id,
      studentName: user.name,
      studentEmail: user.email,
      status: "confirmed",
      createdAt: nowIso(),
    };

    bookings.push(booking);
    await setJson<Booking[]>(BOOKINGS_KEY, bookings);

    await pushAudit(
      user.id,
      user.name,
      "create_booking",
      "booking",
      booking.id,
      undefined,
      `${turf.name} • ${input.date} • ${slot.startTime}-${slot.endTime}`,
      "Student booking"
    );

    await addNotification(user.id, {
      type: "booking_confirmed",
      title: "Booking confirmed",
      body: `${bookingId} — ${turf.name}, ${input.date}, ${slot.startTime}-${slot.endTime}`,
      bookingId: booking.id,
    });

    return { booking };
  }

  async cancelBooking(bookingId: string): Promise<Booking> {
    return this.mutations.run(() => this.cancelBookingLocked(bookingId));
  }

  private async cancelBookingLocked(bookingId: string): Promise<Booking> {
    await this.init();
    const session = await this.requireStudentSession();

    const bookings = await getJson<Booking[]>(BOOKINGS_KEY, null);
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) throw new Error("Booking not found.");
    if (booking.studentId !== session.user.id) throw new Error("Not your booking.");

    const allowed = canCancel(booking);
    if (!allowed.allowed) throw new Error(allowed.reason);

    booking.status = "cancelled";
    booking.cancelledAt = nowIso();
    booking.cancelledBy = "student";
    booking.cancelReason = "Student cancellation";

    await setJson<Booking[]>(BOOKINGS_KEY, bookings);

    const users = await getJson<User[]>(USERS_KEY, null);
    const user = users.find((u) => u.id === session.user.id);
    await pushAudit(
      session.user.id,
      user?.name ?? "student",
      "cancel_booking",
      "booking",
      booking.id,
      undefined,
      "cancelled by student",
      "Student cancellation"
    );

    await addNotification(booking.studentId, {
      type: "booking_cancelled",
      title: "Booking cancelled",
      body: `${booking.id} — ${booking.turfName}, ${booking.date}, ${booking.slotStart}-${booking.slotEnd}`,
      bookingId: booking.id,
    });

    return booking;
  }

  // ---------------------------------------------------------------------------
  // Admin: turfs
  // ---------------------------------------------------------------------------

  async createTurf(turf: Omit<Turf, "id" | "createdAt" | "updatedAt">): Promise<Turf> {
    await this.init();
    const session = await this.requireAdminSession();
    const created: Turf = {
      ...turf,
      id: uid(),
      openDays: [...turf.openDays],
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    const all = await getJson<Turf[]>(TURFS_KEY, null);
    all.push(created);
    await setJson<Turf[]>(TURFS_KEY, all);
    await pushAudit(session.user.id, session.user.name, "create_turf", "turf", created.id, undefined, created.name);
    return created;
  }

  async updateTurf(id: string, patch: Partial<Turf>): Promise<Turf> {
    await this.init();
    const session = await this.requireAdminSession();
    const all = await getJson<Turf[]>(TURFS_KEY, null);
    const idx = all.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error("Turf not found.");
    const old = all[idx];
    const updated: Turf = { ...old, ...patch, updatedAt: nowIso() };
    all[idx] = updated;
    await setJson<Turf[]>(TURFS_KEY, all);
    await pushAudit(
      session.user.id,
      session.user.name,
      "update_turf",
      "turf",
      id,
      JSON.stringify({ name: old.name, description: old.description, sports: old.sports, amenities: old.amenities, openDays: old.openDays, enabled: old.enabled, photoUrl: old.photoUrl }),
      JSON.stringify({ name: updated.name, description: updated.description, sports: updated.sports, amenities: updated.amenities, openDays: updated.openDays, enabled: updated.enabled, photoUrl: updated.photoUrl })
    );
    return updated;
  }

  async deleteTurf(id: string): Promise<void> {
    await this.init();
    const session = await this.requireAdminSession();
    const all = await getJson<Turf[]>(TURFS_KEY, null);
    const turf = all.find((entry) => entry.id === id);
    if (!turf) throw new Error("Turf not found.");
    const bookings = await getJson<Booking[]>(BOOKINGS_KEY, null);
    if (bookings.some((booking) => booking.turfId === id)) {
      throw new Error("This turf has booking history. Disable it instead of deleting it.");
    }
    await setJson<Turf[]>(TURFS_KEY, all.filter((t) => t.id !== id));
    await pushAudit(session.user.id, session.user.name, "delete_turf", "turf", id, turf.name, "deleted");
  }

  async setTurfEnabled(id: string, enabled: boolean): Promise<Turf> {
    return this.updateTurf(id, { enabled });
  }

  // ---------------------------------------------------------------------------
  // Admin: slots
  // ---------------------------------------------------------------------------

  async createSlot(slot: Omit<SlotTemplate, "id">): Promise<SlotTemplate> {
    await this.init();
    const session = await this.requireAdminSession();
    const all = await getJson<SlotTemplate[]>(SLOTS_KEY, null);
    validateSlotTimes(slot, all);
    const created: SlotTemplate = { ...slot, id: uid() };
    all.push(created);
    await setJson<SlotTemplate[]>(SLOTS_KEY, all);
    await pushAudit(
      session.user.id,
      session.user.name,
      "create_slot",
      "slot",
      created.id,
      undefined,
      `${created.startTime}-${created.endTime} weekday ${created.weekday}`
    );
    return created;
  }

  async updateSlot(id: string, patch: Partial<SlotTemplate>): Promise<SlotTemplate> {
    await this.init();
    const session = await this.requireAdminSession();
    const all = await getJson<SlotTemplate[]>(SLOTS_KEY, null);
    const idx = all.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error("Slot not found.");
    const old = all[idx];
    const updated: SlotTemplate = { ...old, ...patch };
    validateSlotTimes(updated, all, id);
    all[idx] = updated;
    await setJson<SlotTemplate[]>(SLOTS_KEY, all);
    await pushAudit(
      session.user.id,
      session.user.name,
      "update_slot",
      "slot",
      id,
      `${old.startTime}-${old.endTime}, ${old.enabled ? "enabled" : "disabled"}`,
      `${updated.startTime}-${updated.endTime}, ${updated.enabled ? "enabled" : "disabled"}`
    );
    return updated;
  }

  async deleteSlot(id: string): Promise<void> {
    await this.init();
    const session = await this.requireAdminSession();
    const all = await getJson<SlotTemplate[]>(SLOTS_KEY, null);
    const slot = all.find((entry) => entry.id === id);
    if (!slot) throw new Error("Slot not found.");
    await setJson<SlotTemplate[]>(SLOTS_KEY, all.filter((s) => s.id !== id));
    await pushAudit(
      session.user.id,
      session.user.name,
      "delete_slot",
      "slot",
      id,
      `${slot.startTime}-${slot.endTime} weekday ${slot.weekday}`,
      "deleted"
    );
  }

  // ---------------------------------------------------------------------------
  // Admin: bookings
  // ---------------------------------------------------------------------------

  async getAllBookings(filters?: {
    date?: string;
    turfId?: string;
    studentId?: string;
    status?: BookingStatus;
    search?: string;
  }): Promise<Booking[]> {
    await this.init();
    await this.requireAdminSession();
    const bookings = await getJson<Booking[]>(BOOKINGS_KEY, null);
    return bookings.filter((b) => {
      if (filters?.date && b.date !== filters.date) return false;
      if (filters?.turfId && b.turfId !== filters.turfId) return false;
      if (filters?.studentId && b.studentId !== filters.studentId) return false;
      if (filters?.status && b.status !== filters.status) return false;
      if (filters?.search) {
        const q = filters.search.toLowerCase();
        if (
          !b.studentName.toLowerCase().includes(q) &&
          !b.turfName?.toLowerCase().includes(q) &&
          !b.id.toLowerCase().includes(q)
        )
          return false;
      }
      return true;
    });
  }

  async adminCreateBooking(input: {
    turfId: string;
    sport: string;
    studentId: string;
    date: string;
    slotId: string;
    reason: string;
  }): Promise<Booking> {
    return this.mutations.run(() => this.adminCreateBookingLocked(input));
  }

  private async adminCreateBookingLocked(input: {
    turfId: string;
    sport: string;
    studentId: string;
    date: string;
    slotId: string;
    reason: string;
  }): Promise<Booking> {
    await this.init();
    const session = await this.requireAdminSession();

    const users = await getJson<User[]>(USERS_KEY, null);
    const student = users.find((u) => u.id === input.studentId);
    if (!student) throw new Error("Student not found.");

    const turfs = await getJson<Turf[]>(TURFS_KEY, null);
    const turf = turfs.find((t) => t.id === input.turfId);
    if (!turf) throw new Error("Turf not found.");
    if (!turf.sports.includes(input.sport)) throw new Error("Choose a sport available on this turf.");

    const slots = await getJson<SlotTemplate[]>(SLOTS_KEY, null);
    const slot = slots.find((s) => s.id === input.slotId && s.turfId === input.turfId);
    if (!slot) throw new Error("Slot not found.");

    const bookings = await getJson<Booking[]>(BOOKINGS_KEY, null);
    const blocked = await getJson<BlockedSlot[]>(BLOCKS_KEY, null);
    const settings = await getSettingsMap();

    const eligible = canBook({
      user: student,
      turf,
      date: input.date,
      slot,
      bookings,
      blockedSlots: blocked,
      settings,
    });
    if (!eligible.allowed) throw new Error(eligible.reason);

    const year = kolkataYear(input.date);
    const seq = (await getJson<number>(SEQUENCE_KEY, 1)) as number;
    const bookingId = generateBookingId(year, seq);
    await setJson<number>(SEQUENCE_KEY, seq + 1);

    const booking: Booking = {
      id: bookingId,
      turfId: input.turfId,
      turfName: turf.name,
      sport: input.sport,
      date: input.date,
      slotId: input.slotId,
      slotStart: slot.startTime,
      slotEnd: slot.endTime,
      studentId: student.id,
      studentName: student.name,
      studentEmail: student.email,
      status: "confirmed",
      createdAt: nowIso(),
    };

    bookings.push(booking);
    await setJson<Booking[]>(BOOKINGS_KEY, bookings);

    const admin = session.user;
    await pushAudit(
      session.user.id,
      admin?.name ?? "admin",
      "admin_create_booking",
      "booking",
      booking.id,
      undefined,
      `${turf.name} • ${input.date} • ${slot.startTime}-${slot.endTime}`,
      input.reason
    );

    await addNotification(student.id, {
      type: "booking_confirmed",
      title: "Booking created by admin",
      body: `${bookingId} — ${turf.name}, ${input.date}, ${slot.startTime}-${slot.endTime}`,
      bookingId: booking.id,
    });

    return booking;
  }

  async adminCancelBooking(bookingId: string, reason: string): Promise<Booking> {
    return this.mutations.run(() => this.adminCancelBookingLocked(bookingId, reason));
  }

  private async adminCancelBookingLocked(bookingId: string, reason: string): Promise<Booking> {
    await this.init();
    const session = await this.requireAdminSession();

    const bookings = await getJson<Booking[]>(BOOKINGS_KEY, null);
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) throw new Error("Booking not found.");
    if (!ACTIVE_STATUSES.includes(booking.status)) {
      throw new Error("This booking is already cancelled or completed.");
    }

    booking.status = "cancelled_by_admin";
    booking.cancelledAt = nowIso();
    booking.cancelledBy = session.user.id;
    booking.cancelReason = reason;

    await setJson<Booking[]>(BOOKINGS_KEY, bookings);

    const users = await getJson<User[]>(USERS_KEY, null);
    const admin = session.user;
    await pushAudit(
      session.user.id,
      admin?.name ?? "admin",
      "admin_cancel_booking",
      "booking",
      booking.id,
      undefined,
      "cancelled by admin",
      reason
    );

    await addNotification(booking.studentId, {
      type: "booking_cancelled",
      title: "Booking cancelled by admin",
      body: `${booking.id} — ${booking.turfName}, ${booking.date}. Reason: ${reason}`,
      bookingId: booking.id,
    });

    return booking;
  }

  async adminMoveBooking(
    bookingId: string,
    newTurfId: string,
    newDate: string,
    newSlotId: string,
    reason: string,
    newSport?: string
  ): Promise<Booking> {
    return this.mutations.run(() =>
      this.adminMoveBookingLocked(bookingId, newTurfId, newDate, newSlotId, reason, newSport)
    );
  }

  private async adminMoveBookingLocked(
    bookingId: string,
    newTurfId: string,
    newDate: string,
    newSlotId: string,
    reason: string,
    newSport?: string
  ): Promise<Booking> {
    await this.init();
    const session = await this.requireAdminSession();

    reason = reason.trim();
    if (reason.length < 3) throw new Error("Add a reason of at least 3 characters.");

    const bookings = await getJson<Booking[]>(BOOKINGS_KEY, null);
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) throw new Error("Booking not found.");
    if (!ACTIVE_STATUSES.includes(booking.status)) {
      throw new Error("Only active bookings can be moved.");
    }

    const users = await getJson<User[]>(USERS_KEY, null);
    const student = users.find((u) => u.id === booking.studentId);
    if (!student) throw new Error("Student not found.");

    const turfs = await getJson<Turf[]>(TURFS_KEY, null);
    const turf = turfs.find((t) => t.id === newTurfId);
    if (!turf) throw new Error("Turf not found.");

    const sport = newSport ?? booking.sport;
    if (!turf.sports.includes(sport)) throw new Error("Choose a sport offered at this turf.");

    const slots = await getJson<SlotTemplate[]>(SLOTS_KEY, null);
    const slot = slots.find((s) => s.id === newSlotId && s.turfId === newTurfId);
    if (!slot) throw new Error("Slot not found.");

    const blocked = await getJson<BlockedSlot[]>(BLOCKS_KEY, null);
    const settings = await getSettingsMap();

    const eligible = canBook({
      user: student,
      turf,
      date: newDate,
      slot,
      // The booking being moved must not block itself (e.g. new slot, same day).
      bookings: bookings.filter((entry) => entry.id !== bookingId),
      blockedSlots: blocked,
      settings,
    });
    if (!eligible.allowed) throw new Error(eligible.reason);

    const old = { ...booking };
    booking.sport = sport;
    booking.turfId = newTurfId;
    booking.turfName = turf.name;
    booking.date = newDate;
    booking.slotId = newSlotId;
    booking.slotStart = slot.startTime;
    booking.slotEnd = slot.endTime;

    await setJson<Booking[]>(BOOKINGS_KEY, bookings);

    const admin = session.user;
    await pushAudit(
      session.user.id,
      admin?.name ?? "admin",
      "admin_move_booking",
      "booking",
      booking.id,
      `${old.turfName} (${old.sport}) • ${old.date} • ${old.slotStart}-${old.slotEnd}`,
      `${turf.name} (${sport}) • ${newDate} • ${slot.startTime}-${slot.endTime}`,
      reason
    );

    await addNotification(student.id, {
      type: "booking_moved",
      title: "Booking moved",
      body: `${booking.id} moved to ${turf.name} (${sport}), ${newDate}, ${slot.startTime}-${slot.endTime}. Reason: ${reason}`,
      bookingId: booking.id,
    });

    return booking;
  }

  // ---------------------------------------------------------------------------
  // Admin: blocks
  // ---------------------------------------------------------------------------

  async getBlockedSlots(): Promise<BlockedSlot[]> {
    await this.init();
    return getJson<BlockedSlot[]>(BLOCKS_KEY, null);
  }

  async createBlockedSlot(input: {
    turfId: string;
    date?: string;
    slotId?: string;
    reason: string;
  }): Promise<BlockedSlot> {
    await this.init();
    const session = await this.requireAdminSession();

    const block: BlockedSlot = {
      id: uid(),
      turfId: input.turfId,
      date: input.date,
      slotId: input.slotId,
      reason: input.reason,
      blockedBy: session.user.id,
      blockedAt: nowIso(),
    };

    const all = await getJson<BlockedSlot[]>(BLOCKS_KEY, null);
    all.push(block);
    await setJson<BlockedSlot[]>(BLOCKS_KEY, all);

    const users = await getJson<User[]>(USERS_KEY, null);
    const admin = session.user;
    await pushAudit(
      session.user.id,
      admin?.name ?? "admin",
      "create_block",
      "blocked_slot",
      block.id,
      undefined,
      input.reason,
      input.reason
    );

    // Cancel affected bookings
    const bookings = await getJson<Booking[]>(BOOKINGS_KEY, null);
    for (const b of bookings) {
      const matchesTurf = b.turfId === input.turfId;
      const matchesDate = input.date ? b.date === input.date : true;
      const matchesSlot = input.slotId ? b.slotId === input.slotId : true;
      if (matchesTurf && matchesDate && matchesSlot && isActive(b.status)) {
        b.status = "cancelled_by_admin";
        b.cancelledAt = nowIso();
        b.cancelledBy = session.user.id;
        b.cancelReason = `Blocked: ${input.reason}`;
        await addNotification(b.studentId, {
          type: "slot_blocked",
          title: "Booking cancelled (blocked)",
          body: `${b.id} — ${b.turfName}, ${b.date}. Reason: ${input.reason}`,
          bookingId: b.id,
        });
      }
    }
    await setJson<Booking[]>(BOOKINGS_KEY, bookings);

    return block;
  }

  async deleteBlockedSlot(id: string): Promise<void> {
    await this.init();
    const session = await this.requireAdminSession();
    const all = await getJson<BlockedSlot[]>(BLOCKS_KEY, null);
    const block = all.find((entry) => entry.id === id);
    if (!block) throw new Error("Block not found.");
    await setJson<BlockedSlot[]>(BLOCKS_KEY, all.filter((b) => b.id !== id));
    await pushAudit(
      session.user.id,
      session.user.name,
      "delete_block",
      "blocked_slot",
      id,
      block.reason,
      "reopened"
    );
  }

  // ---------------------------------------------------------------------------
  // Admin: settings
  // ---------------------------------------------------------------------------

  async getSettings(): Promise<SettingsEntry[]> {
    await this.init();
    await this.requireAdminSession();
    return getJson<SettingsEntry[]>(SETTINGS_KEY, null);
  }

  async updateSetting(key: string, value: SettingsEntry["value"]): Promise<SettingsEntry> {
    return this.mutations.run(() => this.updateSettingLocked(key, value));
  }

  private async updateSettingLocked(key: string, value: SettingsEntry["value"]): Promise<SettingsEntry> {
    await this.init();
    const session = await this.requireAdminSession();
    validateSettingValue(key, value);
    const all = await getJson<SettingsEntry[]>(SETTINGS_KEY, null);
    const idx = all.findIndex((s) => s.key === key);
    const oldValue = idx === -1 ? undefined : all[idx].value;
    if (idx === -1) {
      const entry: SettingsEntry = { key, value };
      all.push(entry);
    } else {
      all[idx] = { ...all[idx], value };
    }
    await setJson<SettingsEntry[]>(SETTINGS_KEY, all);
    await pushAudit(
      session.user.id,
      session.user.name,
      "update_setting",
      "setting",
      key,
      oldValue === undefined ? undefined : String(oldValue),
      String(value)
    );
    return all.find((s) => s.key === key)!;
  }

  // ---------------------------------------------------------------------------
  // Admin: students
  // ---------------------------------------------------------------------------

  async getStudents(filters?: {
    search?: string;
    blocked?: boolean;
    departmentId?: string;
    needsVerification?: boolean;
  }): Promise<User[]> {
    await this.init();
    await this.requireAdminSession();
    const users = await getJson<User[]>(USERS_KEY, null);
    return users
      .filter((u) => {
        if (u.role === "admin") return false;
        if (filters?.blocked !== undefined && u.blocked !== filters.blocked) return false;
        if (filters?.departmentId && u.departmentId !== filters.departmentId) return false;
        if (filters?.needsVerification && u.rollNumberVerified !== false) return false;
        if (filters?.search) {
          const q = filters.search.toLowerCase();
          if (
            !u.name.toLowerCase().includes(q) &&
            !u.email.toLowerCase().includes(q) &&
            !u.studentId?.toLowerCase().includes(q) &&
            !u.rollNumber?.toLowerCase().includes(q) &&
            !(u.department ?? "").toLowerCase().includes(q) &&
            !(u.programmeName ?? "").toLowerCase().includes(q)
          )
            return false;
        }
        return true;
      })
      .map((u) => withAcademicStanding(u).user);
  }

  async adminVerifyStudent(studentId: string, note: string): Promise<User> {
    await this.init();
    const session = await this.requireAdminSession();
    const all = await getJson<User[]>(USERS_KEY, null);
    const index = all.findIndex((u) => u.id === studentId);
    if (index === -1) throw new Error("Student not found.");
    const before = all[index];
    all[index] = {
      ...before,
      rollNumberVerified: true,
      verificationNote: undefined,
      verifiedAt: nowIso(),
      verifiedBy: session.user.id,
    };
    await setJson<User[]>(USERS_KEY, all);
    await pushAudit(
      session.user.id,
      session.user.name,
      "verify_student",
      "user",
      studentId,
      before.verificationNote ?? "unverified",
      "verified",
      note
    );
    await addNotification(studentId, {
      type: "profile_verified",
      title: "Student details verified",
      body: "The sports office confirmed your roll number and programme.",
    });
    return all[index];
  }

  async adminSetAcademicRecord(
    studentId: string,
    year: number,
    semester: number,
    reason: string
  ): Promise<User> {
    await this.init();
    const session = await this.requireAdminSession();
    if (!year || !semester) throw new Error("Select the academic year and semester.");
    if (reason.trim().length < 3) throw new Error("Add a reason of at least 3 characters.");
    const all = await getJson<User[]>(USERS_KEY, null);
    const index = all.findIndex((u) => u.id === studentId);
    if (index === -1) throw new Error("Student not found.");
    const before = all[index];
    all[index] = {
      ...before,
      academicSource: "self_reported",
      currentYear: year,
      currentSemester: semester,
      year,
      academicUpdatedAt: nowIso(),
    };
    await setJson<User[]>(USERS_KEY, all);
    await pushAudit(
      session.user.id,
      session.user.name,
      "correct_academic_record",
      "user",
      studentId,
      `${before.currentYear ?? "?"}/${before.currentSemester ?? "?"}`,
      `${year}/${semester}`,
      reason.trim()
    );
    return all[index];
  }

  async adminFlagStudent(studentId: string, reason: string): Promise<User> {
    await this.init();
    const session = await this.requireAdminSession();
    if (reason.trim().length < 3) throw new Error("Add a reason of at least 3 characters.");
    const all = await getJson<User[]>(USERS_KEY, null);
    const index = all.findIndex((u) => u.id === studentId);
    if (index === -1) throw new Error("Student not found.");
    const before = all[index];
    all[index] = {
      ...before,
      rollNumberVerified: false,
      verificationNote: reason.trim(),
    };
    await setJson<User[]>(USERS_KEY, all);
    await pushAudit(
      session.user.id,
      session.user.name,
      "flag_roll_number",
      "user",
      studentId,
      before.rollNumberVerified ? "verified" : "unverified",
      "flagged",
      reason.trim()
    );
    return all[index];
  }

  async blockStudent(
    studentId: string,
    reason: string,
    until?: string
  ): Promise<User> {
    await this.init();
    const session = await this.requireAdminSession();

    const all = await getJson<User[]>(USERS_KEY, null);
    const idx = all.findIndex((u) => u.id === studentId);
    if (idx === -1) throw new Error("Student not found.");

    const old = all[idx];
    all[idx] = { ...old, blocked: true, blockReason: reason, blockUntil: until };
    await setJson<User[]>(USERS_KEY, all);

    const users = await getJson<User[]>(USERS_KEY, null);
    const admin = session.user;
    await pushAudit(
      session.user.id,
      admin?.name ?? "admin",
      "block_student",
      "user",
      studentId,
      undefined,
      `blocked until ${until ?? "indefinite"}`,
      reason
    );

    await addNotification(studentId, {
      type: "suspension_started",
      title: "Booking paused",
      body: `Your booking access is paused. Reason: ${reason}${until ? ` until ${until}` : ""}`,
    });

    return all[idx];
  }

  async unblockStudent(studentId: string): Promise<User> {
    await this.init();
    const session = await this.requireAdminSession();

    const all = await getJson<User[]>(USERS_KEY, null);
    const idx = all.findIndex((u) => u.id === studentId);
    if (idx === -1) throw new Error("Student not found.");

    all[idx] = {
      ...all[idx],
      blocked: false,
      blockReason: undefined,
      blockUntil: undefined,
    };
    await setJson<User[]>(USERS_KEY, all);

    const users = await getJson<User[]>(USERS_KEY, null);
    const admin = session.user;
    await pushAudit(
      session.user.id,
      admin?.name ?? "admin",
      "unblock_student",
      "user",
      studentId,
      undefined,
      "unblocked",
      "Admin unblock"
    );

    await addNotification(studentId, {
      type: "suspension_ended",
      title: "Booking access restored",
      body: "You can book turfs again.",
    });

    return all[idx];
  }

  async getStudentHistory(studentId: string): Promise<{
    bookings: Booking[];
  }> {
    await this.init();
    await this.requireAdminSession();
    const bookings = await getJson<Booking[]>(BOOKINGS_KEY, null);
    const studentBookings = bookings.filter((b) => b.studentId === studentId);
    return { bookings: studentBookings };
  }

  // ---------------------------------------------------------------------------
  // Admin: audit log
  // ---------------------------------------------------------------------------

  async getAuditLog(limit?: number): Promise<AuditLog[]> {
    await this.init();
    await this.requireAdminSession();
    const logs = await getJson<AuditLog[]>(AUDIT_KEY, null);
    const sorted = [...logs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return limit ? sorted.slice(0, limit) : sorted;
  }

  // ---------------------------------------------------------------------------
  // Notifications
  // ---------------------------------------------------------------------------

  async getNotifications(): Promise<Notification[]> {
    await this.init();
    const session = await this.getSession();
    if (!session || session.mode !== "authenticated" || session.user.role !== "student") {
      return [];
    }
    const list = await getJson<Notification[]>(NOTIFICATIONS_KEY, null);
    return list
      .filter((n) => n.userId === session.user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async markNotificationRead(id: string): Promise<void> {
    await this.init();
    const current = await this.getSession();
    if (!current || current.mode !== "authenticated" || current.user.role !== "student") return;
    await notificationWrites.run(async () => {
      const list = await getJson<Notification[]>(NOTIFICATIONS_KEY, null);
      const notification = list.find((item) => item.id === id && item.userId === current.user.id);
      if (notification && !notification.read) {
        notification.read = true;
        await setJson(NOTIFICATIONS_KEY, list);
      }
    });
  }
}

// ---------------------------------------------------------------------------
// Singleton
// ---------------------------------------------------------------------------

let instance: MockApi | null = null;
export function getApi(): MockApi {
  if (!instance) instance = new MockApi();
  return instance;
}

// Type assertion: MockApi must satisfy the Api interface.
const _check: Api = getApi();
