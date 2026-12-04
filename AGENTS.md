# Karpagam Campus Turf — Agent Instructions

## Mandatory reading order

1. Read `POLICIES.md` (business rules source of truth) before writing any booking logic.
2. Read `README.md` for repo layout, phases, and architecture guardrails.
3. Read `docs/AUDIT_PROGRESS.md` for status and next steps.

## Working agreement

- Plan first; work in small steps.
- After each step, run type check / tests, then report exactly how to run and test it.
- Explain any library added before adding it.
- Ask the user when a decision is missing instead of guessing.
- Keep a short README per folder.
- Local development only: no git init, no commits, no pushes.

## Architecture guardrails (hard rules)

- Screens/components call data ONLY through `src/services/api.ts` (interface).
- Phase 1 uses MockApi; Phase 2 replaces only that file.
- Server address = one config value `API_BASE_URL`; secrets only in `.env`, never in git.
- Business rules live in `src/rules.ts` (app) + server booking service; enforced server-side + DB constraints, not only in the app.
- All times Asia/Kolkata.
- Booking is FREE: no payments, no payment gateway, no receipts.

## Business rules summary

1. Fixed daily slots (admin-editable, default PM 6 slots).
2. Unique active booking on turf + date + slot.
3. Unique active booking on student + date (one per day).
4. No past slots; no blocked/maintenance slots.
5. Students can cancel their own confirmed booking at any time.
6. Booking stores snapshot of slot start + end time.
7. Daily limit, booking window, slots, opening days = admin SETTINGS stored as data.

## Login

- Only college email domain (`ALLOWED_EMAIL_DOMAIN` placeholder).
- Phase 1 uses test accounts.
- Roles: student, admin; server checks admin role on every admin endpoint.

## Design

- Green/white premium style from `karpagam-turf.html` and Stitch mockups (visual/wording only).
- Ignore payments/prices/fake content from mockups.
- Use real logo + turf photos from `/assets`. Never generate images.

## Step scope (do not skip ahead)

Phase 1 steps in order:
1. Scaffold `/app` + api.ts interface + MockApi skeleton
2. Domain model + rules.ts + seed data
3. MockApi + persistence + auth test accounts
4. Student flow: Splash → Login → Home → Turf → Slots → Summary → Confirmation → My Bookings → Details + Cancel → Profile → Notifications
5. Admin flow: Dashboard → Turfs → Bookings → Blocks → Settings → Students → Audit log
6. Polish + release prep