# Audit & Progress Report — Karpagam Campus Turf

Updated: 28 November 2026  
Workspace: `D:\Tuff-main\Tuff-main`  
Application: `app/` (Expo SDK 58, React Native 0.88, TypeScript, Expo Router)  
Mode: local development only — no git init, commits or pushes  
Targets: Android first, iOS-compatible via the same Expo codebase

## Status legend

`NOT_STARTED | IN_PROGRESS | BLOCKED | DONE | VERIFIED`

- **DONE** — implemented and reachable in the app.
- **VERIFIED** — implemented *and* confirmed by an automated check that was actually run (typecheck, test suite, bundle/export).
- **BLOCKED** — cannot progress without a decision, credential or external system.

## Current phase progress

| Phase / step | Status | Verification | Notes |
|---|---|---|---|
| Documentation and policy baseline | VERIFIED | `AGENTS.md`, `POLICIES.md`, `README.md`, this file, `PROJECT_REPORT.md`, `TODO.md` re-read and synchronised on 28 Nov 2026 | Every stale claim found in the previous revision has been removed (test count, guest policy, folder list, login domain) |
| Expo scaffold, Router, `api.ts` interface, MockApi skeleton | VERIFIED | `npm run typecheck` exits 0 | SDK 58.1.0, Expo Router 58.0.33, `expo-router/entry` |
| Domain model, seed data, `rules.ts`, AsyncStorage persistence | VERIFIED | `npm test` → 76 passed / 0 failed (27 rules, 7 MockApi, 7 booking, 12 registration, 23 academic) | 3 turfs, 6 fixed PM slots, IST-only time handling |
| Auth: college-domain login, registration, verification, guest, admin sign-in | VERIFIED (typecheck) / IN_PROGRESS (device) | `npm test` covers registration validation and login paths in local mode | Firebase mode is unverified — no credentials in this workspace |
| Student flow: opener → login → home → turf → sport/date/slot → review → confirmed QR → bookings → details/cancel → profile → notifications | IN_PROGRESS | Typecheck + tests pass; the universal opener was rendered and inspected on web | Android/iOS device QA still outstanding |
| Admin flow: dashboard, turfs, bookings, blocks, settings, students, QR scan, audit | IN_PROGRESS | Routes and MockApi operations exist; typecheck passes | Booking move/create and settings editing exist in the API only (no screen yet) |
| Universal opener redesign (Stitch `stitch_universal_opener`) | VERIFIED (layout) | Typecheck + 76 tests pass; screen rendered in a browser at 390 × 844 and adjusted from the render | Uses the real campus photo, not the Stitch stock image |
| Native splash config + animated launch + 3-slide onboarding | NOT_STARTED | — | Planned earlier; not approved, so no files were created. `app.json` still has no splash plugin and `expo-splash-screen`, `expo-linear-gradient`, `expo-haptics` are not installed |
| Android QA device pass, EAS builds, signing, store release | NOT_STARTED | — | Needs Phase 2 backend and release credentials |

## Implemented audit findings

### Architecture

- Screens read and write data **only** through `src/services/api.ts`. `src/services/storage.ts` and `src/services/mockApi.ts` are the only files that touch AsyncStorage; `firebase.ts` is the only file that touches Firebase.
- `SessionProvider` (`src/auth/session.tsx`) is the single auth source for the whole app; there is no second provider and no screen reads the session storage key directly.
- Session states are explicit and exhaustive: `loading | unauthenticated | guest | authenticated | error`. Pre-dashboard screens must not route while `loading`.
- MockApi mutations are serialised through a `SerialQueue`, so two taps or two near-simultaneous writes cannot create two bookings for the same student/day or turf/date/slot.
- `storage.get()` is defensive: corrupt or partially written values are treated as absent instead of crashing a screen, and each key carries the `kahe_turf_v1` prefix so a schema change can be handled once.

### Authentication and accounts

