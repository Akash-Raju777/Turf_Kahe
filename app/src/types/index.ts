export type Role = "student" | "admin";

export type BookingStatus = "confirmed" | "cancelled" | "completed" | "cancelled_by_admin";

export type AccountStatus = "active" | "blocked" | "pending_verification";

/** Result of the academic calendar calculation, cached on the profile for display. */
export type AcademicStatus = "active" | "completed" | "pending_verification";

export type User = {
  id: string;
  email: string;
  name: string;
  role: Role;
  studentId?: string;
  department?: string;
  year?: number;
  blocked?: boolean;
  blockReason?: string;
  blockUntil?: string; // ISO date
  createdAt: string; // ISO

  // --- Student academic profile (registration + automatic progression) ------
  /** Firebase UID when Firebase Auth is configured; equals id otherwise. */
  uid?: string;
  /** Structured campus roll number, e.g. 25BTAD002. */
  rollNumber?: string;
  departmentId?: string;
  degree?: string;
  programmeId?: string;
  programmeName?: string;
  programmeDurationYears?: number;
  /** Permanent. Never overwritten by progression. */
  admissionYear?: number;
  /**
   * "calendar" = derived from admissionYear + ACADEMIC_CALENDAR on every load;
   * "self_reported" = confirmed by the student during registration (kept as
   * entered, with the calendar suggestion stored for audit).
   */
  academicSource?: "calendar" | "self_reported";
  currentYear?: number | null;
  currentSemester?: number | null;
  /** Calendar suggestion recorded at registration, for admin review. */
  suggestedYear?: number | null;
  suggestedSemester?: number | null;
  academicYearLabel?: string | null;
  academicStatus?: AcademicStatus;
  /** admissionYear + programme duration. */
  graduationYear?: number;
  academicUpdatedAt?: string;
  /** Roll number matched the programme/admission year in the catalogue. */
  rollNumberVerified?: boolean;
  /** Set when the roll number could not be interpreted or was flagged by admin. */
  verificationNote?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  emailVerified?: boolean;
  /** True when verification was simulated because Firebase is not configured. */
  emailVerificationSimulated?: boolean;
  profileComplete?: boolean;
  accountStatus?: AccountStatus;
  /** Local Phase-1 password verifier. Never populated when Firebase is used. */
  passwordHash?: string;
};

export type GuestSession = {
  id: string;
  mode: "guest";
  isAuthenticated: false;
  isGuest: true;
  createdAt: string;
};

export type AuthenticatedSession = {
  id: string;
  mode: "authenticated";
  isAuthenticated: true;
  isGuest: false;
  user: User;
  token: string;
  createdAt: string;
};

export type Session = GuestSession | AuthenticatedSession;

export type SlotTemplate = {
  id: string;
  turfId: string;
  weekday: number; // 0=Sun ... 6=Sat
  startTime: string; // HH:mm Asia/Kolkata
  endTime: string;   // HH:mm Asia/Kolkata
  order: number;
  enabled: boolean;
};

export type Turf = {
  id: string;
  name: string;
  description?: string;
  photoUrl?: string;
  amenities?: string[];
  sports: string[];
  openDays: number[]; // weekdays turf is open
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Booking = {
  id: string; // BK-YYYY-000001
  turfId: string;
  turfName?: string; // denormalized for display
  sport: string;
  date: string; // YYYY-MM-DD Asia/Kolkata
  slotId: string;
  slotStart: string; // snapshot HH:mm
  slotEnd: string;   // snapshot HH:mm
  studentId: string;
  studentName: string;
  studentEmail: string;
  status: BookingStatus;
  createdAt: string; // ISO
  cancelledAt?: string;
  cancelReason?: string;
  cancelledBy?: string; // admin id or "student"
};

export type SettingsEntry = {
  key: string;
  value: string | number | boolean;
};

export type BlockedSlot = {
  id: string;
  turfId: string;
  date?: string; // YYYY-MM-DD — if set, blocks whole date
  slotId?: string; // if set with date, blocks specific slot
  reason: string;
  blockedBy: string;
  blockedAt: string; // ISO
};

export type AuditLog = {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValue?: string;
  newValue?: string;
  reason?: string;
  createdAt: string; // ISO
};

export type Notification = {
  id: string;
  userId: string;
  type:
    | "booking_confirmed"
    | "booking_cancelled"
    | "booking_moved"
    | "slot_blocked"
    | "suspension_started"
    | "suspension_ended"
    | "profile_verified";
  title: string;
  body: string;
  bookingId?: string;
  read: boolean;
  createdAt: string; // ISO
};
