/**
 * Academic standing — pure calculation of a student's current year and semester.
 *
 * Nothing here reads the device clock: callers pass the Asia/Kolkata civil date
 * (`kolkataDateParts`) together with the configured ACADEMIC_CALENDAR, so the
 * same inputs always produce the same standing and the logic is unit-testable.
 *
 * The admission year is the permanent anchor. Year and semester are derived on
 * every profile load, never stored as the source of truth.
 */

import {
  ACADEMIC_CALENDAR,
  AcademicCalendar,
  PROGRAMMES,
  Programme,
  ROLL_NUMBER_FORMAT,
  findProgramme,
  findProgrammeByCode,
} from "./catalogue";

export type DateParts = { year: number; month: number; day: number };

export type AcademicStanding = {
  /** active = studying, completed = duration elapsed, pending = calendar unknown. */
  status: "active" | "completed" | "pending_verification";
  admissionYear: number;
  programmeDurationYears: number;
  year: number | null;
  semester: number | null;
  semesterInYear: number | null;
  /** e.g. "2026–27" */
  academicYearLabel: string | null;
  semesterStart: string | null;
  semesterEnd: string | null;
  /** Short explanation shown under the year/semester. */
  note: string | null;
};

/** Today's civil date in Asia/Kolkata. The app never trusts another timezone. */
export function kolkataDateParts(instant: Date = new Date()): DateParts {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: read("year"), month: read("month"), day: read("day") };
}