- College-domain login validates `@<ALLOWED_EMAIL_DOMAIN>` (default `kahedu.edu.in`) before any lookup; a wrong domain gets "Please sign in with your college email."
- Local mode (no Firebase values): any **non-empty** password is accepted for a seeded email. This is a Phase 1 convenience and is stated as such in the docs and in the verification screen copy — it is not password verification.
- `loginWithGoogle()` throws an explicit "not configured" error. The previous Phase-1 behaviour (silently signing in as the first seeded student) was an authentication bypass and has been removed.
- Seed accounts: `student1@kahedu.edu.in`, `student2@kahedu.edu.in` (students) and `admin@kahedu.edu.in` (admin). Seeded student profiles are backfilled with roll number, department, programme, admission year and derived year/semester.
- Guest browsing: "Explore as Guest" creates a typed guest session with no Firebase call, no network and no user record. Guests may read turfs, photos, sports, amenities, dates and slot availability; booking, cancelling, booking history, notifications and every admin route are refused at the MockApi layer, not only hidden in the UI. Guests never receive a `student` or `admin` role, and Profile shows a dedicated guest panel with "Sign in".
- Registration is a 4-step flow (personal → academic → password → review) with domain, roll-number and password rules; an unreadable roll number is accepted and flagged for admin verification rather than guessed.

### Booking domain

- Booking is FREE. There is no payment, checkout, price or receipt code anywhere in the app.
- Six fixed slots, all PM IST: 15:30–16:30, 16:45–17:45, 18:00–19:00, 19:15–20:15, 20:30–21:30, 21:45–22:45. Each booking stores a snapshot of its slot start/end, so later slot edits never rewrite history.
- Rules enforced in `src/rules.ts` and re-checked in MockApi: one active booking per student per day; one active booking per turf/date/slot; past slot; 15-minute booking close before start; 7-day booking window; blocked slot/date; disabled or closed turf (open days); 2-hour cancellation cutoff; blocked/suspended students.
- Date handling is Asia/Kolkata only. Weekday and year resolution was corrected so "today", "next 7 days", weekday open days and academic-year boundaries come from IST, never from the phone's clock or locale.
- "Today" is derived from a single IST helper in `src/utils/date.ts`, used by slots, booking creation, cancellation, the admin dashboard and the audit log.
- Cancellation frees the slot immediately and is refused after the cutoff with a clear message; admin cancellation takes a required reason.

### Admin surface

- Guarded routes under `app/(admin)/`: dashboard, bookings (filters by date, status, turf and sport), booking detail (mark checked-in, cancel with reason), turfs (enable/disable, edit metadata), availability (block slots/dates), students (search/filter, block with reason and end date, unblock, verify roll number, flag, correct academic record, booking history, no-show count), settings (read-only rules, recent admin activity, admin profile, log out) and QR scanner (Expo Camera).
- Every admin mutation writes an audit entry: actor, action, target, old value, new value, reason, timestamp. Audit entries cannot be edited or deleted from the app; the settings screen shows the 10 newest, read-only.
- Admin is checked in MockApi on every admin call. This is convenient for Phase 1 and explicitly **not** security — Phase 2 must enforce the role server-side on every endpoint.

### Offline, empty and error states

- Shared `LoadingState`, `EmptyState`, `ErrorState` and retry affordances are used across student and admin routes; the QR confirmation screen re-reads the booking rather than trusting route params.

### Assets and design

- Strict two-colour system from `src/theme.ts`: deep green `#075B35` and pure white `#FFFFFF`, plus green/white opacity steps. No blue, amber, red or other accent hue appears in the UI; semantic states are separated by tint depth, weight and icon.
- Every colour, spacing, radius, type size and motion duration used by a screen comes from `theme.ts`.
- Real assets only. `app/assets/` holds `login-bg.png` (campus turf with the ball on the line — used by the opener and the login sheet), `kahe-logo.png` (brand mark), Expo icon/adaptive-icon files, `turf1/01–04.png`, `turf-a.jpg`, `turf-b.jpg`, `turf-c.jpg` and larger originals. Nothing in the app is generated or downloaded at runtime.
- The universal opener (`app/(auth)/splash.tsx`) now follows the supplied Stitch reference `stitch_universal_opener/code.html`: white "KAHE TURF" pill with a green football badge, dark "CAMPUS SPORTS" pill, full-bleed turf photo, smooth top/bottom scrims built from compounding bands (no gradient dependency), "KAHE SPORTS ARENA" eyebrow, "CAMPUS TURF BOOKING" display headline, the Stitch subtitle, a white 56 px "GET STARTED →" pill and the "3 Turfs • Live Slots • Instant QR" footer line. Entrance animation and the signed-in redirect are unchanged.
- Deviation from the reference: the Stitch HTML uses a remote stock photo. Project rules forbid generating or sourcing images, so the existing campus photo is used instead. The composition matches (ball on the line at the bottom); the sky is blue rather than muted green.
- `AuthBackdrop` photographs are now explicitly `width/height: 100%` inside their fill container. This fixed a real web bug where `Animated.Image` sized itself to the bitmap's intrinsic pixels (941 × 1672) instead of the screen; native behaviour is unchanged.

