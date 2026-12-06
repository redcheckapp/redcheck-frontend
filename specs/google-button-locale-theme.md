# Spec: Google button follows the app language and stays still on theme change

## Context

Two bugs on the Sign in with Google button, reported right after it came back (`feat: show Sign in with Google again`):

1. **Always in Spanish.** Switching the app to English leaves the button in Spanish. `GoogleLogin` gets no language, so Google uses the browser's. In `@react-oauth/google` 0.13.5 the language goes on `GoogleOAuthProvider` (`locale`, which adds `?hl=` to the GSI script and is passed to `renderButton`), not on `GoogleLogin`. The provider memoizes its context without `locale` in the deps, so changing the prop alone does not reach the button: the provider has to remount when the language changes.
2. **Moves on theme change.** Switching light/dark re-runs `renderButton` (theme is in the library's effect deps) and Google swaps the button's iframe. With no `width`, Google sizes the new iframe from its content, so the button jumps while it re-renders. The library's container fixes only the height (40px). The button must stay in place and only change its colors.

## Requirements

- In `src/pages/LoginPage.tsx`, pass `locale={language}` to `GoogleOAuthProvider` and give it `key={language}`, so switching language remounts it and the button re-renders in the new language.
- Give `GoogleLogin` a fixed `width` of 280 (fits the login card on a 320px-wide phone) and wrap it in a box of that exact width and 40px height, so a re-render on a theme or language change never shifts the layout. The theme still switches between `outline` (light) and `filled_black` (dark).
- In `src/pages/LoginPage.test.tsx`, mock `@react-oauth/google` with stand-ins that record their props, and add tests that:
  - the provider gets `locale` equal to the current app language, and switching the language from the page's language toggle remounts it with the new one;
  - `GoogleLogin` gets `width` 280 in both themes, and its theme is `outline` in light mode and `filled_black` in dark mode.
  The existing tests keep passing.
- Update CLAUDE.md's "Sign in with Google" notes: the language goes on the provider with `key={language}` (and why), and the fixed width/box (and why).

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| login-tests | The login page tests pass, including the new locale and theme ones | `npx vitest run src/pages/LoginPage.test.tsx` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| types | The project type-checks | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| build | The production build succeeds | `npm run build` exits 0 |

## Out of scope

- Upgrading `@react-oauth/google`.
- The Google sign-in flow itself, the backend and Google Cloud.
- Any other page's language or theme handling.
- Checking the real button in a browser: the person does that after deploy, since jsdom can't render Google's iframe.
