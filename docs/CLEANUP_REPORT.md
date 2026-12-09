# Codebase cleanup report

Date: 28 November 2026

## Scope and safety

The audit covered the Expo Router route tree, `src/`, assets, configuration, package
manifests and runtime references. Route files were checked as framework entry points,
and assets referenced by `require`, configuration or string paths were treated as live.
No broad deletion or reset was used. Existing unrelated working-tree changes were
preserved.

## Confirmed cleanup

- Removed `date-fns` and `date-fns-tz` from `app/package.json` and
  `app/package-lock.json`. A repository-wide source search found no runtime or test
  imports; the only remaining references were stale documentation rows.
- Removed the unreferenced direct declarations for `expo-font`, `expo-linking` and
  `expo-status-bar`. Expo/vector-icons/router still install the versions they need
  transitively; the app itself has no imports or configuration references to them.
- Corrected the app dependency table to document the actually installed
  `expo-crypto`, Reanimated 4.7.1 and Worklets 0.13.0 versions.
- Replaced the abandoned hand-drawn launch-mark implementation in
  `app/src/features/splash/TurfMark.tsx` with a small text-only component rendering
  exactly `KAHE TURF` plus the clean supporting slogan `PLAY YOUR GAME.`. The launch
  screen no longer renders a logo image, emblem or university subtitle.
- Added `app/src/features/splash/SportAccent.tsx`: a restrained football roll along
  a thin court line, synchronized with the text reveal and white circular handoff.
- Extended the shared motion layer so standard screens receive a subtle mount
  entrance, existing animated screens are not double-animated, and app/admin back
  buttons plus section actions use consistent spring press feedback.

No additional route, service, auth, booking, admin or asset files were deleted. The
pre-existing working-tree deletions of older splash helper files and `Images/Turf1`
files were not reverted or expanded.

## Validation

- `npx tsc --noEmit` — passed.
- `npm test` — 97 passed, 0 failed.
- `npx eslint src/features/splash --fix=false --no-cache` — passed.
- `node node_modules/expo/bin/cli export --platform android` — passed; Metro bundled
  the current Router tree, and the launch bundle contains no `logo-white.png` or
  `logo-green.png` imports.
- `npm ls --depth=0` — confirms the manifest is synchronized; the removed packages
  remain as extraneous entries in the existing `node_modules` only, because this
  cleanup does not delete or prune the user's install directory.
- `npx expo-doctor` could not run because the local npm cache has no cached
  `expo-doctor` package and network access is unavailable.

The full existing `npx expo lint` still reports 204 repository-wide findings (mostly
React 19 purity/ref rules in pre-existing screens and motion helpers). Those findings
are outside the splash/dependency changes and are recorded rather than hidden or
silenced.

Android device validation is still blocked in this environment: `adb` is not on PATH
and `ANDROID_HOME` is not set.
