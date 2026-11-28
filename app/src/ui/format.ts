/**
 * Small, pure display formatters. No business rules live here — these only
 * turn stored values into readable labels.
 */

import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";
import { BookingStatus } from "../types";

export type IoniconName = ComponentProps<typeof Ionicons>["name"];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "15:30" -> "3:30 PM" */
export function formatTime(value: string): string {
  const [rawHour, rawMinute] = value.split(":").map(Number);
  if (Number.isNaN(rawHour) || Number.isNaN(rawMinute)) return value;
  const period = rawHour >= 12 ? "PM" : "AM";
  const hour = rawHour % 12 === 0 ? 12 : rawHour % 12;
  return `${hour}:${String(rawMinute).padStart(2, "0")} ${period}`;
}

/** "15:30", "16:30" -> "3:30 PM – 4:30 PM" */
export function slotRange(start: string, end: string): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/** Split a Kolkata date (YYYY-MM-DD) without letting the device zone shift it. */
function dateParts(date: string): { year: number; month: number; day: number; weekday: number } {
  const [year, month, day] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { year, month, day, weekday };
}

/** "2026-11-29" -> "Sun" */
export function formatWeekday(date: string): string {
  return WEEKDAYS_SHORT[dateParts(date).weekday] ?? "";
}

/** "2026-11-29" -> "29" */
export function formatDayNumber(date: string): string {
  return String(dateParts(date).day);
}

/** "2026-11-29" -> "Nov" */
export function formatMonth(date: string): string {
  return MONTHS[(dateParts(date).month ?? 1) - 1] ?? "";
}

/** "2026-11-29" -> "Sun, 29 Nov 2026" */
export function formatDateLong(date: string): string {
  const { year, weekday, day, month } = dateParts(date);
  return `${WEEKDAYS_SHORT[weekday] ?? ""}, ${day} ${MONTHS[month - 1] ?? ""} ${year}`;
}

/** "2026-11-29" -> "29 Nov 2026" */
export function formatDateShort(date: string): string {
  const { year, day, month } = dateParts(date);
  return `${day} ${MONTHS[month - 1] ?? ""} ${year}`;
}

/** ISO timestamp -> "29 Nov 2026 · 6:12 PM" */
export function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  const ist = new Date(parsed.getTime() + (5 * 60 + 30) * 60 * 1000);
  const hours = ist.getUTCHours();
  const minutes = String(ist.getUTCMinutes()).padStart(2, "0");
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${ist.getUTCDate()} ${MONTHS[ist.getUTCMonth()]} ${ist.getUTCFullYear()} · ${hour12}:${minutes} ${period}`;
}

/** ISO timestamp -> "Just now" / "12m ago" / "3h ago" / "Yesterday" / date */
export function timeAgo(iso: string): string {
  const parsed = new Date(iso).getTime();
  if (Number.isNaN(parsed)) return "";
  const minutes = Math.floor((Date.now() - parsed) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  if (hours < 48) return "Yesterday";
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const ist = new Date(parsed + (5 * 60 + 30) * 60 * 1000);
  return `${ist.getUTCDate()} ${MONTHS[ist.getUTCMonth()]}`;
}

export function initials(name?: string): string {
  if (!name) return "K";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function greeting(now: Date = new Date()): string {
  const istHour = new Date(now.getTime() + (5 * 60 + 30) * 60 * 1000).getUTCHours();
  if (istHour < 12) return "Good morning";
  if (istHour < 17) return "Good afternoon";
  return "Good evening";
}

/** 60-minute fixed slots. Kept as a display helper only. */
export function durationLabel(start: string, end: string): string {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const minutes = eh * 60 + em - (sh * 60 + sm);
  if (!Number.isFinite(minutes) || minutes <= 0) return "—";
  if (minutes % 60 === 0) return `${minutes / 60} ${minutes === 60 ? "Hour" : "Hours"}`;
  return `${minutes} Minutes`;
}

export const STATUS_LABELS: Record<BookingStatus, string> = {
  confirmed: "Confirmed",
  checked_in: "Checked In",
  completed: "Completed",
  cancelled: "Cancelled",
  cancelled_by_admin: "Cancelled",
  no_show: "No Show",
};

export function statusLabel(status: BookingStatus): string {
  return STATUS_LABELS[status] ?? status;
}

export function sportIcon(sport: string): IoniconName {
  const value = sport.toLowerCase();
  if (value.includes("cricket")) return "baseball-outline";
  if (value.includes("handball")) return "hand-left-outline";
  if (value.includes("football")) return "football-outline";
  return "football-outline";
}

/**
 * One outline icon per amenity, all from the Ionicons family so size and stroke
 * stay consistent. Matching is keyword based, so labels can be edited in
 * src/config.ts without touching this mapping.
 */
/** "alden@kahedu.edu.in" → "al••••@kahedu.edu.in" */
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain || !local) return email;
  const visible = local.slice(0, 2);
  const hidden = "•".repeat(Math.max(2, Math.min(6, local.length - 2)));
  return `${visible}${hidden}@${domain}`;
}

export function amenityIcon(amenity: string): IoniconName {
  const value = amenity.toLowerCase();
  if (value.includes("restroom") || value.includes("wash") || value.includes("toilet"))
    return "male-female-outline";
  if (value.includes("water")) return "water-outline";
  if (value.includes("clean") || value.includes("safe")) return "shield-checkmark-outline";
  if (value.includes("light")) return "flashlight-outline";
  if (value.includes("first aid") || value.includes("medical")) return "medkit-outline";
  if (value.includes("seat") || value.includes("spectat")) return "people-outline";
  return "checkmark-circle-outline";
}

export function notificationIcon(type: string): IoniconName {
  switch (type) {
    case "booking_confirmed":
      return "checkmark-circle-outline";
    case "booking_cancelled":
      return "close-circle-outline";
    case "booking_moved":
      return "swap-horizontal-outline";
    case "slot_blocked":
      return "lock-closed-outline";
    case "no_show_recorded":
      return "alert-circle-outline";
    case "suspension_started":
      return "pause-circle-outline";
    case "suspension_ended":
      return "play-circle-outline";
    default:
      return "notifications-outline";
  }
}
