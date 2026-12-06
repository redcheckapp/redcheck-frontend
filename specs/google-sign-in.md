# Spec: show Sign in with Google again

## Context

"Sign in with Google" shipped on 2026-09-10 and was hidden the same day: the Google Cloud project's OAuth consent screen got flagged "requires verification" (it still declared the Calendar sync scopes), and every real sign-in ended on Google's error page. `LoginPage.tsx` hides the whole section behind a hardcoded `GOOGLE_SIGN_IN_ENABLED = false`; the backend endpoint, the env vars and the button code all stayed in place.

As of 2026-12-06 the consent screen no longer asks for verification, so the button can come back. Nothing on the backend changes: `POST /auth/google` is live.

## Requirements

- Set `GOOGLE_SIGN_IN_ENABLED` to `true` in `src/pages/LoginPage.tsx`. The section still only renders when `VITE_GOOGLE_CLIENT_ID` is non-empty, so a local checkout without a client id keeps working with password login only.
- Update the flag's comment in `LoginPage.tsx`: say why it exists (a quick off switch if Google flags the project again) instead of describing the outage as current.
- In `src/pages/LoginPage.test.tsx`, turn the "hidden even with a client id configured" test back into one that asserts the section IS rendered with a client id (the "or continue with" divider shows). Keep the stub/reset/re-import pattern it already uses. Keep the "no client id configured" test as it is.
- Update CLAUDE.md's "Temporarily disabled (2026-09-10)" paragraph: the button is back as of 2026-12-06, the flag stays as an off switch, and the test now asserts the visible state.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| login-tests | The login page tests pass, including the visible-button one | `npx vitest run src/pages/LoginPage.test.tsx` exits 0 |
| flag-on | The flag is on | `grep -q "GOOGLE_SIGN_IN_ENABLED = true" src/pages/LoginPage.tsx` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| types | The project type-checks | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| build | The production build succeeds | `npm run build` exits 0 |

## Out of scope

- The backend and Google Cloud configuration (client ids, consent screen, scopes).
- Making sure CI passes `VITE_GOOGLE_CLIENT_ID` to the production build: check it by hand after deploy.
- The button's language. `GoogleLogin` has no `locale` prop in `@react-oauth/google` 0.13.5 (removed in `fix: drop unsupported locale prop from GoogleLogin`), so Google picks it from the browser.
- A Google button on the register page, and Google Calendar sync.
