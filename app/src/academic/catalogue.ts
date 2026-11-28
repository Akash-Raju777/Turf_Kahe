/**
 * Academic catalogue and calendar — the single place to edit departments,
 * programmes and the roll-number format.
 *
 * IMPORTANT: the department/programme list below is a PROVISIONAL seed. The
 * official KAHE programme list has not been supplied yet, so keep this file
 * editable (or move it to the admin settings API in Phase 2) instead of
 * hard-coding a "final" list elsewhere.
 *
 * All dates are Asia/Kolkata civil dates (no time component).
 */

export const PROVISIONAL_NOTE =
  "Provisional KAHE department and programme list. Replace with the official list when the college supplies it.";

export type Department = {
  id: string;
  name: string;
  /** Programmes offered by this department (ids from PROGRAMMES). */
  programmeIds: string[];
};

export type Programme = {
  id: string;
  /** Full award name, e.g. "B.Tech Artificial Intelligence and Data Science". */
  name: string;
  /** Short degree label, e.g. "B.Tech", "B.E.", "B.Sc.", "BCA". */
  degree: string;
  departmentId: string;
  durationYears: number;
  /** Prefix used inside roll numbers, e.g. "BTAD" in 25BTAD002. */
  rollProgrammeCode: string;
};

export const DEPARTMENTS: Department[] = [
  {
    id: "ai-ds",
    name: "Artificial Intelligence and Data Science",
    programmeIds: ["btech-ai-ds"],
  },
  {
    id: "cse",
    name: "Computer Science and Engineering",
    programmeIds: ["be-cse"],
  },
  {
    id: "ece",
    name: "Electronics and Communication Engineering",
    programmeIds: ["be-ece"],
  },
  {
    id: "eee",
    name: "Electrical and Electronics Engineering",
    programmeIds: ["be-eee"],
  },
  {
    id: "mech",
    name: "Mechanical Engineering",
    programmeIds: ["be-mech"],
  },
  {
    id: "civil",
    name: "Civil Engineering",
    programmeIds: ["be-civil"],
  },
  {
    id: "computer-applications",
    name: "Computer Applications",
    programmeIds: ["bca"],
  },
  {
    id: "science-humanities",
    name: "Science and Humanities",
    programmeIds: ["bsc-cs"],
  },
];

export const PROGRAMMES: Programme[] = [
  {
    id: "btech-ai-ds",
    name: "B.Tech Artificial Intelligence and Data Science",
    degree: "B.Tech",
    departmentId: "ai-ds",
    durationYears: 4,
    rollProgrammeCode: "BTAD",
  },
  {
    id: "be-cse",
    name: "B.E. Computer Science and Engineering",
    degree: "B.E.",
    departmentId: "cse",
    durationYears: 4,
    rollProgrammeCode: "BTCS",
  },
  {
    id: "be-ece",
    name: "B.E. Electronics and Communication Engineering",
    degree: "B.E.",
    departmentId: "ece",
    durationYears: 4,
    rollProgrammeCode: "BTEC",
  },
  {
    id: "be-eee",
    name: "B.E. Electrical and Electronics Engineering",
    degree: "B.E.",
    departmentId: "eee",
    durationYears: 4,
    rollProgrammeCode: "BTEE",
  },
  {
    id: "be-mech",
    name: "B.E. Mechanical Engineering",
    degree: "B.E.",
    departmentId: "mech",
    durationYears: 4,
    rollProgrammeCode: "BTME",
  },
  {
    id: "be-civil",
    name: "B.E. Civil Engineering",
    degree: "B.E.",
    departmentId: "civil",
    durationYears: 4,
    rollProgrammeCode: "BTCE",
  },
  {
    id: "bca",
    name: "Bachelor of Computer Applications",
    degree: "BCA",
    departmentId: "computer-applications",
    durationYears: 3,
    rollProgrammeCode: "BCCA",
  },
  {
    id: "bsc-cs",
    name: "B.Sc. Computer Science",
    degree: "B.Sc.",
    departmentId: "science-humanities",
    durationYears: 3,
    rollProgrammeCode: "BSCS",
  },
];

/* -------------------------------------------------------------------------- */
/* Roll-number format                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Structured roll numbers, e.g. 25BTAD002:
 *   25   → admission year (two digits, pivoted below)
 *   BTAD → programme code (see PROGRAMMES[].rollProgrammeCode)
 *   002  → student serial number
 *
 * The pattern and the group positions are configuration, not hard-coded logic:
 * change them here when the college publishes a different format.
 */
export const ROLL_NUMBER_FORMAT = {
  pattern: "^(\\d{2})([A-Z]{2,5})(\\d{2,4})$",
  groups: { admissionYear: 1, programmeCode: 2, serial: 3 },
  /** Two-digit years below this pivot belong to the 1900s. */
  twoDigitYearPivot: 90,
} as const;

/* -------------------------------------------------------------------------- */
/* Academic calendar                                                           */
/* -------------------------------------------------------------------------- */

export type SemesterWindow = {
  /** 1-based semester inside an academic year (1 = odd, 2 = even). */
  semesterInYear: number;
  /** 1-12, month the semester starts. */
  startMonth: number;
  startDay: number;
};

export type AcademicCalendar = {
  /** Set false to show admission-year details only and mark the semester pending. */
  configured: boolean;
  /** Month/day the academic year begins (1-12). */
  academicYearStartMonth: number;
  academicYearStartDay: number;
  /** Semester start windows, ordered inside one academic year. */
  semesterWindows: SemesterWindow[];
  semestersPerYear: number;
  /** Used only when a programme has no duration recorded. */
  fallbackProgrammeDurationYears: number;
  label: string;
};

/**
 * PROVISIONAL calendar: academic year runs July → June with an odd semester
 * from July and an even semester from January. Confirm the exact dates with the
 * college and edit only this object — every screen and profile recomputes from
 * it, so no stored year/semester can go stale.
 */
export const ACADEMIC_CALENDAR: AcademicCalendar = {
  configured: true,
  academicYearStartMonth: 7,
  academicYearStartDay: 1,
  semesterWindows: [
    { semesterInYear: 1, startMonth: 7, startDay: 1 },
    { semesterInYear: 2, startMonth: 1, startDay: 1 },
  ],
  semestersPerYear: 2,
  fallbackProgrammeDurationYears: 4,
  label: "KAHE academic year (July – June)",
};

/* -------------------------------------------------------------------------- */
/* Lookups                                                                     */
/* -------------------------------------------------------------------------- */

export function findDepartment(id: string): Department | null {
  return DEPARTMENTS.find((department) => department.id === id) ?? null;
}

export function findProgramme(id: string): Programme | null {
  return PROGRAMMES.find((programme) => programme.id === id) ?? null;
}

export function findProgrammeByCode(code: string): Programme | null {
  const normalised = code.trim().toUpperCase();
  return PROGRAMMES.find((programme) => programme.rollProgrammeCode === normalised) ?? null;
}

export function programmesForDepartment(departmentId: string): Programme[] {
  return PROGRAMMES.filter((programme) => programme.departmentId === departmentId);
}

export function departmentName(id: string | undefined): string {
  if (!id) return "Not set";
  return findDepartment(id)?.name ?? id;
}

/** "B.E. Computer Science and Engineering" */
export function programmeName(id: string | undefined): string {
  if (!id) return "Not set";
  return findProgramme(id)?.name ?? id;
}
