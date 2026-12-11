# Kahe Turf pilot server

Spring Boot REST API for the pilot app. PostgreSQL stores sessions, bookings, schedules,
idempotency responses, audit entries and notifications. The pilot app uses this API when
`EXPO_PUBLIC_API_BASE_URL` is set and mock mode is off. See the pilot app README for client setup.

## Run locally

Use Java 21, Maven and a PostgreSQL database dedicated to the pilot. Create the database
and its login role before starting Spring Boot. Flyway creates the schema at startup.
No secret or machine value is stored in the source. Copy `.env.example` to an untracked
`.env` in this folder, or set the same names in your shell.

| Variable | Example / purpose |
|---|---|
| DB_URL | jdbc:postgresql://127.0.0.1:5432/kahe_turf |
| DB_USER | PostgreSQL login role |
| DB_PASSWORD | PostgreSQL login password |
| JWT_SECRET | Random secret of at least 32 bytes. Required: the server refuses to start without it. |
| DEMO_MODE | true for a private pilot with seeded demo accounts and simulated verification. Defaults to false. |
| DEMO_PASSWORD | Password for the three demo accounts. Only used when DEMO_MODE=true. No password is written in the code. |
| PASSWORD_BCRYPT_STRENGTH | BCrypt cost for every password hash. 12 by default. Allowed: 10 to 16. |
| SESSION_TTL_DAYS | Lifetime of a login. 30 by default. Allowed: 1 to 365. |
| MAX_SESSIONS | Open sessions kept per user. 5 by default. Allowed: 1 to 50. The oldest login is revoked when the limit is reached. |
| REQUIRE_VERIFIED_STUDENT | true (default) keeps the "verify your college email before booking" rule; false lets unverified students book until email delivery exists. No code change needed. |
| SESSION_CLEANUP_MS | Expired-session sweep interval. 3600000 ms (one hour) by default. |
| SESSION_CLEANUP_INITIAL_MS | Delay before the first sweep. 60000 ms by default. |
| SERVER_ADDRESS | Defaults to 127.0.0.1. Use the laptop's Wi-Fi address for a private LAN pilot. |
| SERVER_PORT | Defaults to 8080 |
| ALLOWED_EMAIL_DOMAIN | Defaults to kahedu.edu.in |
| ALLOWED_ORIGINS | Comma-separated browser origins. Empty blocks every cross-origin browser call. The app sends no Origin header. |
| SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD | Reserved for email delivery. Not used yet. |
| SSL_ENABLED, SSL_KEYSTORE_PATH, SSL_KEYSTORE_PASSWORD, SSL_KEYSTORE_ALIAS, HTTPS_REDIRECT, HTTP_PORT | Prod profile TLS. See below. |

A missing `JWT_SECRET`, a value shorter than 32 bytes, and a known default or
placeholder value all stop the server before it opens a database connection.

### Passwords

Passwords are hashed with BCrypt and are never stored or returned in plain text. The cost
is 12 by default and set by `PASSWORD_BCRYPT_STRENGTH` (10 to 16). A hash is 60 characters
and lives in `turf_record.body` (a `text` column, so it is never cut short); migration
`V2__password_hash.sql` guards that length and no second password column exists. Login
uses `BCryptPasswordEncoder.matches` and gives the same answer for an unknown email and a
wrong password. A stored plain-text value from an older build is hashed once at startup.

Policy for every new password: at least 10 characters, at least one letter and one number,
not a common password, and no part of the student's email or name.

### Demo accounts

Demo accounts are created only when `DEMO_MODE=true` and `DEMO_PASSWORD` is set. No password
is written in the Java code. The pilot test login is `student1@kahedu.edu.in`,
`student2@kahedu.edu.in` and `admin@kahedu.edu.in`, each with the value of `DEMO_PASSWORD`.

### Sessions

A successful login returns a signed JWT with only the user ID, the role and a session ID,
valid for `SESSION_TTL_DAYS` (30 by default). No password, email, name or other personal
data is in the token. There are no refresh tokens.

