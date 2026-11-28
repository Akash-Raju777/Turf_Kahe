# Karpagam Campus Turf — Policies & Rules

Source of truth for business rules. Read before writing any booking logic.
Rules marked **[SETTING]** must be stored as admin-editable settings (never hard-coded).
Rules marked **[CONFIRM]** are defaults assumed here; keep them as settings and confirm before finalising.
All times are Asia/Kolkata. Booking is FREE: no payments of any kind.

## 1. Who can use the app

1. Only people with a verified college email (`ALLOWED_EMAIL_DOMAIN` [SETTING], placeholder until confirmed) can sign in. Checked on the SERVER, never only in the app.
2. Roles: `student`, `admin`. Admins are added only by an existing admin or in the database seed; no self-registration as admin.
3. A blocked student can sign in but cannot book; they see the reason and the date it ends.
4. Account deletion: a user can request deletion from Profile. Their personal data is removed; past bookings are kept anonymised for usage statistics.

## 2. Turfs and slots

1. There are 3 turfs. Each turf has: name, description, photo(s), amenities, open days, enabled/disabled.
2. Slots are FIXED per turf (not free-form start times). Default for all turfs (PM) [CONFIRM, [SETTING] per turf]:
   - 15:30-16:30
   - 16:45-17:45
   - 18:00-19:00
   - 19:15-20:15
   - 20:30-21:30
   - 21:45-22:45
3. Admin can add, remove, edit or disable slots per turf and per weekday. Changes apply to FUTURE bookings only.
4. Each booking stores a snapshot of its slot's start and end time. Later slot edits never change existing bookings.
5. Students pick a date and one slot. There is no duration picker.

## 3. Booking rules (enforced by server AND database constraints)

1. **One active booking per student per day.** Database rule: unique (student, date) where status is active. Cancelling frees the student to book again that day.
2. **A slot can be booked by only one student.** Database rule: unique (turf, date, slot) where status is active. Two simultaneous requests: exactly one succeeds, the other gets "Slot just got booked, pick another."
3. Booking window: students can book from today up to **7 days ahead** [SETTING, CONFIRM].
4. Past slots (by Asia/Kolkata time) cannot be booked. Booking closes **15 minutes before slot start** [SETTING, CONFIRM].
5. Blocked slots, closed days and disabled turfs cannot be booked.
6. Booking IDs are unique and human-readable, e.g. `BK-2026-000001` [CONFIRM format].
7. Active statuses: `confirmed`, `checked_in`. Non-active: `cancelled`, `no_show`, `completed`, `cancelled_by_admin`.

## 4. Cancellation

1. A student can cancel their own booking until **2 hours before start** [SETTING, CONFIRM; the old design showed 6 hours].
2. After the cutoff, only an admin can cancel.
3. A cancelled slot becomes available to others immediately.
4. Cancelling before the cutoff has no penalty.
5. Cancellation by admin (maintenance, event, rain) never counts against the student and notifies them with the reason.

## 5. Check-in and no-shows

1. Each booking has a QR code. Admin/staff scan it at the turf gate; this marks the booking `checked_in`.
2. Check-in window: from **15 minutes before** start to **15 minutes after** start [SETTING, CONFIRM].
3. If not checked in by 15 minutes after start, the booking becomes `no_show` and the remaining time MAY be released as a walk-in slot [CONFIRM].
4. **No-show penalty** [SETTING, CONFIRM]: 3 no-shows within 30 days suspends booking for 7 days. Admin can forgive a no-show (with a reason, logged).
5. An invalid, duplicate or wrong-day QR is rejected with a clear message and never checks anyone in.

## 6. Admin powers and limits

Admins can:
- Manage turfs: name, photo, amenities, open days, slots, enable/disable.
- View, search, filter bookings by date, turf, student, status; cancel, move or create a booking for a student.
- Block slots or whole dates (maintenance, events, rain, exams) with a reason shown to students.
- Change settings: daily limit (default 1), cancellation cutoff, booking window, check-in window, no-show rule.
- Search students, block/unblock with reason and end date, see booking and no-show history, forgive no-shows.
- Scan QR codes for check-in.

