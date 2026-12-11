import { describe, expect, it } from "../test-helpers";
import {
  ACADEMIC_CALENDAR,
  PROVISIONAL_NOTE,
  findProgrammeByCode,
  programmesForDepartment,
} from "./catalogue";
import {
  checkRollAgainstSelection,
  graduationYearFor,
  isValidCollegeEmail,
  kolkataDateParts,
  parseRollNumber,
  passwordProblems,
  resolveAcademicStanding,
  semesterOptionsForYear,
  standingLabel,
  yearOptionsForDuration,
} from "./standing";

describe("Roll number interpretation", () => {
  it("reads admission year, programme code and serial from 25BTAD002", () => {
    const parsed = parseRollNumber("25BTAD002");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.admissionYear).toBe(2025);
    expect(parsed.programmeCode).toBe("BTAD");
    expect(parsed.serial).toBe("002");
    expect(parsed.programme?.id).toBe("btech-ai-ds");
  });

  it("normalises spaces and lowercase input", () => {
    const parsed = parseRollNumber(" 25btad002 ");
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.normalised).toBe("25BTAD002");
  });

  it("never guesses when the format does not match", () => {
    const parsed = parseRollNumber("KA-TEMP-1");
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.reason).toContain("does not match");
  });

  it("reports a programme mismatch instead of silently reassigning", () => {
    const parsed = parseRollNumber("25BSCS002");
    const check = checkRollAgainstSelection(parsed, {
      programmeId: "btech-ai-ds",
      admissionYear: 2025,
    });
    expect(check.matches).toBe(false);
    expect(check.needsManualSelection).toBe(false);
    expect(check.problems[0]).toContain("B.Sc. Computer Science");
  });

  it("reports an admission year mismatch", () => {
    const parsed = parseRollNumber("24BTAD002");
    const check = checkRollAgainstSelection(parsed, {
      programmeId: "btech-ai-ds",
      admissionYear: 2025,
    });
    expect(check.matches).toBe(false);
    expect(check.problems[0]).toContain("2024");
  });

  it("accepts a matching roll number", () => {
    const parsed = parseRollNumber("25BTAD002");
    const check = checkRollAgainstSelection(parsed, {
      programmeId: "btech-ai-ds",
      admissionYear: 2025,
    });
    expect(check.matches).toBe(true);
    expect(check.problems.length).toBe(0);
  });

  it("flags an unknown programme code for manual verification", () => {
    const parsed = parseRollNumber("25ZZZZ002");
    const check = checkRollAgainstSelection(parsed, {
      programmeId: "btech-ai-ds",
      admissionYear: 2025,
    });
    expect(parsed.ok).toBe(true);
    expect(check.matches).toBe(false);
    expect(check.needsManualSelection).toBe(true);
  });

  it("maps catalogue codes to programmes", () => {
    expect(findProgrammeByCode("btad")?.degree).toBe("B.Tech");
    expect(programmesForDepartment("ai-ds").length).toBe(1);
  });
});

