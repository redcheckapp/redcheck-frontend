# Spec: Google button uses the dark style in both themes

## Context

After `fix: render each Google button variant once so theme and language changes don't bounce it`, the button no longer bounces, but the Google "G" looks bigger in light mode than in dark mode. That comes from Google, not from us: the `filled_black` theme draws the G inside a white circle, so it is smaller than the bare G of `outline`. The button is Google's iframe, so its logo can't be resized from the page.

Decision by the person: use the current dark style (`filled_black`) in both themes, so the G is always the same. Hotfix committed straight to `main`.

## Requirements

- `src/components/GoogleSignInButton.tsx` renders only two variants, `es` and `en`, both with `theme: "filled_black"`. The `dark` prop goes away; a language change still only switches which variant is visible, with no new `renderButton` call.
- `src/pages/LoginPage.tsx` stops passing the theme to the button.
- `src/components/GoogleSignInButton.test.tsx` and `src/pages/LoginPage.test.tsx` are updated: `renderButton` is called twice, both with `filled_black` and width 280; a language switch changes the visible variant without re-rendering; a theme switch doesn't change the button.
- Update CLAUDE.md's Google notes: one theme for both modes and why (the G's size differs between Google's themes).

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| button-tests | The Google button tests pass | `npx vitest run src/components/GoogleSignInButton.test.tsx` exits 0 |
| login-tests | The login page tests pass | `npx vitest run src/pages/LoginPage.test.tsx` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| types | The project type-checks | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| build | The production build succeeds | `npm run build` exits 0 |

## Out of scope

- Restyling Google's button beyond its own themes.
- Checking the real button in a browser: the person does that.
