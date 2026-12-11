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

`.env.example` lists the two names. Only the server address belongs in the app;
it never holds a secret. The `preview` build profile in `eas.json` keeps the
local `http://` address, and the `production` profile uses an `https://`
address. Replace the production address with the real host when the certificate
is installed (Task 12).

Restart Expo after changing the values. The app uses HTTP mode when a base URL is
set. Set `EXPO_PUBLIC_USE_MOCK=1` (or `true`) to switch to device-local bookings.
With neither setting, the app opens in mock mode. On a physical phone, `localhost`
points to the phone. The Android preview profile below supports private Wi-Fi
testing over HTTP. Rebuild any existing native binary to include Expo SecureStore.

In HTTP mode, Android and iOS keep the server token in SecureStore. The token is valid for
30 days unless the server revokes it; the app restores the session on the next launch, so
the student stays signed in. A revoked or expired session answers 401, and the app clears
the stored token and signs out at once. Signing out calls `POST /auth/logout` first and
deletes the stored token after the server answers (or after a connection failure), so the
session is revoked on the server before the device forgets it. The web token stays in
memory for the current page.
Guest sessions persist locally on the device. A rejected session signs the user out. Connection failures
keep a valid local token so the user can retry. If the response to a booking
request is lost, retrying the same request in the current app session reuses its
idempotency key. Live booking reads and writes require access to the server.

### Build the Android preview APK with EAS

The `preview` profile builds an internal-distribution APK for `arm64-v8a`.
Update `EXPO_PUBLIC_API_BASE_URL` in `eas.json` if the laptop's Wi-Fi address
changes. The pilot's Android build allows cleartext HTTP so phones on the same
Wi-Fi can reach the laptop. Its EAS upload includes the Expo app and optimized
images, with the local Spring server, environment files and generated Android
folder excluded. Expo generates Android from `app.json` on the build server.

The `production` profile builds an app bundle for a real store and reads its server
address from `EXPO_PUBLIC_API_BASE_URL` in `eas.json`. That address is `https://`: the
production build must never point at the plain `http://` laptop server. The address is a
placeholder until the certificate and host are ready.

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
- `npm test` — 93 passed, 0 failed.
- `npx expo export --platform android` — passes.
- Not done: device QA for this generation of the code, admin screens for move/create
  booking and settings editing, account deletion, password reset.

See [`server/README.md`](server/README.md) for the API, the environment variables, the
profiles, the connection pool and the server tests. The product documents (policies, report,
audit progress) live in the original project folder, outside this pilot copy.

## Welcome screen

The app opens once per run with one short film on one clock, and then stays still:

1. The KAHE mark with the "KAHE TURF / Karpagam Academy" lockup appears alone in the
   middle of the green page, at 1.6x.
2. At about 1 second the lockup glides up and shrinks into the header corner while the
   campus pill arrives, so the opening frame becomes the page. There is no cut.
3. The ball drops onto the centre spot, the pitch rises, and the ball shrinks into the
   resting ball.
4. The copy rises, and the page is complete at 5.4 seconds.

After that the ball on the pitch does not move. Only the button sheen and the status dot
move, slowly. A device with reduced motion on skips the film and shows the finished page.
The film plays once per app run, so a reload is needed to see it again. Beats live in
`src/features/splash/film.ts`; the opening size is `OPEN_SCALE` in `IntroScenes.tsx`.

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
                           calendar), standing.ts (year/semester derivation and
                           the password rules), standing.test.ts
    auth/session.tsx       SessionProvider — the single auth source
    services/
      api.ts               API interface — screens import ONLY from here
      mockApi.ts           device-local implementation (rules + persistence)
      storage.ts           AsyncStorage wrapper (MockApi only)
      booking.test.ts      booking rules + concurrency
      registration.test.ts registration and login validation
    features/splash/       film.ts (all beats), IntroScenes.tsx (brand lockup
                           that becomes the header), LaunchFilm.tsx (ball drop,
                           pitch and the still ball)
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
  eas.json                 build profiles: preview (http, APK), production (https)
  .env.example             the two EXPO_PUBLIC_* names, placeholders only
  package.json             dependencies and scripts
```

## Commands

Run from `kahe-pilot/app`:

```powershell
npm run typecheck   # tsc --noEmit
npm test            # tsc -p tsconfig.test.json && node dist/run-tests.js
npm start           # Expo dev server (Expo Go or a development build)
npm run android     # start + open on Android
npm run ios         # start + open on the iOS simulator (macOS only)
npx expo export --platform android --output-dir .export-check   # bundle check, then delete the folder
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
| `expo-crypto` | ~58.0.9 | Local password hashing |
| `react-native-worklets` / `react-native-reanimated` | 0.13.0 / 4.7.1 | UI-thread motion for the launch splash and landing; versions paired with this Expo/RN toolchain |

## Architecture guardrails

- Screens import data **only** from `src/services/api.ts` — never storage or HTTP.
- Two implementations sit behind that one interface: `mockApi.ts` (device-local) and
  `createHttpApi.ts` (the pilot server). Screens do not know which one runs.