function compareParts(a: DateParts, b: DateParts): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function isoDate(parts: DateParts): string {
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function shiftDays(parts: DateParts, days: number): DateParts {
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  date.setUTCDate(date.getUTCDate() + days);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

const ORDINALS = [
  "First",
  "Second",
  "Third",
  "Fourth",
  "Fifth",
  "Sixth",
  "Seventh",
  "Eighth",
];

/** 2 → "Second" */
export function ordinal(n: number): string {
  return ORDINALS[n - 1] ?? `${n}th`;
}

/** 4 → "Fourth Semester" */
export function semesterLabel(n: number): string {
  return `${ordinal(n)} Semester`;
}

/** 2 → "Second Year" */
export function yearLabel(n: number): string {
  return `${ordinal(n)} Year`;
}

/** "Second Year · Fourth Semester", or the pending message. */
export function standingLabel(standing: AcademicStanding): string {
  if (standing.status === "pending_verification") return "Semester pending verification";
  if (standing.status === "completed" || standing.year === null || standing.semester === null) {
    return "Programme completed";
  }
  return `${yearLabel(standing.year)} · ${semesterLabel(standing.semester)}`;
}

function academicYearStartFor(today: DateParts, calendar: AcademicCalendar): number {
  const academicYearStart: DateParts = {
    year: today.year,
    month: calendar.academicYearStartMonth,
    day: calendar.academicYearStartDay,
  };
  return compareParts(today, academicYearStart) < 0 ? today.year - 1 : today.year;
}

/** Absolute start date of a semester window inside one academic year. */
function semesterStartDate(
  academicYearStartYear: number,
  window: { startMonth: number; startDay: number },
  calendar: AcademicCalendar
): DateParts {
  const year =
    window.startMonth >= calendar.academicYearStartMonth
      ? academicYearStartYear
      : academicYearStartYear + 1;
  return { year, month: window.startMonth, day: window.startDay };
}

/**
 * Current academic year and semester for an admission year.
 *
 * Example with the seeded calendar (July start, two semesters):
 *   admissionYear 2025, today 2026-11-12 → Second Year, Third Semester.
 * The result depends only on the configured calendar, so it advances on its
 * own as the academic year progresses.
 */
export function resolveAcademicStanding(input: {
  admissionYear: number | null | undefined;
  programmeDurationYears?: number | null;
  today: DateParts;
  calendar?: AcademicCalendar;
}): AcademicStanding {
  const calendar = input.calendar ?? ACADEMIC_CALENDAR;
  const admissionYear = Number(input.admissionYear);
  const duration =
    input.programmeDurationYears && input.programmeDurationYears > 0
      ? input.programmeDurationYears
      : calendar.fallbackProgrammeDurationYears;

  if (!input.admissionYear || Number.isNaN(admissionYear)) {
    return {
      status: "pending_verification",
      admissionYear: 0,
      programmeDurationYears: duration,
      year: null,
      semester: null,
      semesterInYear: null,
      academicYearLabel: null,
      semesterStart: null,
      semesterEnd: null,
      note: "Admission year missing",
    };
  }

  const academicYearStart = academicYearStartFor(input.today, calendar);
  const academicYearLabel = `${academicYearStart}–${String(academicYearStart + 1).slice(2)}`;

  if (!calendar.configured || calendar.semesterWindows.length === 0) {
    return {
      status: "pending_verification",
      admissionYear,
      programmeDurationYears: duration,
      year: null,
      semester: null,
      semesterInYear: null,
      academicYearLabel,
      semesterStart: null,
      semesterEnd: null,
      note: "Academic calendar not configured",
    };
  }

  const rawYear = academicYearStart - admissionYear + 1;
  if (rawYear > duration) {
    return {
      status: "completed",
      admissionYear,
      programmeDurationYears: duration,
      year: duration,
      semester: duration * calendar.semestersPerYear,
      semesterInYear: calendar.semestersPerYear,
      academicYearLabel,
      semesterStart: null,
      semesterEnd: null,
      note: "Programme duration completed",
    };
  }

  const year = Math.min(Math.max(rawYear, 1), duration);

  // Latest semester window that has already started in this academic year.
  const windows = [...calendar.semesterWindows].sort(
    (a, b) => a.semesterInYear - b.semesterInYear
  );
  let activeIndex = 0;
  windows.forEach((window, index) => {
    const start = semesterStartDate(academicYearStart, window, calendar);
    if (compareParts(start, input.today) <= 0) activeIndex = index;
  });

  const active = windows[activeIndex];
  const next = windows[activeIndex + 1];
  const start = semesterStartDate(academicYearStart, active, calendar);
  const end = next
    ? shiftDays(semesterStartDate(academicYearStart, next, calendar), -1)
    : shiftDays(
        {
          year: academicYearStart + 1,
          month: calendar.academicYearStartMonth,
          day: calendar.academicYearStartDay,
        },
        -1
      );

  const semesterInYear = active.semesterInYear;
  const semester = (year - 1) * calendar.semestersPerYear + semesterInYear;

  return {
    status: "active",
    admissionYear,
    programmeDurationYears: duration,
    year,
    semester,
    semesterInYear,
    academicYearLabel,
    semesterStart: isoDate(start),
    semesterEnd: isoDate(end),
    note: null,
  };
}

/** Graduation year = admission year + programme duration. */
export function graduationYearFor(
  admissionYear: number | null | undefined,
  programmeDurationYears?: number | null
): number | null {
  if (!admissionYear) return null;
  const duration =
    programmeDurationYears && programmeDurationYears > 0
      ? programmeDurationYears
      : ACADEMIC_CALENDAR.fallbackProgrammeDurationYears;
  return admissionYear + duration;
}

/** Semesters that belong to a year of study, e.g. 2 → [3, 4]. */
export function semesterOptionsForYear(
  year: number,
  semestersPerYear: number = ACADEMIC_CALENDAR.semestersPerYear
): number[] {
  const start = (Math.max(1, year) - 1) * semestersPerYear;
  return Array.from({ length: semestersPerYear }, (_, index) => start + index + 1);
}

/** Academic years a programme of this duration can have, e.g. 4 → [1, 2, 3, 4]. */
export function yearOptionsForDuration(durationYears: number): number[] {
  const total = Math.max(1, Math.min(8, Math.round(durationYears || 1)));
  return Array.from({ length: total }, (_, index) => index + 1);
}

/** "Ends 30 Jun 2027" uses this short readable form. */
export function formatIsoDateShort(iso: string | null): string {
  if (!iso) return "";
  const [year, month, day] = iso.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${Number(day)} ${months[Number(month) - 1]} ${year}`;
}

/* -------------------------------------------------------------------------- */
/* Roll numbers                                                                */
/* -------------------------------------------------------------------------- */

export type RollNumberParse =
  | {
      ok: true;
      normalised: string;
      admissionYear: number;
      programmeCode: string;
      serial: string;
      programme: Programme | null;
    }
  | {
      ok: false;
      normalised: string;
      reason: string;
    };

export function normaliseRollNumber(input: string): string {
  return input.replace(/\s+/g, "").toUpperCase();
}

/**
 * Parse a structured roll number using ROLL_NUMBER_FORMAT. Never guesses: an
 * unrecognised value returns ok:false so the UI can ask for manual selection.
 */
export function parseRollNumber(input: string): RollNumberParse {
  const normalised = normaliseRollNumber(input);
  if (!normalised) return { ok: false, normalised, reason: "Enter your roll number." };

  const pattern = new RegExp(ROLL_NUMBER_FORMAT.pattern);
  const match = pattern.exec(normalised);
  if (!match) {
    return {
      ok: false,
      normalised,
      reason: "This roll number does not match the campus format (e.g. 25BTAD002).",
    };
  }

  const yearDigits = Number(match[ROLL_NUMBER_FORMAT.groups.admissionYear]);
  const admissionYear =
    yearDigits >= ROLL_NUMBER_FORMAT.twoDigitYearPivot ? 1900 + yearDigits : 2000 + yearDigits;
  const programmeCode = match[ROLL_NUMBER_FORMAT.groups.programmeCode].toUpperCase();
  const serial = match[ROLL_NUMBER_FORMAT.groups.serial];

  return {
    ok: true,
    normalised,
    admissionYear,
    programmeCode,
    serial,
    programme: findProgrammeByCode(programmeCode),
  };
}

export type RollSelectionCheck = {
  matches: boolean;
  problems: string[];
  /** True when the roll number could not be interpreted at all. */
  needsManualSelection: boolean;
};

/**
 * Compare the roll number against what the student picked during registration.
 * A mismatch is reported, never silently corrected.
 */
export function checkRollAgainstSelection(
  parsed: RollNumberParse,
  selection: { programmeId: string; admissionYear: number }
): RollSelectionCheck {
  if (!parsed.ok) {
    return {
      matches: false,
      needsManualSelection: true,
      problems: [parsed.reason],
    };
  }

  const problems: string[] = [];
  const selectedProgramme = findProgramme(selection.programmeId);

  if (!selectedProgramme) {
    problems.push("Select your programme.");
  } else if (parsed.programme && parsed.programme.id !== selectedProgramme.id) {
    problems.push(
      `This roll number belongs to ${parsed.programme.name}, not ${selectedProgramme.name}.`
    );
  } else if (!parsed.programme) {
    problems.push(`The code ${parsed.programmeCode} is not in the programme list yet.`);
  }

  if (parsed.admissionYear !== selection.admissionYear) {
    problems.push(
      `This roll number indicates admission year ${parsed.admissionYear}, not ${selection.admissionYear}.`
    );
  }

  return {
    matches: problems.length === 0,
    needsManualSelection: !parsed.programme,
    problems,
  };
}

/** Programme duration from the catalogue, falling back to the calendar default. */
export function programmeDuration(programmeId: string | undefined): number {
  const programme = findProgramme(programmeId ?? "");
  return programme?.durationYears ?? ACADEMIC_CALENDAR.fallbackProgrammeDurationYears;
}

/** All roll programme codes, for validation copy. */
export function knownRollProgrammeCodes(): string[] {
  return PROGRAMMES.map((programme) => programme.rollProgrammeCode);
}

/* -------------------------------------------------------------------------- */
/* Registration validation                                                     */
/* -------------------------------------------------------------------------- */

export function isValidCollegeEmail(email: string, domain: string): boolean {
  const value = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return false;
  return value.endsWith(`@${domain.toLowerCase()}`);
}

/** Passwords that are common on every campus and on every breach list. */
const COMMON_PASSWORDS = new Set([
  "password1",
  "password12",
  "password123",
  "password1234",
  "passw0rd",
  "1234567890",
  "12345678910",
  "qwertyuiop",
  "qwerty1234",
  "1qaz2wsx3edc",
  "letmein123",
  "welcome123",
  "admin12345",
  "administrator",
  "iloveyou1",
  "changeme123",
  "kaheturf123",
  "turf123456",
  "kahe123456",
  "student123",
  "college123",
  "football12",
  "cricket123",
  "abc1234567",
  "abcdef1234",
]);

/**
 * Password rules used by registration. The server applies the same rules, plus
 * a check that the password does not contain the student's own email or name.
 */
export function passwordProblems(password: string): string[] {
  const problems: string[] = [];
  if (password.length < 10) problems.push("Use at least 10 characters.");
  if (!/[A-Za-z]/.test(password)) problems.push("Include at least one letter.");
  if (!/\d/.test(password)) problems.push("Include at least one number.");
  if (COMMON_PASSWORDS.has(password.toLowerCase())) problems.push("Choose a less common password.");
  return problems;
}

export function admissionYearOptions(today: DateParts, span = 6): number[] {
  const current = today.year;
  return Array.from({ length: span }, (_, index) => current - index);
}