Each login also writes a session row in PostgreSQL with the session ID, user ID, created
time, last seen time, device label (`X-Device-Label` header, default "Unknown device"), a
revoked flag and an expiry time. On every protected request the server checks the
signature, the expiry, the session row and the revoked flag, then loads the role and the
status from the user record. A blocked or demoted account loses access on its next request.

`POST /auth/logout` revokes one session. `POST /auth/logout-all` revokes every session of
the user. An admin block also revokes every session of that student.

A user keeps at most `MAX_SESSIONS` open sessions (5 by default, 1 to 50). When a new
login would exceed the limit, the oldest session is revoked first, so signing in on a
shared campus device always succeeds. `POST /auth/password` with `currentPassword` and
`newPassword` changes the password and revokes every session, including the current one.
The same revoke call is the single place a future password-reset flow must use, so a new
password can never leave an old device signed in.

A scheduled sweep (`SessionMaintenance`, every hour by default) deletes session rows whose
expiry has passed. A revoked row is kept until its original expiry, so a revoked token is
still refused by the revoked flag rather than by a missing row. An expired, revoked, or
unknown token gets `401 INVALID_SESSION`.

### Profiles

`dev` is the default profile: readable error bodies, debug logging, health and info
actuator endpoints. `prod` hides stack traces, never includes exception or binding
details, exposes only the health check, and turns demo mode off by default.

```powershell
mvn spring-boot:run                                   # dev
mvn spring-boot:run -Dspring-boot.run.profiles=prod   # prod
```

### HTTPS (prod profile only)

HTTPS is **not active**. It becomes active only after a real certificate exists:
set `SSL_ENABLED=true`, `SSL_KEYSTORE_PATH` to a PKCS12 file, `SSL_KEYSTORE_PASSWORD`,
optionally `SSL_KEYSTORE_ALIAS`, and `SERVER_PORT` to the TLS port. Set
`HTTPS_REDIRECT=true` only together with `SSL_ENABLED=true`; the server refuses a
redirect without a keystore because it would loop.

## Startup checks

On this laptop Maven is at `.tools\apache-maven-3.9.11\bin\mvn.cmd` when it is not on
the path. The server refuses to start when `JWT_SECRET` is missing or weak. In demo mode
it seeds `student1`, `student2` and `admin` at `ALLOWED_EMAIL_DOMAIN` with
`DEMO_PASSWORD`. Outside demo mode the Google and email verification routes answer 503,
and registration and staff test sign-in are disabled.

## Connection pool

Spring Boot includes HikariCP; the server adds no second pool. One connection is
borrowed for one short database action and returned at once, so the pool is sized by
concurrency, never by the number of students.

| Setting | Default | Plain meaning |
|---|---|---|
| pool-name | kahe-turf-pool | The name of the pool in the logs. |
| maximum-pool-size | 40 | The most open connections at one time. |
| minimum-idle | 10 | Idle connections the pool keeps ready. |
| connection-timeout | 30000 ms | How long a request waits for a free connection before it fails. |
| idle-timeout | 600000 ms | An idle connection closes after 10 minutes. |
| max-lifetime | 1800000 ms | A connection is replaced after 30 minutes, so old ones never live forever. |
| leak-detection-threshold | 60000 ms | A connection held longer than 1 minute logs a WARN with a stack trace. |
| turf.pool.log-interval-ms | 300000 ms | One pool statistics line every 5 minutes. |

Override any of them with `POOL_MAX_SIZE`, `POOL_MIN_IDLE`, `POOL_CONNECTION_TIMEOUT_MS`,
`POOL_IDLE_TIMEOUT_MS`, `POOL_MAX_LIFETIME_MS`, `POOL_LEAK_DETECTION_MS`,
`POOL_LOG_INTERVAL_MS` and `POOL_NAME`.

### Check PostgreSQL max_connections

```powershell
psql -U postgres -c "show max_connections;"
```

