# Karpagam Campus Turf — Project Report

Updated: 28 November 2026  
Workspace: `D:\Tuff-main\Tuff-main`  
Application: `app/`  
Platforms: Android first; iOS-compatible through the same Expo project

## Executive status

`app/` is a Phase 1 prototype: a complete student booking journey and a working staff surface on top of a device-local MockApi, behind one API interface. TypeScript passes and 76 automated tests pass. The UI follows the supplied green/white Karpagam references and the newest Stitch opener (`stitch_universal_opener`), and uses only the real supplied imagery.

It is **not production-ready**. Three things stand between this and a release:

1. No Firebase project values, so authentication is local-only and does not verify passwords.
2. No shared backend, so bookings are per-device and uniqueness is enforced only on that device.
3. No device QA, signing or store configuration.

## What the app is

Karpagam Academy of Higher Education students book a free one-hour slot on one of three campus football turfs, one booking per student per day. Admins manage turfs, slots, availability, bookings, students and gate check-in. Booking is free: there is no payment, price, checkout or receipt anywhere in the product.

## Product surface

### Pre-dashboard (auth) flow

Get Started → Login → (Create an Account → 4-step onboarding → Email Verification) → Dashboard. An authenticated student goes straight to the Dashboard; an unverified account is held on Email Verification; an admin lands on the admin dashboard.

- **Universal opener** (`app/(auth)/splash.tsx`) — rebuilt on 28 Nov 2026 from the Stitch reference: full-bleed campus turf photo, white "KAHE TURF" brand pill with a green football badge, dark "CAMPUS SPORTS" pill, a smooth top and bottom scrim, "KAHE SPORTS ARENA" eyebrow, "CAMPUS TURF BOOKING" headline, the subtitle, a white 56 px "GET STARTED →" pill and a "3 Turfs • Live Slots • Instant QR" footer.
  - Photo motion, header, copy and CTA animate in sequence with the native driver; the whole entrance is skipped when reduced motion is on.
  - A signed-in user is redirected from here to the Dashboard/admin area, so the opener is never a dead end for an existing session.
  - Scrims are built from 28 compounding translucent bands instead of a gradient dependency; a green veil unifies the photo with the two-colour system.
- **Login** — campus photo sheet with the brand, college-email validation against the configured domain, password field with visibility toggle, inline field errors, "Forgot Password?", Create an Account, a development staff sign-in and "Explore as Guest".
- **Registration** — personal information → academic information (department, degree type, programme, admission year, calendar-suggested year/semester, read-only graduation year) → password with strength meter → review and create. Roll numbers are parsed as `YY + programme code + serial`; an unreadable or unknown code is accepted and flagged for admin verification instead of being guessed.
- **Email verification** — states clearly when verification is simulated (local mode) versus a real Firebase email.
- **Design kit** (`src/ui/auth/`) — `AuthBackdrop`, `AuthScreen`, `AuthField`, `Stepper`, `SuccessOverlay`, `KaheLoader`, `BrandMark`, `GuestPrompt`. Route transitions are declared in `app/(auth)/_layout.tsx`; dashboard routes are untouched by the auth redesign.

### Student surface

- Tabs: Home, My Bookings, Notifications, Profile.
- Turf details with photo, sports, amenities, open days and availability CTA.
- Booking: sport → date → slot → review (with the turf-rules agreement) → confirmation with a QR pass.
- Booking details with cancellation, the cutoff explained, and the status timeline.
- Profile with roll number, programme, academic standing, verification state, Help, Privacy, Terms, About, and a guest panel when browsing as a guest.
- Guest mode is read-only: turfs, photos, sports, amenities, dates and slot availability. Booking, history, notifications and admin routes are refused at the service layer.

### Admin surface

Guarded routes under `app/(admin)/`, reachable only with an admin session:

| Screen | What it does |
|---|---|
| Dashboard | Today's counts, quick actions, next bookings |
| Bookings | Filters by date, status, turf and sport; opens booking detail |
| Booking detail | Mark checked in, cancel with a required reason |
| Turfs | List, enable/disable, edit metadata |
| Availability | Block slot/date ranges with a reason |
| Students | Search/filter, block with reason and end date, unblock, verify roll number, flag, correct the academic record, see booking history and no-show count |
| Settings | Read-only booking rules, recent admin activity (10 newest audit entries), admin profile, log out |
| Scanner | Expo Camera QR check-in through `scanQr` |

Every admin mutation writes an audit entry (actor, action, target, old value, new value, reason, timestamp). Audit entries cannot be edited or deleted from the app.

## Domain and rules