- `API_BASE_URL` and `ALLOWED_EMAIL_DOMAIN` live in `src/config.ts`; secrets in `.env` only.
- Business rules live in `src/rules.ts`. The server enforces them again for bookings, with
  unique constraints in PostgreSQL; the app check only improves the experience.
- All times Asia/Kolkata. Nothing in the rules trusts the phone's clock.
- MockApi mutations go through a `SerialQueue`, so a double tap cannot create two bookings.
- `SessionProvider` states: `loading | unauthenticated | guest | authenticated | error`.
- Route protection: one pure decision in `src/auth/routeGuard.ts` (covered by
  `routeGuard.test.ts`) drives the root `AuthGate` in `app/_layout.tsx`. While the session
  loads, or a redirect is pending, the gate covers the navigator in the brand colour, so
  protected content is never painted. The `(tabs)` and `(admin)` group layouts keep their
  own checks as defense in depth. The app gate is a convenience only: **the server is the
  real protection** — hiding buttons or screens proves nothing about security.

## Local-mode test accounts

| Email | Role | Name / ID |
|---|---|---|
| `student1@kahedu.edu.in` | student | Arjun Karthik · KA21CS001 |
| `student2@kahedu.edu.in` | student | Priya M. · KA21CS002 |
| `admin@kahedu.edu.in` | admin | KAHE Admin · STAFF001 |

In mock mode the seeded accounts use `Turf2026pass`. Against the pilot server they use the
server's `DEMO_PASSWORD`; both the college email and password are checked before a session
is created. Newly registered local accounts store only a password verifier. The domain
comes from `EXPO_PUBLIC_ALLOWED_EMAIL_DOMAIN` and defaults to `kahedu.edu.in`; any other
domain is rejected.

A password needs at least 10 characters, at least one letter and at least one number. The
server also rejects common passwords and any password that contains the student's email or
name. The app applies the same rules first, so the student sees the problem before sending.
"Explore as Guest" on Login opens the student dashboard read-only without an account.

## Authentication status

The preview build uses the Spring Boot API. Mock mode uses local accounts and simulated
email verification. Password reset is unavailable.

The server hashes passwords with BCrypt and checks the role from the database on every
request; the app never sends a role or user ID that the server trusts. `POST /auth/login`
serves students and admins alike, and no public route creates an admin account. The staff
test sign-in exists only in demo mode.

### Route protection (app)

The redirect matrix, enforced by the root `AuthGate` with `src/auth/routeGuard.ts`:

| Session state | Where the user may be | Everything else sends them to |
|---|---|---|
| `loading` (restoring from SecureStore) | nowhere — brand-colour cover | (no redirect; waits) |
| `unauthenticated` or `error` (invalid/revoked token cleared) | Login, Register, Forgot Password | `/(auth)/login` |
| `guest` | student tabs and read-only turf screens | admin area → `/(tabs)`; Verify Email → `/(auth)/login` |
| admin | staff area | any student screen or direct link → `/(admin)` |
| student, email verified | student tabs and direct links (`turf/[id]`, `booking/*`, `profile/edit`) | staff area → `/(tabs)`; auth screens → `/(tabs)` |
| student, unverified | Verify Email only | everything → `/(auth)/verify-email` |

Direct links and manual route changes are covered because the decision reads the route
groups, not buttons: an unverified or signed-out student deep-linking into `booking/[id]`
never sees it. The ungrouped screens (turf, booking, profile) are protected by the same
gate even though they sit outside any group.

## Known limitations

- MockApi bookings are local to one device and are not shared between people.
- Admin move/create booking, settings editing, slot editing and turf deletion exist in the API
  but have no screen. Settings rules are read-only on device.
- The launch film plays once per app run; a reload is needed to see it again.
- No account deletion flow; Privacy/Terms/Help/About are in-app sheets only.
- Push notifications and the 1-hour reminder are not built.
- Turf 2 currently reuses the complete supplied Turf 1 gallery; Turf 3 uses `turf-c.jpg`.
  Final approved Turf 2/Turf 3 photography is still pending.
- No Android/iOS device pass has been recorded for this generation of the code.

## Design

- Strict two-colour system from `src/theme.ts`: deep green `#075B35` and pure white, plus
  green/white opacity steps. No other hue anywhere.
- Tokens used by every screen: `colors`, `spacing`, `radius`, `typography`, `shadows`,
  `layout`, `motion`.
- Motion lives in `src/ui/motion.tsx` (React Native `Animated`, native driver,
  reduced-motion aware). The welcome film uses Reanimated on the UI thread
  (`src/features/splash`) and is reduced-motion aware too.
- Universal opener follows `stitch_universal_opener/code.html`; the rest follows
  `karpagam-turf.html` and `stitch_kahe_turf_mobile_app/` (visual/wording only — ignore
  payments, prices and fake content).
- Real logo and turf photos only. Never generate or download images.
