# Admin routes

Guarded Expo Router screens for the staff account. Data and actions go through `src/services/api.ts`; the API layer enforces the admin role.

## Open design task

`availability.tsx` has **not** been restyled to `DESIGN_SPEC.md` §5 row 5 yet: each
slot row still shows four inline text links (Block/Reopen, Edit timing, Delete)
instead of one 44×44 overflow button opening a sheet. Flagged for the screen pass.