## Verification record

Run from `D:\Tuff-main\Tuff-main\app`:

```powershell
npm run typecheck
npm test
```

Results at the latest run (28 November 2026):

- TypeScript: **passed** (`tsc --noEmit`, exit 0).
- Automated tests: **76 passed, 0 failed** — `src/academic/standing.test.ts` (23), `src/rules.test.ts` (27), `src/services/registration.test.ts` (12), `src/mockApi.test.ts` (7), `src/services/booking.test.ts` (7).
- Earlier bundle check (same codebase generation): `npx expo export --platform android` completed, producing a bundle.
- The universal opener was rendered in a browser at 390 × 844 (temporary `"web"` entry in `platforms`, reverted immediately afterwards) and inspected; the screenshot confirmed layout, scrim smoothness and the photo framing.

Not run, therefore not claimed:

- `npx expo-doctor` after the latest dependency state.
- Any Android or iOS device/emulator pass: animation smoothness, keyboard behaviour, camera scanner, haptics.
- Firebase sign-in, Google sign-in, password reset by email.
- `npx expo export --platform android` on the exact current commit of files.

## Open blockers and decisions

1. **Firebase project + credentials.** No `EXPO_PUBLIC_FIREBASE_*` values exist in this workspace, so real authentication, email verification and password reset are untestable. Until then, local mode does not verify passwords.
2. **Confirmed college email domain.** Default is `kahedu.edu.in`; the college must confirm it (and whether sign-in is Google or Microsoft) before release.
3. **Phase 2 backend.** Data is device-local. Slot uniqueness, one-booking-per-day and role checks are only as strong as this device. The Spring Boot + Postgres + JWT plan has not been started (`/server` does not exist yet).
4. **Server-side hardening.** Rate limiting, authoritative clock, admin-role enforcement per endpoint and DB constraints do not exist yet.
5. **Admin UI gaps.** `adminCreateBooking`, `adminMoveBooking`, `createSlot`, `deleteSlot`, `deleteTurf` and `updateSetting` exist in the API but have no screen. Settings rules are read-only in the UI; slot templates and booking rules therefore cannot be edited on-device yet.
6. **No native splash or launch animation.** Planned earlier (animated 2.4 s splash, 3-slide onboarding, `onboardingSeen` persistence, dev-only reset) — not approved/started, so `app.json` has no `expo-splash-screen` plugin and no custom splash assets are configured.
7. **Asset gaps.** No white/green standalone logo files were supplied, so the opener uses an icon badge rather than the wordmark. Turf 2 and Turf 3 use the supplied `turf-b.jpg` / `turf-c.jpg`; final approved photography is still pending.
8. **Account deletion and store policy.** Privacy, Terms, Help and About sheets exist in Profile; account deletion, a public privacy URL and store metadata do not.
9. **No repository.** `git rev-parse` fails in both the workspace root and `app/`. Nothing in this project is committed anywhere; all work exists on disk only.
10. **Push notifications.** Not configured; the 1-hour reminder needs the backend.

## Next approved work

`docs/TODO.md` is the active queue. In order: Firebase configuration and Phase 2 backend design, admin settings/slot editing plus move/create booking screens, then Android device QA and release preparation.

## Documentation sync log

- **28 Nov 2026** — Full sync: test count corrected from 33 to 76, guest browsing documented as an implemented feature (it was previously described as out of scope), test-account domain corrected from `karpagam.edu.in` to `kahedu.edu.in`, `src/components` removed from the folder layout (it does not exist), the opener redesign and the `AuthBackdrop` sizing fix recorded, admin UI gaps listed explicitly, and blockers re-stated with what is genuinely unverified.
- **27 Nov 2026** — Report, audit and TODO consolidated after the student/admin surface and the academic-profile work landed.
