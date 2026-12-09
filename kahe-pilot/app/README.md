# /app — Karpagam Campus Turf (Expo + React Native)

Android-first mobile app for booking free one-hour slots on three campus football turfs at
Karpagam Academy of Higher Education. Expo SDK 58, React Native 0.88, TypeScript, Expo Router.
iOS is supported by the same codebase (untested on a device in this workspace).

## Current status

### Connect the pilot app to the laptop

Start the [pilot server](server/README.md) and set these values in the pilot app's
untracked `.env.local`. Use the laptop's Wi-Fi address when testing on a phone.

```dotenv
EXPO_PUBLIC_API_BASE_URL=http://192.168.1.10:8080
EXPO_PUBLIC_USE_MOCK=0
```

Restart Expo after changing the values. The app uses HTTP mode when a base URL is
set. Set `EXPO_PUBLIC_USE_MOCK=1` (or `true`) to switch to device-local bookings.
With neither setting, the app opens in mock mode. On a physical phone, `localhost`
points to the phone. The Android preview profile below supports private Wi-Fi
testing over HTTP. Rebuild any existing native binary to include Expo SecureStore.

In HTTP mode, Android and iOS keep the server token in SecureStore. The web token
stays in memory for the current page. Guest sessions persist
locally on the device. A rejected session signs the user out. Connection failures
keep a valid local token so the user can retry. If the response to a booking
request is lost, retrying the same request in the current app session reuses its
idempotency key. Live booking reads and writes require access to the server.

### Landing photo

Add a campus photo at `assets/landing.jpg` and restart Metro. The landing uses a solid green background when the file is absent.

### Build the Android preview APK with EAS

The `preview` profile builds an internal-distribution APK for `arm64-v8a`.
Update `EXPO_PUBLIC_API_BASE_URL` in `eas.json` if the laptop's Wi-Fi address
changes. The pilot's Android build allows cleartext HTTP so phones on the same
Wi-Fi can reach the laptop. Its EAS upload includes the Expo app and optimized
images, with the local Spring server, environment files and generated Android
folder excluded. Expo generates Android from `app.json` on the build server.

Run these PowerShell commands from `kahe-pilot/app`:

```powershell
eas login
$env:EAS_NO_VCS = "1"
$env:EAS_PROJECT_ROOT = (Get-Location).Path
eas build -p android --profile preview
```

On the first run, EAS may prompt to create or link an Expo project and generate
an Android signing key. After the build completes, download the APK from the EAS
build link, then open the APK on an Android phone on the laptop's Wi-Fi.

Mock mode supports the full student journey, guest browsing, and the staff surface on
device-local data. HTTP mode uses the pilot server for shared bookings and authorization.

- `npm run typecheck` — passes.
- `npm test` — 78 passed, 0 failed.
- Not done: Firebase credentials, shared backend, device QA, native splash,
  admin screens for move/create booking and settings editing.

See the root [`README.md`](../README.md) for product scope, [`POLICIES.md`](../POLICIES.md)
for the business rules, and [`docs/AUDIT_PROGRESS.md`](../docs/AUDIT_PROGRESS.md),
[`docs/PROJECT_REPORT.md`](../docs/PROJECT_REPORT.md) and [`docs/TODO.md`](../docs/TODO.md)
for status, report and remaining work.

## Folder layout

```text
/app/
  app/                     Expo Router routes
    _layout.tsx            providers + stack, screen transitions
    index.tsx              entry redirect into the auth flow
    (auth)/                splash (universal opener), login, register,
                           verify-email, forgot-password, _layout
    (tabs)/                index (home), bookings, notifications, profile, _layout
    (admin)/               index, bookings, admin-booking/[id], turfs,
                           edit-turf/[id], availability, students, settings,
                           README.md, _layout
    booking/               slot-picker, summary, [id] (details + cancel),
                           confirmed/[id] (booking confirmation)
    turf/[id].tsx          turf details
    profile/edit.tsx       profile edit
    error.tsx              router error boundary
  assets/                  real supplied imagery only (no generated images):
                           login-bg.png, kahe-logo.png, turf1/01–04.png,
                           turf-a.jpg, turf-b.jpg, turf-c.jpg, icons
  src/
    academic/              catalogue.ts (provisional departments/programmes/
                           calendar), standing.ts (year/semester derivation),
                           standing.test.ts
    auth/session.tsx       SessionProvider — the single auth source
    services/
      api.ts               API interface — screens import ONLY from here
      mockApi.ts           Phase 1 implementation (rules + persistence)
      storage.ts           AsyncStorage wrapper (MockApi only)
      firebase.ts          centralized Firebase Auth helpers
      booking.test.ts      booking rules + concurrency
      registration.test.ts registration and login validation
    rules.ts               ALL booking/eligibility rules (pure, IST)
    rules.test.ts          rules suite
    config.ts              API_BASE_URL, ALLOWED_EMAIL_DOMAIN, defaults,
                           DEFAULT_SLOTS, DEFAULT_TURFS, TEST_ACCOUNTS
    content.ts             policy, terms, help and about copy
    types/                 User, Turf, SlotTemplate, Booking, Settings,
                           BlockedSlot, AuditLog, Notification
    ui/                    shared components (Buttons, Fields, Surfaces,
                           Tiles, States, Dialogs, Screen, motion, assets…)
    ui/auth/               pre-dashboard kit (AuthBackdrop, AuthScreen,
                           AuthField, Stepper, BrandMark, KaheLoader…)
    utils/date.ts          Asia/Kolkata helpers
  run-tests.ts             test runner entry
  tsconfig.json            app typecheck config (path alias @/src → ./src)
  tsconfig.test.json       test compile config (excludes src/ui)
  app.json                 Expo config (name, slug, plugins, permissions)
  package.json             dependencies and scripts
```

