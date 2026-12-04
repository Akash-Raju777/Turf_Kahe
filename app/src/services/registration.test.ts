import { describe, expect, it } from "../test-helpers";
import { MockApi } from "./mockApi";

async function expectFailure(action: () => Promise<unknown>, text: string) {
  try {
    await action();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.toLowerCase().includes(text.toLowerCase())) {
      throw new Error(`Expected "${message}" to contain "${text}"`);
    }
    return;
  }
  throw new Error(`Expected action to fail with: ${text}`);
}

const BASE = {
  fullName: "Alden Kumar",
  password: "Turf2026pass",
  departmentId: "ai-ds",
  programmeId: "btech-ai-ds",
  programmeDurationYears: 4,
  admissionYear: 2025,
};

describe("Student registration", () => {
  it("creates a profile with programme, roll number and academic standing", async () => {
    const api = new MockApi();
    const result = await api.registerStudent({
      ...BASE,
      email: "alden@kahedu.edu.in",
      rollNumber: "25BTAD002",
    });

    expect(result.user.role).toBe("student");
    expect(result.user.rollNumber).toBe("25BTAD002");
    expect(result.user.studentId).toBe("25BTAD002");
    expect(result.user.programmeId).toBe("btech-ai-ds");
    expect(result.user.programmeName).toBe("B.Tech Artificial Intelligence and Data Science");
    expect(result.user.department).toBe("Artificial Intelligence and Data Science");
    expect(result.user.admissionYear).toBe(2025);
    expect(result.user.rollNumberVerified).toBe(true);
    expect(result.user.profileComplete).toBe(true);
    expect(result.emailVerificationRequired).toBe(true);
    expect(result.user.currentYear !== null).toBeTruthy();

    const session = await api.getSession();
    expect(session?.mode).toBe("authenticated");

    await expectFailure(
      () => api.loginWithEmail("alden@kahedu.edu.in", "wrong-password"),
      "email or password is incorrect"
    );
  });

  it("keeps the student's confirmed academic position and graduation year", async () => {
    const api = new MockApi();
    const result = await api.registerStudent({
      ...BASE,
      email: "second.year@kahedu.edu.in",
      rollNumber: "25BTAD020",
      currentYear: 2,
      currentSemester: 4,
      graduationYear: 2029,
      academicSource: "self_reported",
    });

    expect(result.user.currentYear).toBe(2);
    expect(result.user.currentSemester).toBe(4);
    expect(result.user.graduationYear).toBe(2029);
    expect(result.user.academicSource).toBe("self_reported");

    // Reopening the session must not overwrite a confirmed selection.
    const session = await api.getSession();
    if (session?.mode === "authenticated") {
      expect(session.user.currentYear).toBe(2);
      expect(session.user.currentSemester).toBe(4);
    }
  });

  it("refuses a second account for the same email", async () => {
    const api = new MockApi();
    await expectFailure(
      () =>
        api.registerStudent({
          ...BASE,
          email: "alden@kahedu.edu.in",
          rollNumber: "25BTAD003",
        }),
      "already exists"
    );
  });

  it("refuses a duplicate roll number", async () => {
    const api = new MockApi();
    await expectFailure(
      () =>
        api.registerStudent({
          ...BASE,
          email: "another@kahedu.edu.in",
          rollNumber: "25BTAD002",
        }),
      "already registered"
    );
  });

  it("refuses a roll number that belongs to a different programme", async () => {
    const api = new MockApi();
    await expectFailure(
      () =>
        api.registerStudent({
          ...BASE,
          email: "mismatch@kahedu.edu.in",
          rollNumber: "25BSCS009",
        }),
      "belongs to B.Sc. Computer Science"
    );
  });

  it("refuses a non-college email", async () => {
    const api = new MockApi();
    await expectFailure(
      () =>
        api.registerStudent({
          ...BASE,
          email: "someone@gmail.com",
          rollNumber: "25BTAD010",
        }),
      "college email"
    );
  });

  it("refuses a weak password", async () => {
    const api = new MockApi();
    await expectFailure(
      () =>
        api.registerStudent({
          ...BASE,
          email: "weak@kahedu.edu.in",
          password: "abc",
          rollNumber: "25BTAD011",
        }),
      "8 characters"
    );
  });

  it("accepts an unreadable roll number but flags it for admin verification", async () => {
    const api = new MockApi();
    const result = await api.registerStudent({
      ...BASE,
      email: "manual@kahedu.edu.in",
      rollNumber: "TEMP001",
    });
    expect(result.user.rollNumberVerified).toBe(false);
    expect(result.user.verificationNote !== undefined).toBeTruthy();
  });

  it("signs an existing student in by college email", async () => {
    const api = new MockApi();
    const result = await api.loginWithEmail("alden@kahedu.edu.in", "Turf2026pass");
    expect(result.user.rollNumber).toBe("25BTAD002");
  });

  it("does not invent an account for an unknown email", async () => {
    const api = new MockApi();
    await expectFailure(
      () => api.loginWithEmail("nobody@kahedu.edu.in", "Turf2026pass"),
      "No account found"
    );
  });

  it("simulates email verification only while Firebase is unconfigured", async () => {
    const api = new MockApi();
    await api.loginWithEmail("alden@kahedu.edu.in", "Turf2026pass");
    const check = await api.checkEmailVerification();
    expect(check.verified).toBe(true);
    expect(check.simulated).toBe(true);
    expect((await api.getSession())?.mode).toBe("authenticated");
  });

  it("lets an admin verify and flag a flagged student", async () => {
    const admin = new MockApi();
    await admin.loginWithTestAdmin("admin@kahedu.edu.in", "Turf2026pass");
    const students = await admin.getStudents({ search: "manual" });
    const target = students.find((student) => student.rollNumber === "TEMP001");
    expect(target !== undefined).toBeTruthy();
    if (!target) return;

    const verified = await admin.adminVerifyStudent(target.id, "Roll number checked at the sports office");
    expect(verified.rollNumberVerified).toBe(true);

    const flagged = await admin.adminFlagStudent(target.id, "Roll number needs correction");
    expect(flagged.rollNumberVerified).toBe(false);
    expect(flagged.verificationNote).toBe("Roll number needs correction");
  });
});