- Three turfs, six fixed PM slots (15:30–16:30, 16:45–17:45, 18:00–19:00, 19:15–20:15, 20:30–21:30, 21:45–22:45), Asia/Kolkata only.
- Each booking stores a snapshot of its slot start/end; later slot edits never rewrite history.
- Enforced in `src/rules.ts` and re-checked in MockApi: one active booking per student per day, one active booking per turf/date/slot, no past slots, 15-minute booking close, 7-day window, blocked slots/dates, disabled turfs and closed weekdays, 2-hour cancellation cutoff, blocked/suspended students.
- MockApi serialises mutations through a `SerialQueue`, so rapid taps cannot produce two bookings.
- Weekday and academic-year resolution uses IST, not the device clock or locale.
- Academic year and semester are derived from a permanent admission year plus the calendar in `src/academic/catalogue.ts` / `standing.ts`; the stored suggestion is advisory and admin-correctable.

## Architecture

```
app/
  app/                Expo Router routes
    (auth)/           opener, login, register, verify-email, forgot-password
    (tabs)/           home, bookings, notifications, profile
    (admin)/          dashboard, bookings, booking detail, turfs, edit-turf,
                      availability, students, settings, scanner
    booking/          slot-picker, summary, [id] details, confirmed/[id]
    turf/[id]         turf details
    profile/edit      profile edit
    index.tsx         entry redirect
  src/
    auth/session.tsx  SessionProvider (loading | unauthenticated | guest |
                      authenticated | error)
    services/api.ts   the only data boundary for screens
    services/mockApi.ts  Phase 1 implementation (rules + storage, SerialQueue)
    services/storage.ts  AsyncStorage wrapper, defensive reads, kahe_turf_v1 keys
    services/firebase.ts centralized Firebase Auth helpers
    rules.ts          all booking/eligibility rules (pure, IST)
    config.ts         API_BASE_URL, ALLOWED_EMAIL_DOMAIN, defaults, TEST_ACCOUNTS
    academic/         provisional catalogue + academic standing derivation
    ui/               shared components; ui/auth/ pre-dashboard kit
    utils/date.ts     Asia/Kolkata helpers
    types/            User, Turf, SlotTemplate, Booking, Settings, BlockedSlot,
                      AuditLog, Notification
```

Guardrails: screens never touch storage, Firebase or HTTP directly; Phase 2 replaces `mockApi.ts` (and adds an HTTP client) behind the same `api.ts` interface, with no screen changes.

## Verification

Run from `D:\Tuff-main\Tuff-main\app`:

```powershell
npm run typecheck
npm test
npm start
```

Latest results (28 November 2026):

- `npm run typecheck` — exit 0.
- `npm test` — **76 passed, 0 failed** (academic standing 23, rules 27, registration 12, MockApi 7, booking 7).
- Opener layout inspected in a browser at 390 × 844 after a temporary `"web"` platform entry, which was reverted.

Earlier in this codebase generation: `npx expo export --platform android` produced a bundle, and the student/admin flow was exercised in local mode.

Not verified anywhere yet: device animation smoothness, the camera scanner, keyboard/safe-area behaviour on real phones, Firebase authentication, push notifications, `npx expo-doctor` on the current dependency set.

## Configuration required before real auth

Create `app/.env` (never committed) with:

```env
EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=
EXPO_PUBLIC_ALLOWED_EMAIL_DOMAIN=kahedu.edu.in
```

Enable Email/Password in Firebase and create verified college accounts. Without these values the app stays in local mode: seeded test accounts accept any non-empty password and verification email is simulated.

## Phase 1 test accounts (local mode)

| Email | Role | Name / ID |
|---|---|---|
| `student1@kahedu.edu.in` | student | Arjun Karthik · KA21CS001 |
| `student2@kahedu.edu.in` | student | Priya M. · KA21CS002 |
| `admin@kahedu.edu.in` | admin | Sports Office Admin · STAFF001 |

Any non-empty password works in local mode (suggested: `Turf2026pass`). A made-up address fails with "No account found for this email"; registration creates a real local profile instead.

## Production gaps

- Replace MockApi with the Phase 2 backend and enforce every rule server-side plus in database constraints.
- Make Firebase auth state authoritative for persistence, expiry, offline and restart behaviour.
- Admin screens for moving/creating bookings, editing settings, slots, turfs' open days and deleting turfs (API exists, UI does not).
- Rate limiting, authoritative clock, account deletion, public privacy policy, audit export.
- Push notifications and the 1-hour reminder.
- Final Turf 2/Turf 3 photography, approved app icon, native splash configuration, EAS build profiles, signing and store metadata.
- Android and iOS device QA, then internal testing tracks.