Safeguards:
1. Every admin action is written to an audit log: who, what, when, old and new value, reason. Logs cannot be edited or deleted from the app.
2. Admin actions need a **reason** for cancel, move, block and forgive.
3. The server checks the admin role on EVERY admin endpoint; hiding screens in the app is not security.
4. When an admin moves or cancels a booking, the student is notified automatically.
5. Admin cannot delete bookings, only change their status (history is kept).
6. Moving a booking must still respect the double-booking and one-per-day rules, unless a super-admin explicitly overrides (logged).

## 7. Blocks, closures and emergencies

1. Blocked/closed slots that already have bookings: admin sees the list of affected students, confirms, and all are cancelled with a notification and reason. None are penalised.
2. Rain/weather or emergency closure can be applied to one turf or all turfs for a date range.
3. Closure reason is visible to students on the date and slot picker.

## 8. Notifications

1. In-app notification list for: booking confirmed, cancelled, moved, blocked, no-show recorded, suspension started/ended.
2. Push reminder **1 hour before** the slot [SETTING]. (Push needs the backend; stub it in Phase 1.)
3. Notification text always includes booking ID, turf, date and time.

## 9. Conduct and turf rules (shown on the booking review screen and Help)

1. Turf-appropriate footwear only (studs/turf shoes/sports shoes as the college decides) [CONFIRM list].
2. No food, glass bottles or smoking/vaping on the turf. Water is allowed.
3. Be on time and leave on time so the next group can start. Vacate at slot end.
4. Respect equipment and facilities; damage may be reported to the college.
5. Follow staff instructions. Misconduct may lead to suspension by admin.
6. Students must tick "I agree to the turf rules and cancellation policy" before confirming a booking.
7. Booking is personal. Passing your slot to someone else is not allowed unless the admin permits.

## 10. Abuse prevention

1. Rate-limit login and booking endpoints (per user and per IP) to stop bots and spam.
2. Repeated failed logins temporarily lock the account.
3. One device cannot book on behalf of many accounts; log suspicious bursts for admin review.
4. The server never trusts the app: re-check eligibility, rules and slot availability on every request.

## 11. Data, privacy and retention

1. Collect the minimum: college email, name, student/staff ID, department/year (if provided), bookings, check-ins, device token for push.
2. Show a Privacy Policy and Terms link on Login and in Profile. A public privacy-policy URL is required for Google Play.
3. Store passwords (admin accounts only) hashed with a strong algorithm; never log tokens or passwords.
4. Keep audit logs for at least 1 year; keep booking history for 2 years [CONFIRM], then anonymise.
5. Admins see only data needed to manage bookings.
6. Users can request deletion of their account and data.

## 12. Edge cases the code must handle

- Two students book the same slot at the same moment.
- Student books, cancels, books another slot the same day (allowed).
- Slot templates change after bookings exist (old bookings unchanged).
- App is opened across midnight; "today" always comes from the server clock.
- Phone clock is wrong: never trust the phone's time for rules.
- Slow or lost connection mid-booking: show "checking..." and re-fetch status; never double-create.
- Admin blocks a date that already has bookings (see Section 7).
- Student is suspended while holding future bookings [CONFIRM: keep or cancel].
- Daylight/timezone: use Asia/Kolkata only.

## 13. Messages (keep short and friendly)

- Already booked today: "You already have a booking today. Cancel it first to pick a different slot."
- Slot taken: "Someone just booked this slot. Please choose another."
- Too late to cancel: "Cancellation closed {cutoff} before the slot. Contact the sports office."
- Suspended: "Booking is paused until {date} because of repeated no-shows."
- Wrong email: "Please sign in with your college email."

## 14. Open questions (ask me, do not guess)

1. Exact college email domain and whether sign-in is Google or Microsoft.
2. Slot times AM/PM confirmation and any weekend or holiday differences.
3. Are all 3 turfs football, or different sports?
4. Booking window, cancellation cutoff, no-show rule: confirm the defaults above.
5. Can staff/faculty book, or students only?
6. Who are the admins and is there a super-admin?