describe("Academic standing", () => {
  it("starts in the first year, first semester at admission", () => {
    const standing = resolveAcademicStanding({
      admissionYear: 2025,
      programmeDurationYears: 4,
      today: { year: 2025, month: 9, day: 1 },
    });
    expect(standing.year).toBe(1);
    expect(standing.semester).toBe(1);
    expect(standing.status).toBe("active");
    expect(standing.academicYearLabel).toBe("2025–26");
  });

  it("moves to the second semester after the January window", () => {
    const standing = resolveAcademicStanding({
      admissionYear: 2025,
      programmeDurationYears: 4,
      today: { year: 2026, month: 2, day: 10 },
    });
    expect(standing.year).toBe(1);
    expect(standing.semester).toBe(2);
  });

  it("advances to the second year automatically", () => {
    const standing = resolveAcademicStanding({
      admissionYear: 2025,
      programmeDurationYears: 4,
      today: { year: 2026, month: 11, day: 12 },
    });
    expect(standing.year).toBe(2);
    expect(standing.semester).toBe(3);
    expect(standing.academicYearLabel).toBe("2026–27");
    expect(standingLabel(standing)).toBe("Second Year · Third Semester");
  });

  it("reaches the fourth year in the fourth academic year", () => {
    const standing = resolveAcademicStanding({
      admissionYear: 2025,
      programmeDurationYears: 4,
      today: { year: 2028, month: 8, day: 20 },
    });
    expect(standing.year).toBe(4);
    expect(standing.semester).toBe(7);
  });

  it("marks the programme completed once its duration has elapsed", () => {
    const standing = resolveAcademicStanding({
      admissionYear: 2025,
      programmeDurationYears: 4,
      today: { year: 2029, month: 8, day: 1 },
    });
    expect(standing.status).toBe("completed");
    expect(standingLabel(standing)).toBe("Programme completed");
  });

  it("does not assume the calendar when it is not configured", () => {
    const standing = resolveAcademicStanding({
      admissionYear: 2025,
      programmeDurationYears: 4,
      today: { year: 2026, month: 11, day: 12 },
      calendar: { ...ACADEMIC_CALENDAR, configured: false },
    });
    expect(standing.status).toBe("pending_verification");
    expect(standing.year).toBe(null);
    expect(standing.semester).toBe(null);
    expect(standingLabel(standing)).toBe("Semester pending verification");
  });

  it("marks the standing pending without an admission year", () => {
    const standing = resolveAcademicStanding({
      admissionYear: null,
      today: { year: 2026, month: 11, day: 12 },
    });
    expect(standing.status).toBe("pending_verification");
  });

  it("uses a three-year programme duration", () => {
    const standing = resolveAcademicStanding({
      admissionYear: 2024,
      programmeDurationYears: 3,
      today: { year: 2027, month: 7, day: 5 },
    });
    expect(standing.status).toBe("completed");
  });

  it("honours a custom academic year start month", () => {
    const calendar = {
      ...ACADEMIC_CALENDAR,
      academicYearStartMonth: 6,
      academicYearStartDay: 1,
      semesterWindows: [
        { semesterInYear: 1, startMonth: 6, startDay: 1 },
        { semesterInYear: 2, startMonth: 1, startDay: 1 },
      ],
    };

    // 5 June 2026 is after the configured June start → second academic year.
    const firstSemester = resolveAcademicStanding({
      admissionYear: 2025,
      programmeDurationYears: 4,
      today: { year: 2026, month: 6, day: 5 },
      calendar,
    });
    expect(firstSemester.year).toBe(2);
    expect(firstSemester.semester).toBe(3);

    // 1 May 2026 is still inside the 2025–26 academic year (before June).
    const beforeStart = resolveAcademicStanding({
      admissionYear: 2025,
      programmeDurationYears: 4,
      today: { year: 2026, month: 5, day: 1 },
      calendar,
    });
    expect(beforeStart.year).toBe(1);
    expect(beforeStart.semester).toBe(2);
  });

  it("calculates the graduation year from admission year and duration", () => {
    expect(graduationYearFor(2025, 4)).toBe(2029);
    expect(graduationYearFor(2024, 3)).toBe(2027);
    expect(graduationYearFor(null, 4)).toBe(null);
  });

  it("maps years to their semesters", () => {
    expect(semesterOptionsForYear(1)).toEqual([1, 2]);
    expect(semesterOptionsForYear(2)).toEqual([3, 4]);
    expect(semesterOptionsForYear(4)).toEqual([7, 8]);
    expect(yearOptionsForDuration(4)).toEqual([1, 2, 3, 4]);
    expect(yearOptionsForDuration(3)).toEqual([1, 2, 3]);
  });

  it("reads the civil date in Asia/Kolkata", () => {
    // 2026-11-12T20:00:00Z is already 2026-11-13 in Kolkata (UTC+5:30).
    const parts = kolkataDateParts(new Date("2026-11-12T20:00:00Z"));
    expect(parts.year).toBe(2026);
    expect(parts.month).toBe(11);
    expect(parts.day).toBe(13);
  });
});

describe("Registration validation", () => {
  it("accepts only the college domain", () => {
    expect(isValidCollegeEmail("student@kahedu.edu.in", "kahedu.edu.in")).toBe(true);
    expect(isValidCollegeEmail("student@gmail.com", "kahedu.edu.in")).toBe(false);
    expect(isValidCollegeEmail("student@sub.kahedu.edu.in", "kahedu.edu.in")).toBe(false);
    expect(isValidCollegeEmail("not-an-email", "kahedu.edu.in")).toBe(false);
  });

  it("requires a reasonable password", () => {
    expect(passwordProblems("short").length > 1).toBeTruthy();
    expect(passwordProblems("Turf2026p").length > 0).toBeTruthy();
    expect(passwordProblems("onlyletters").length > 0).toBeTruthy();
    expect(passwordProblems("password1234").length > 0).toBeTruthy();
    expect(passwordProblems("Turf2026pass").length).toBe(0);
  });

  it("shows students a helpful, non-internal catalogue note", () => {
    expect(PROVISIONAL_NOTE).toContain("KAHE can correct it later");
    expect(PROVISIONAL_NOTE.includes("Provisional")).toBeFalsy();
  });
});