## Commands

Run from `D:\Tuff-main\Tuff-main\app`:

```powershell
npm run typecheck   # tsc --noEmit
npm test            # tsc -p tsconfig.test.json && node dist/run-tests.js
npm start           # Expo dev server (Expo Go or a development build)
npm run android     # start + open on Android
npm run ios         # start + open on the iOS simulator (macOS only)
```

`npm run web` exists in `package.json`, but `app.json` lists only `ios` and `android` under
`platforms`, so Expo refuses to start a web target. Web is not a supported target; it was used
once, temporarily, to inspect the opener layout and then reverted.

## Libraries

| Package | Version | Why it is here |
|---|---|---|
| `expo` | ~58.1.0 | SDK 58 runtime and modules |
| `react-native` | 0.88.1 | Native runtime |
| `expo-router` | ~58.0.33 | File-based routing and typed links |
| `react-native-safe-area-context` | ~5.11.1 | Insets for notches and gesture bars |
| `react-native-svg` | 15.16.0 | SVG rendering for gradients and animations |
| `@expo/vector-icons` | 15.0.3 | Ionicons used across the UI |
| `expo-constants` | ~58.0.16 | Expo runtime configuration |
| `@react-native-async-storage/async-storage` | 2.2.0 | Device-local MockApi persistence |
| `firebase` | ^13.4.0 | Centralized Auth client (inactive until configured) |
| `expo-crypto` | ~58.0.9 | Local password hashing |
| `react-native-worklets` / `react-native-reanimated` | 0.13.0 / 4.7.1 | UI-thread motion for the launch splash and landing; versions paired with this Expo/RN toolchain |

## Architecture guardrails

- Screens import data **only** from `src/services/api.ts` — never storage, Firebase or HTTP.
- Phase 1 = MockApi. Phase 2 adds an HTTP client behind the same interface; screens do not
  change.
- `API_BASE_URL` and `ALLOWED_EMAIL_DOMAIN` live in `src/config.ts`; secrets in `.env` only.
- Business rules live in `src/rules.ts` and must be enforced server-side + by database
  constraints in Phase 2.
- All times Asia/Kolkata. Nothing in the rules trusts the phone's clock.
- MockApi mutations go through a `SerialQueue`, so a double tap cannot create two bookings.
- `SessionProvider` states: `loading | unauthenticated | guest | authenticated | error`.

## Local-mode test accounts

| Email | Role | Name / ID |
|---|---|---|
| `student1@kahedu.edu.in` | student | Arjun Karthik · KA21CS001 |
| `student2@kahedu.edu.in` | student | Priya M. · KA21CS002 |
| `admin@kahedu.edu.in` | admin | Sports Office Admin · STAFF001 |

Seeded accounts require `Turf2026pass` in local mode; both the college email and password are
checked before a session is created. Newly registered local accounts store only a password
verifier. The domain comes from `EXPO_PUBLIC_ALLOWED_EMAIL_DOMAIN` and defaults to
`kahedu.edu.in`; any other domain is rejected. "Explore as Guest" on Login
opens the student dashboard read-only without an account.

With Firebase values present, the same emails must exist as verified Firebase accounts and the
password is checked by Firebase.

## Authentication status

`src/services/firebase.ts` centralises initialization, sign-in, registration, verification and
password reset. No `EXPO_PUBLIC_FIREBASE_*` values exist in this workspace, so local mode is
active: passwords are not verified and the verification email is simulated (the screen says so).
`loginWithGoogle()` throws "Google sign-in is not configured" rather than signing anyone in.

## Known limitations

- MockApi bookings are local to one device and are not shared between people.
- Firebase auth state is not yet the authoritative persisted session source.
- Admin move/create booking, settings editing, slot editing and turf deletion exist in the API
  but have no screen. Settings rules are read-only on device.
- No native splash configuration or animated launch (not built).
- No account deletion flow; Privacy/Terms/Help/About are in-app sheets only.
- Push notifications and the 1-hour reminder need the Phase 2 backend.
- Turf 2 currently reuses the complete supplied Turf 1 gallery; Turf 3 uses `turf-c.jpg`.
  Final approved Turf 2/Turf 3 photography is still pending.
- No Android/iOS device pass has been recorded for this generation of the code.

## Design

- Strict two-colour system from `src/theme.ts`: deep green `#075B35` and pure white, plus
  green/white opacity steps. No other hue anywhere.
- Tokens used by every screen: `colors`, `spacing`, `radius`, `typography`, `shadows`,
  `layout`, `motion`.
- Motion lives in `src/ui/motion.tsx` (React Native `Animated`, native driver,
  reduced-motion aware).
- Universal opener follows `stitch_universal_opener/code.html`; the rest follows
  `karpagam-turf.html` and `stitch_kahe_turf_mobile_app/` (visual/wording only — ignore
  payments, prices and fake content).
- Real logo and turf photos only. Never generate or download images.
