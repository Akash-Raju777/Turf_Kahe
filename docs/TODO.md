# Karpagam Campus Turf — Current TODO

Updated: 28 November 2026. Completed work is intentionally omitted; see
[docs/AUDIT_PROGRESS.md](AUDIT_PROGRESS.md) for what is already built and verified.

Priority order is the order we intend to build in. Each item names what "done" means.

## P0 — required before production

- [ ] **Firebase project and values.** Create the project, enable Email/Password, add all
      `EXPO_PUBLIC_FIREBASE_*` values to `app/.env` (never committed). Done when a real
      account signs in and a wrong password is rejected.
- [ ] **Confirm the college email domain and provider.** `ALLOWED_EMAIL_DOMAIN` defaults to
      `kahedu.edu.in`; confirm the real domain and whether sign-in is Google or Microsoft.
      Done when `src/config.ts` holds the confirmed value and the login copy matches.
- [ ] **Make Firebase auth state authoritative.** Persistence, logout, token expiry, offline
      start and app restart must all follow Firebase, not the local session record.
- [ ] **Connect the Phase 2 backend.** Create `/server` (Java 21 Spring Boot + Postgres +
      Flyway + JWT) and an HTTP client behind `src/services/api.ts`. Done when screens run
      unchanged against it.
- [ ] **Enforce every rule server-side and in the database.** Unique active booking per
      student/day and per turf/date/slot, role checks on every admin endpoint, booking window,
      cancellation cutoff, blocked dates, turf status, rate limiting and an authoritative
      Asia/Kolkata clock. Done when the app cannot bypass any rule even if modified.
- [ ] **Android device smoke test.** Login, guest, booking, cancellation, QR display, QR scan,
      admin check-in, notification list, keyboard and safe areas on a real phone. Done when
      each is recorded as passing on a named device and Android version.

## P1 — finish the Phase 1 product surface

### Admin screens for capabilities that already exist in the API

- [ ] **Settings editing.** `updateSetting` is unused by the UI, so booking rules are read-only
      on device. Add editable daily limit, cutoff, booking window, check-in window and no-show
      rule, each with validation and an audit entry.
- [ ] **Slot management.** `createSlot`, `updateSlot` and `deleteSlot` have no screen. Add
      per-turf, per-weekday slot editing, with future-only effect and a warning that existing
      bookings keep their snapshot.
- [ ] **Create and move bookings.** `adminCreateBooking` and `adminMoveBooking` are unused.
      Add both with a required reason, plus the conflict and one-per-day checks.
- [ ] **Turf deletion / open-day editing.** `deleteTurf` is unused; open days are editable but
      unverified on device. Add a guarded delete (refuse when future bookings exist).
- [ ] **Full audit detail.** Settings shows the 10 newest entries. Add a searchable audit view
      with old value, new value, reason, timestamp and admin identity.

### Student and account

- [ ] **Account deletion request.** Policy §1.4 promises it; Profile has Privacy, Terms, Help
      and About only. Add the request flow and anonymisation rules.
- [ ] **Public privacy policy URL and terms URL.** Required for Play Store listing.
- [ ] **Every route's loading, empty, error and retry state.** Shared components exist; confirm
      each screen actually uses them on a slow or failed request.

### Opener and auth polish

- [ ] **Native splash + launch animation (not started).** `app.json` has no splash plugin and
      `expo-splash-screen`, `expo-linear-gradient`, `expo-haptics` are not installed. The
      planned 2.4 s animated splash and 3-slide onboarding (persisted `onboardingSeen`, dev-only
      reset on Profile) were never approved, so nothing was built.
- [ ] **Logo treatment.** No standalone white/green logo files were supplied; the opener uses a
      football icon badge. Confirm whether the official wordmark should replace it.

## P2 — release preparation

- [ ] Final approved Turf 2 / Turf 3 photography (current files are the supplied
      `turf-b.jpg` / `turf-c.jpg`), and any additional approved campus shots.
- [ ] Approved app icon, adaptive icon and splash metadata.
- [ ] `npx expo-doctor` clean on the final dependency set.
- [ ] EAS Android/iOS build profiles, signing and environment handling.
- [ ] Push notifications plus the 1-hour booking reminder through the backend.
- [ ] Store screenshots, description, release checklist, internal testing track.
- [ ] iOS device QA.
- [ ] Re-run `npx expo export --platform android` on the release commit as a bundle check.

## Standing constraints (do not regress)

- Booking stays FREE — no payments, prices, checkout or receipts.
- Screens read data only through `src/services/api.ts`; storage and Firebase stay behind it.
- Business rules live in `src/rules.ts` and are enforced again server-side in Phase 2.
- All times Asia/Kolkata; never trust the phone clock for rules.
- Two colours only from `src/theme.ts` (deep green `#075B35`, white) plus opacity steps.
- Real assets only; never generate or download images.
- Local development only: no git init, commits or pushes.

## Verified commands

```powershell
cd D:\Tuff-main\Tuff-main\app
npm run typecheck
npm test
npm start
```

Latest automated result (28 Nov 2026): TypeScript passed; **76 tests passed, 0 failed**.
