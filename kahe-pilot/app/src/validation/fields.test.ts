import { describe, expect, it } from "../test-helpers";
import {
  bookingDateProblem,
  byteLength,
  collegeEmailProblem,
  displayNameProblem,
  idProblem,
  loginPasswordProblem,
  normaliseWhitespace,
  phoneProblem,
  registrationPasswordProblems,
  rollNumberProblem,
} from "./fields";

describe("Task 9 field validation", () => {
  it("normalizes names and permits Unicode while rejecting scripts and oversized values", () => {
    expect(normaliseWhitespace("  Priya   தமிழ்  😀 ")).toBe("Priya தமிழ் 😀");
    expect(displayNameProblem("  Priya   தமிழ் 😀 ")).toBe(null);
    expect(displayNameProblem("<script>alert(1)</script>")).toContain("letters");
    expect(displayNameProblem("A".repeat(81))).toContain("80");
    expect(displayNameProblem("Bad\u0007Name")).toContain("letters");
  });

  it("normalizes and validates the college email before sign-in or registration", () => {
    expect(collegeEmailProblem("  STUDENT1@KAHEdu.edu.in ", "kahedu.edu.in")).toBe(null);
    expect(collegeEmailProblem("not-an-email", "kahedu.edu.in")).toContain("valid");
    expect(collegeEmailProblem("student1@gmail.com", "kahedu.edu.in")).toContain("kahedu.edu.in");
    expect(collegeEmailProblem(`${"a".repeat(245)}@kahedu.edu.in`, "kahedu.edu.in")).toContain("too long");
  });

  it("enforces the BCrypt byte limit, including multibyte Unicode", () => {
    expect(byteLength("😀".repeat(19))).toBe(76);
    expect(loginPasswordProblem("😀".repeat(19))).toContain("too long");
    expect(loginPasswordProblem("")).toContain("password");
    expect(registrationPasswordProblems("Tamil😀Pass7", "student1@kahedu.edu.in", "Priya Kumar")).toEqual([]);
    expect(registrationPasswordProblems("student1Pass7", "student1@kahedu.edu.in", "Priya Kumar")).toEqual([
      "Do not use your email address in the password.",
    ]);
  });

  it("normalizes roll numbers and rejects markup, controls, and oversized values", () => {
    expect(rollNumberProblem(" 25cs001 ")).toBe(null);
    expect(rollNumberProblem("ROLL<>BAD")).toContain("letters");
    expect(rollNumberProblem("A".repeat(21))).toContain("20");
    expect(rollNumberProblem("25😀001")).toContain("letters");
  });

  it("validates calendar dates and the booking window without changing booking rules", () => {
    expect(bookingDateProblem("2026-12-11", "2026-12-11", 7)).toBe(null);
    expect(bookingDateProblem("2026-02-29", "2026-02-01", 7)).toContain("valid date");
    expect(bookingDateProblem("2026-12-10", "2026-12-11", 7)).toContain("Past");
    expect(bookingDateProblem("2026-12-19", "2026-12-11", 7)).toContain("7 days");
  });

  it("checks IDs and Indian mobile numbers when a form exposes them", () => {
    expect(idProblem("turf-1", "turf")).toBe(null);
    expect(idProblem("../admin", "turf")).toContain("not valid");
    expect(idProblem("slot one", "slot")).toContain("not valid");
    expect(idProblem("a".repeat(81), "slot")).toContain("too long");
    expect(idProblem("t".repeat(61), "turf")).toContain("too long");
    expect(phoneProblem("98765 43210")).toBe(null);
    expect(phoneProblem("12345")).toContain("10-digit");
    expect(phoneProblem("")).toBe(null);
  });
});
