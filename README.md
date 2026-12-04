# Karpagam Campus Turf

Mobile app for students of Karpagam Academy of Higher Education to book free one-hour slots on
3 campus football turfs, and for the sports office to manage them.

- Booking is **FREE**: no payments, no gateway, no prices, no receipts.
- Students pick a date + one fixed slot; admins manage turfs, slots, blocks and bookings.
- Roles: `student`, `admin`.
- Android first; iOS supported by the same Expo codebase.
- Timezone: Asia/Kolkata everywhere. The app never trusts the phone clock for rules.
- Local development only in this workspace: no git init, no commits, no pushes.

Updated: 28 November 2026.

## Build order

| Phase | Scope | Status |
|---|---|---|
| Phase 1 | `/app` only — Expo + MockApi (device-local), student flow, guest browsing, admin surface, rules in `src/rules.ts` | In progress: implemented and typechecked; Firebase, device QA and some admin screens outstanding |
| Phase 2 | `/server` Spring Boot + Postgres + Flyway + JWT + rate limiting; swap `mockApi.ts` for a real HTTP client behind `api.ts` | Not started (`/server` does not exist yet) |
| Phase 3 | Deployment, Play Store / App Store testing and release | Not started |

## Repo layout

```
app/                          Expo app (React Native, TypeScript, Expo Router) — see app/README.md
docs/AUDIT_PROGRESS.md        audit, verification record, blockers, documentation log
docs/PROJECT_REPORT.md        project report: surface, architecture, gaps
docs/TODO.md                  active work queue (P0/P1/P2)
POLICIES.md                   business rules — source of truth
AGENTS.md                     agent/project working instructions
app/assets/                   real logo + turf photos used by the app (never generate or download)
Images/                       original supplied source images
Turf1/                        original supplied Turf 1 photographs
karpagam-turf.html            old design prototype (visual/wording reference only)
stitch_kahe_turf_mobile_app/  Stitch mockup screens (visual reference only)
stitch_universal_opener/      Stitch "universal opener" reference now implemented by the
                              Get Started screen (code.html + Code.txt)
Layout and Design UI UX/      design references
README.md                     this file
```

`/server` and `/deploy` are planned for Phase 2/3 and do not exist yet.

## What works today (Phase 1)

- **Universal opener** (Get Started) rebuilt from `stitch_universal_opener/code.html`: brand pill,
  full-bleed campus turf photo, smooth scrims, headline, subtitle, white "GET STARTED" pill and
  the "3 Turfs • Live Slots" footer.
- **Login** with college-email validation, password visibility, forgot-password route and a
  development staff sign-in.
- **Registration**: 4 steps (personal → academic → password → review), roll-number parsing,
  calendar-derived year/semester, admin verification/flagging.
- **Guest browsing**: read-only turfs, photos, sports, amenities, dates and slot availability —
  no booking, no history, no admin routes, no user record.
- **Student flow**: home → turf → sport/date/slot → review → confirmation → my bookings →
  details + cancel → notifications → profile.
- **Admin flow**: dashboard, bookings with date/status/turf/sport filters, booking detail
  (edit turf, sport, date and slot, or cancel with a reason), turfs, availability blocks, students (block/unblock, verify,
  flag, academic record), and settings with recent audit entries.
- **Rules**: one active booking per student per day, one per turf/date/slot, past slots,
  15-minute booking close, 7-day window, blocked slots/dates, closed weekdays, disabled turfs,
  no cancellation deadline for confirmed bookings, blocked students, audit log on every admin action.

## Architecture guardrails

- Screens read data **only** through `src/services/api.ts`. Storage and Firebase stay behind it.
- Phase 1 = MockApi; Phase 2 replaces that file and adds an HTTP client — screens unchanged.
- Server address is one config value (`API_BASE_URL`); secrets only in `.env`, never committed.
- Business rules live in `src/rules.ts` and are re-enforced server-side + by database
  constraints in Phase 2, not only in the app.
- MockApi mutations are serialised, so simultaneous taps cannot double-book.
- `SessionProvider` (`src/auth/session.tsx`) is the single auth source:
  `loading | unauthenticated | guest | authenticated | error`.

## Setup and verification

Prerequisites: Node.js + npm (already present in this workspace).

```powershell
cd D:\Tuff-main\Tuff-main\app
npm install
npm run typecheck
npm test
npm start
```

Then press `a` for an Android device/emulator, or scan the QR with Expo Go. `npm run web` is not
a supported target (`platforms` lists only `ios` and `android`).

Latest automated results (1 Dec 2026): `npm run typecheck` exit 0; `npm test` **78 passed,
0 failed**. Device QA, `expo-doctor` on the current dependency set and Firebase sign-in have not
been run, and are not claimed.

## Login (Phase 1 local mode)

| Email | Role |
|---|---|
| `student1@kahedu.edu.in` | student |
| `student2@kahedu.edu.in` | student |
| `admin@kahedu.edu.in` | admin |

Seeded local accounts require the password `Turf2026pass`; an invalid email or password is
rejected before a session is created. Newly registered local accounts store only a password
verifier. Domain comes from `EXPO_PUBLIC_ALLOWED_EMAIL_DOMAIN`, default `kahedu.edu.in`.
"Explore as Guest" browses without an account. Set the `EXPO_PUBLIC_FIREBASE_*` values in
`app/.env` to switch to real Firebase authentication — see `docs/PROJECT_REPORT.md`.

## Design

- Strict two-colour system: deep Karpagam green `#075B35` and pure white `#FFFFFF`, with
  green/white opacity steps only (`src/theme.ts`). No other hue in the app.
- Rounded cards, animated tab bar, slot cards, status badges.
- Motion uses React Native `Animated` with the native driver and honours reduced motion.
- Real logo and turf photos only (`app/assets`). Never generate or download images — this is why
  the opener uses the existing campus photo instead of the Stitch stock photo.

## Documentation

| Document | Purpose |
|---|---|
| [docs/AUDIT_PROGRESS.md](docs/AUDIT_PROGRESS.md) | Phase status, implemented findings, verification record, blockers |
| [docs/PROJECT_REPORT.md](docs/PROJECT_REPORT.md) | Full project report: surface, domain, architecture, gaps |
| [docs/TODO.md](docs/TODO.md) | What is left, in priority order, with done criteria |
| [app/README.md](app/README.md) | App folder layout, commands, libraries, limitations |
| [POLICIES.md](POLICIES.md) | Business rules (source of truth) |
| [AGENTS.md](AGENTS.md) | Working agreement and architecture guardrails |
