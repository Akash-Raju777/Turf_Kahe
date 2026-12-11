/**
 * Shared input validators (Task 9).
 *
 * These functions are the app's mirror of the server's bean-validation rules in
 * `app/server/.../Requests.java`. The server always re-checks everything it
 * receives, so these checks only make the app friendlier: a field shows its own
 * calm message and the submit button refuses to start a request that would
 * fail. Keep both sides identical when a rule changes.
 *
 * Every function takes the raw input and returns either `null` (the value is
 * acceptable as-is) or one short sentence written for the person typing, never
 * for a developer.
 */

import { passwordProblems } from "../academic/standing";

export const NAME_MIN_LENGTH = 3;
export const NAME_MAX_LENGTH = 80;
export const EMAIL_MAX_LENGTH = 254;
/** BCrypt reads at most 72 bytes and ignores anything after them. */
export const PASSWORD_MAX_BYTES = 72;
export const ROLL_MIN_LENGTH = 2;
export const ROLL_MAX_LENGTH = 20;
export const REASON_MIN_LENGTH = 3;
export const REASON_MAX_LENGTH = 500;
export const ID_MAX_LENGTH = 80;
export const SEARCH_MAX_LENGTH = 100;
/** The server accepts 0–1000 audit rows per page. */
export const AUDIT_LIMIT_MAX = 1000;

/** Characters that never belong in a field a person reads. */
const FORBIDDEN_TEXT = /[<>]|\p{Cc}/u;

export function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

/** Collapses runs of whitespace so "  Riya   Kumar " becomes "Riya Kumar". */
export function normaliseWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** A display name: 3–80 visible characters, no markup or control characters. */
export function displayNameProblem(value: string): string | null {
  const name = normaliseWhitespace(value);
  if (!name) return "Enter your full name.";
  if (name.length < NAME_MIN_LENGTH || name.length > NAME_MAX_LENGTH) {
    return `Use ${NAME_MIN_LENGTH} to ${NAME_MAX_LENGTH} characters for your name.`;
  }
  if (FORBIDDEN_TEXT.test(name)) return "Use letters and normal punctuation only.";
  return null;
}

/** A college email: well-formed, short enough, and on the allowed domain. */
export function collegeEmailProblem(value: string, domain: string): string | null {
  const email = value.trim().toLowerCase();
  if (!email) return "Enter your college email.";
  if (email.length > EMAIL_MAX_LENGTH) return "That email address is too long.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid college email address.";
  if (!email.endsWith(`@${domain.toLowerCase()}`)) return `Use your @${domain} college email.`;
  return null;
}

/** A sign-in password: present and short enough for BCrypt. Policy runs on registration only. */
export function loginPasswordProblem(value: string): string | null {
  if (!value) return "Enter your password.";
  if (byteLength(value) > PASSWORD_MAX_BYTES) return "Password is too long.";
  return null;
}

/**
 * The full registration password policy, mirroring the server's
 * `PasswordPolicy.problem`: length, letters, digits, common list, and the
 * email or name must not appear inside the password.
 */
export function registrationPasswordProblems(password: string, email: string, name: string): string[] {
  const problems = passwordProblems(password);
  if (byteLength(password) > PASSWORD_MAX_BYTES) problems.push("Password is too long.");
  const lower = password.toLowerCase();
  const localPart = email.split("@", 2)[0]?.toLowerCase() ?? "";
  if (localPart.length >= 3 && lower.includes(localPart)) {
    problems.push("Do not use your email address in the password.");
  }
  for (const word of name.toLowerCase().split(/[^a-z0-9]+/)) {
    if (word.length >= 3 && lower.includes(word)) {
      problems.push("Do not use your name in the password.");
      break;
    }
  }
  return problems;
}

/** A roll number: 2–20 letters, numbers or hyphens, stored uppercase. */
export function rollNumberProblem(value: string): string | null {
  const roll = value.replace(/\s+/g, "").toUpperCase();
  if (!roll) return "Enter your roll number.";
  if (roll.length < ROLL_MIN_LENGTH || roll.length > ROLL_MAX_LENGTH) {
    return `Use ${ROLL_MIN_LENGTH} to ${ROLL_MAX_LENGTH} letters, numbers or hyphens.`;
  }
  if (!/^[A-Z0-9-]+$/.test(roll)) return "Use letters, numbers and hyphens only.";
  return null;
}

/** A staff reason or note: 3–500 visible characters, no markup. */
export function reasonProblem(value: string): string | null {
  const reason = normaliseWhitespace(value);
  if (!reason) return "Enter a reason.";
  if (reason.length < REASON_MIN_LENGTH || reason.length > REASON_MAX_LENGTH) {
    return `Use ${REASON_MIN_LENGTH} to ${REASON_MAX_LENGTH} characters for the reason.`;
  }
  if (FORBIDDEN_TEXT.test(reason)) return "Use letters and normal punctuation only.";
  return null;
}

/** Any record ID the app passes in a path or body: short, visible characters. */
export function idProblem(value: string, label: string): string | null {
  const maxLength = label === "turf" ? 60 : ID_MAX_LENGTH;
  if (!value || !value.trim()) return `Choose a ${label}.`;
  if (value.length > maxLength) return `That ${label} is too long.`;
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return `That ${label} is not valid.`;
  return null;
}

/**
 * A booking date: calendar-valid, not in the past, and inside the booking
 * window. `today` is a YYYY-MM-DD Kolkata date from `kolkataDateParts()`.
 */
export function bookingDateProblem(value: string, today: string, windowDays: number): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Choose a date for your booking.";
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    return "Enter a valid date.";
  }
  if (value < today) return "Past dates cannot be booked.";
  const [todayYear, todayMonth, todayDay] = today.split("-").map(Number);
  const latest = new Date(Date.UTC(todayYear, todayMonth - 1, todayDay));
  latest.setUTCDate(latest.getUTCDate() + windowDays);
  if (value > latest.toISOString().slice(0, 10)) return `You can book up to ${windowDays} days ahead.`;
  return null;
}

/** A 24-hour HH:mm slot time. */
export function slotTimeProblem(value: string): string | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim())) {
    return "Use 24-hour HH:mm values, for example 18:00 and 19:00.";
  }
  return null;
}

/**
 * An Indian mobile number, for future profile fields. Empty stays allowed so a
 * screen can treat the field as optional until the server owns it.
 */
export function phoneProblem(value: string): string | null {
  const phone = value.replace(/[\s-]/g, "");
  if (!phone) return null;
  if (!/^[6-9]\d{9}$/.test(phone)) return "Enter a 10-digit mobile number.";
  return null;
}

/** A free-text search box: short enough for the server's filter check. */
export function searchProblem(value: string): string | null {
  if (value.trim().length > SEARCH_MAX_LENGTH) return "Use fewer characters for the search.";
  return null;
}
