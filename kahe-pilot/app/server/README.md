# Kahe Turf pilot server

Spring Boot REST API for the pilot app. PostgreSQL stores sessions, bookings, schedules,
idempotency responses, audit entries and notifications. The pilot app uses this API when
`EXPO_PUBLIC_API_BASE_URL` is set and mock mode is off. See the pilot app README for client setup.

## Run locally

Use Java 21, Maven and a PostgreSQL database dedicated to the pilot. Create the database
and its login role before starting Spring Boot. Flyway creates the schema at startup.
Set the following environment variables from a local, untracked .env or your shell.

| Variable | Example / purpose |
|---|---|
| TURF_DB_URL | jdbc:postgresql://127.0.0.1:5432/kahe_turf |
| TURF_DB_USER | PostgreSQL login role |
| TURF_DB_PASSWORD | PostgreSQL login password |
| TURF_JWT_SECRET | Random secret of at least 32 bytes. Required outside demo mode. |
| TURF_DEMO | true for a private pilot with seeded demo accounts and simulated verification. Defaults to false. |
| ALLOWED_EMAIL_DOMAIN | Defaults to kahedu.edu.in |
| TURF_BIND_ADDRESS | Defaults to 127.0.0.1. Use the laptop's Wi-Fi address for a private LAN pilot. |
| TURF_PORT | Defaults to 8080 |

From this directory, run `mvn spring-boot:run`. Demo mode seeds student1, student2 and
admin at the configured domain using the same password as the app's demo configuration.
Outside demo mode, the Google and email verification provider routes report that the
providers are unconfigured, and registration and staff test login are disabled.

## Test

On Windows x64, run `mvn test`. The suite starts real PostgreSQL with test-only embedded binaries and a
Spring server on a random port. The concurrent test starts twenty separately authenticated
students against the same slot and checks for one 201, nineteen SLOT_TAKEN responses,
and one active database row.

If embedded PostgreSQL is unavailable on the host, set TURF_TEST_DB_URL,
TURF_TEST_DB_USER and TURF_TEST_DB_PASSWORD to an empty, disposable PostgreSQL database.
The test suite writes demo fixtures and clears booking and notification records in that database.

## REST contract

The paths below are relative to `/api`. JSON data field names match the app interface.
IDs passed as path parameters and optional list filters passed as query parameters replace
their corresponding arguments. Omit the body for parameterless actions. Send the login
token as `Authorization: Bearer <token>`. The REST guest and onboarding routes offer device
cookies. The Expo client keeps the returned guest session and its onboarding flag on the device.
Booking settings read and availability routes are public. All `/admin/**` routes
require staff authorization.

| Api method | HTTP route |
|---|---|
| loginWithGoogle | POST /auth/google |
| loginWithEmail | POST /auth/login |
| registerStudent | POST /auth/register |
| resendVerificationEmail | POST /auth/verification/resend |
| checkEmailVerification | POST /auth/verification/check |
| refreshStudentProfile | GET /auth/profile |
| updateStudentProfile | PATCH /auth/profile |
| loginWithTestAdmin | POST /auth/test-admin |
| createGuestSession | POST /auth/guest |
| getSession | GET /auth/session |
| logout | POST /auth/logout |
| currentUser | GET /auth/current-user |
| getOnboardingSeen | GET /preferences/onboarding |
| setOnboardingSeen | PUT /preferences/onboarding |
| clearOnboardingSeen | DELETE /preferences/onboarding |
| getTurfs | GET /turfs |
| getTurf | GET /turfs/{id} |
| getBookingSettings | GET /booking-settings |
| getSlotsForTurf | GET /turfs/{id}/slots |
| getSlotsForTurfWeekday | GET /turfs/{id}/slots?weekday=0 |
| getBookedSlotIds | GET /turfs/{id}/booked-slot-ids?date=YYYY-MM-DD |
| getMyBookings | GET /bookings |
| getBooking | GET /bookings/{id} |
| createBooking | POST /bookings |
| cancelBooking | POST /bookings/{id}/cancel |
| createTurf | POST /admin/turfs |
| updateTurf | PATCH /admin/turfs/{id} |
| deleteTurf | DELETE /admin/turfs/{id} |
| setTurfEnabled | PUT /admin/turfs/{id}/enabled with { "enabled": true } |
| createSlot | POST /admin/slots |
| updateSlot | PATCH /admin/slots/{id} |
| deleteSlot | DELETE /admin/slots/{id} |
| getAllBookings | GET /admin/bookings |
| adminCreateBooking | POST /admin/bookings |
| adminCancelBooking | POST /admin/bookings/{id}/cancel with { "reason": "..." } |
| adminMoveBooking | POST /admin/bookings/{id}/move |
| getBlockedSlots | GET /admin/blocks, or GET /blocks for student/guest availability |
| createBlockedSlot | POST /admin/blocks |
| deleteBlockedSlot | DELETE /admin/blocks/{id} |
| getSettings | GET /admin/settings |
| updateSetting | PUT /admin/settings/{key} with { "value": 7 } |
| getStudents | GET /admin/students |
| blockStudent | POST /admin/students/{id}/block |
| unblockStudent | POST /admin/students/{id}/unblock |
| getStudentHistory | GET /admin/students/{id}/history |
| adminVerifyStudent | POST /admin/students/{id}/verify with { "note": "..." } |
| adminSetAcademicRecord | PUT /admin/students/{id}/academic-record |
| adminFlagStudent | POST /admin/students/{id}/flag with { "reason": "..." } |
| getAuditLog | GET /admin/audit-log?limit=10 |
| getNotifications | GET /notifications |
| markNotificationRead | POST /notifications/{id}/read |

Send `X-Turf-Rules-Agreed: true` with a student booking only after the student checks the
agreement. Student and admin booking creation support `Idempotency-Key`. Generate a
different key for a new booking attempt and reuse the same key and payload on a retry.
Keys are scoped to the signed-in actor and create route. Successful retries return the
original response, including its original booking status. Reusing a successful key with a
different payload returns 409 IDEMPOTENCY_KEY_REUSED.

A block affecting any confirmed bookings returns 409 BLOCK_CONFIRMATION_REQUIRED with
`affectedBookingIds`. Review those bookings and resubmit with the same block input plus
`confirmedBookingIds` containing the reviewed IDs. If the affected set changed, the new
set must be reviewed. The block, cancellations, notifications and audits are committed
together.

Errors include a stable `code` and a display `message`. Examples include FORBIDDEN (403),
EMAIL_UNVERIFIED (403), TURF_CLOSED (409), SLOT_UNAVAILABLE (409), SLOT_BLOCKED (409),
PAST_SLOT (409), OUTSIDE_BOOKING_WINDOW (409), BOOKING_CLOSED (409), DAILY_LIMIT (409),
SLOT_TAKEN (409), and RATE_LIMITED (429). The one-booking-per-day database constraint is
always active. The pilot accepts only 1 for the dailyLimit setting.

This pilot uses a database lock for compound writes across instances and unique active
booking claims in PostgreSQL. Profile signup and verification currently support demo
mode only. Process-local rate limits apply to logins and booking creation.