Required: `POOL_MAX_SIZE` x number of server instances + a reserve of about 10
(for admin sessions, `pg_dump` and monitoring) must stay below `max_connections`.
With one instance and 40 connections a default of 100 is enough. If the value is
below 50, raise it in `postgresql.conf` (for example 200) and restart PostgreSQL.
Never raise `POOL_MAX_SIZE` to match the student count.

The pool logs `DB pool kahe-turf-pool: total=... active=... idle=... waiting=...`
every five minutes. A leak warning appears at WARN level with a stack trace and
no user data.

## Test

On Windows x64, run `mvn test`. The suite starts real PostgreSQL with test-only embedded binaries and a
Spring server on a random port. The classes below run (61 tests at the time of writing):

| Test class | What it proves |
|---|---|
| `TurfApiIntegrationTest` | booking rules, 20 concurrent students on one slot (one 201, nineteen SLOT_TAKEN, one row), idempotency, a 403 sweep for students on `/api/admin/**` |
| `AuthorizationTask8Test` | the endpoint-by-role table in "Authorization" below: public reads without a token, 401 without a token, student vs staff roles both ways, a tampered, forged, revoked and expired token, another student's booking and notification IDs, a body that names another student, and a blocked account losing access at once |
| `SqlInjectionTest` | SQL payloads in login, registration, booking and admin search stay plain text and never reach the database as code |
| `PasswordApiTest` | the table holds a `$2a$12$` hash, no response carries a hash, wrong email and wrong password give one answer, policy rejects weak passwords, the database rejects an overlong hash |
| `PasswordPolicyTest` | the password rules |
| `ProdProfileTest` | the prod profile hides errors and exposes only `/actuator/health` |
| `PoolBehaviourTest` | pool settings, 100 concurrent reads, recovery after a database restart |
| `JwtSecretCheckTest` | startup refusal for a missing, short, default or placeholder secret |
| `SessionTask7Test` | a 30-day token with only identity, role and session ID; one session row per login; logout, logout-all and block revoke at once; logout leaves another user untouched; a demoted or blocked user loses access; a tampered, missing or expired token is refused; only five sessions stay open per user; the expiry sweep deletes expired rows and keeps live ones; a password change revokes every session and a wrong current password does not |

If embedded PostgreSQL is unavailable on the host, set TURF_TEST_DB_URL,
TURF_TEST_DB_USER and TURF_TEST_DB_PASSWORD to an empty, disposable PostgreSQL database.
The test suite writes demo fixtures and clears booking and notification records in that database.

## Security status

What is implemented and checked:

| Area | State |
|---|---|
| Authorization | Spring Security `SecurityFilterChain`, deny by default: an unlisted route is refused. Roles come from the database row on every request. The old `AdminAccess` interceptor is retired; `Accounts.require` still runs in the controllers as a second gate that also enforces the verification rule |
| Ownership | booking, notification and profile reads only ever use the user ID from the session row. Another student's booking or notification answers 404, the same as a missing record, so IDs reveal nothing |
| Password hashing | BCrypt cost 12, checked in tests |
| Password policy | active on registration: 10 characters, letter, digit, common list, no email or name |
| Login answer | one generic 401 for a wrong email and a wrong password |
| Session | 30-day signed JWT plus a session row checked on every request; logout, logout-all, password change and block revoke at once; at most 5 open sessions per user; expired rows swept hourly |
| SQL | all statements use bound parameters; the payload test passes |
| Secrets | environment only; a weak or missing `JWT_SECRET` stops the server |
| Prod errors | no stack trace, no exception detail, health check only |
| Connection pool | HikariCP settings checked, recovery after a database restart checked |

Not active yet, and not claimed:

- **HTTPS** — no certificate is installed. The prod TLS code exists but is off
  (`SSL_ENABLED=false`).
- **Email delivery** — `SMTP_*` is reserved; the verification routes answer 503.
- **Rate limits** — in memory and per process (`RequestLimits`), so they reset on restart
  and are not shared between instances.
- **Login delay** — there is no growing delay after failed attempts yet.
- **Roster check** — no student list is loaded, so registration checks the email domain only.
- **Password reset and app change-password screen** — `POST /auth/password` exists and
  revokes every session, but the app has no change-password or reset screen yet. A future
  reset flow must call the same `Accounts.endSessionsAfterPasswordWrite` hook.
- **HTTPS guarantee for the token** — over plain HTTP on a LAN pilot the token travels
  unencrypted; keep the pilot on a trusted private network until a certificate exists.

## Authorization

One rule set lives in `SecurityConfig`. The app is a bearer-token client, so there is no
form login, no HTTP Basic, no CSRF and no server-side HTTP session. The bearer filter maps
a valid token to `ROLE_STUDENT` or `ROLE_ADMIN`; the role and the blocked flag are read
from the database on every request, so a demoted or paused account loses access at once,
even with a token that still verifies.

Deny by default: a route that is not listed below is refused with 401 (no token) or
403 (token, wrong role), and both bodies keep the `{code, message}` shape the app reads.
A token that is expired, forged, revoked, or belongs to a paused account answers
401 `INVALID_SESSION` on protected routes; the public catalogue keeps working for a device
that still holds a stale token.

Roles: **public** = no token needed, **account** = any signed-in user, **student**,
**admin**. The ID of the acting user always comes from the session row, never from the
request body or a query parameter.

| Route | Method(s) | Role | Notes |
|---|---|---|---|
| `/api/auth/login`, `/api/auth/test-admin`, `/api/auth/register` | POST | public | the only public writes |
| `/api/auth/guest`, `/api/auth/logout` | POST | public | guest cookie, sign-out |
| `/api/auth/session`, `/api/auth/current-user` | GET | public | answer safely without a token |
| `/api/turfs`, `/api/turfs/**`, `/api/booking-settings`, `/api/blocks` | GET | public | read-only catalogue |
| `/api/preferences/**` | GET/PUT/DELETE | public | device cookies, not accounts |
| `/actuator/**`, `/error` | any | public | Spring Boot exposure list still applies |
| `/api/auth/profile`, `/api/auth/password`, `/api/auth/logout-all`, `/api/auth/verification/**` | GET/PATCH/POST | account | student and admin both allowed |
| `/api/bookings`, `/api/bookings/**` | GET | student | own records only; another student's ID gives 404 |
| `/api/bookings`, `/api/bookings/{id}/cancel` | POST | student | unverified student gets 403 `EMAIL_UNVERIFIED` unless `REQUIRE_VERIFIED_STUDENT=false` |
| `/api/notifications`, `/api/notifications/{id}/read` | GET/POST | student | own records only |
| `/api/admin/**` | any | admin | every method, every sub-path |

Anything else — a new endpoint, a typo, an unlisted method — is denied. A new endpoint
must be added to `SecurityConfig` explicitly; that is the point.

What is **not** claimed: the app-level route gate only improves the experience. The
server is the real protection, and `AuthorizationTask8Test` proves each row of the table
above against a running server. Rate limits remain in memory per process (see above).

## How data is stored

Users, turfs, slots, bookings, settings, blocks, audit rows and notifications are JSON
documents in `turf_record (kind, id, body)`. There is no JPA layer, and every query in
`Store` uses `?` placeholders. One booking per student per day and one booking per slot are
enforced by unique constraints on `active_booking`. A password hash is 60 characters inside
the user JSON (`V2__password_hash.sql`).

## REST contract

The paths below are relative to `/api`. JSON data field names match the app interface.
IDs passed as path parameters and optional list filters passed as query parameters replace
their corresponding arguments. Omit the body for parameterless actions.

`POST /auth/login` signs in a student or an admin with email and password; the role always
comes from the database record, never from the request. `POST /auth/test-admin` is the
demo-only staff test sign-in and answers 503 outside demo mode. No public route creates an
admin account. Send the login token as `Authorization: Bearer <token>`. The REST guest and onboarding routes offer device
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
| logoutAll | POST /auth/logout-all |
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
