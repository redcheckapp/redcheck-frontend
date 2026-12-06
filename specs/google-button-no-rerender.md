# Spec: Google button never re-renders on theme or language change

## Context

After `fix: make the Google button follow the app language and stay still on theme change`, the button is in the right language and no longer shifts the layout, but it still visibly bounces when switching light/dark or ES/EN. Confirmed by the person: only the Google button bounces, the rest of the card stays still.

Cause: every theme or language change makes Google re-render the button. `GoogleLogin` re-runs `renderButton` when `theme` changes, and `key={language}` remounts the provider, so Google throws away the button's iframe and loads a new one from accounts.google.com. The blank moment while it loads is the bounce. A fixed box can't hide that.

Fix: render the button once per variant and never again. The page shows four variants stacked in the same box (Spanish and English, light and dark) and a theme or language change only switches which one is visible, with CSS. That needs `renderButton` called directly: `GoogleLogin` from `@react-oauth/google` 0.13.5 takes its language only from its provider's context, one language per provider.

## Requirements

- New `src/components/GoogleSignInButton.tsx`, used by `LoginPage.tsx` in place of `GoogleLogin`, still inside the existing `GoogleOAuthProvider` (which keeps loading Google's script). Remove `locale` and `key` from the provider: they only existed to force the re-render this spec removes.
- Once `useGoogleOAuth().scriptLoadedSuccessfully` is true, it calls `window.google.accounts.id.initialize` once (client id from the provider, callback forwarded to the latest `onSuccess`/`onError` props through refs) and then `renderButton` once per variant: `es`/`en` × `outline`/`filled_black`, each with `type: "standard"`, `size: "large"`, `text: "continue_with"`, `shape: "pill"`, `width: 280` and its `locale`. It never calls them again for a theme or language change.
- The four variants sit stacked (absolutely positioned) inside the fixed 280×40 box. Only the one matching the current language and theme is visible; the others are `invisible`, `aria-hidden` and `inert`, so they can't be seen, clicked or tabbed to.
- A minimal type for the part of `window.google` it uses lives in the component file, not as `any`.
- `src/components/GoogleSignInButton.test.tsx`, with `window.google.accounts.id` and `useGoogleOAuth` mocked, covers: nothing is rendered before the script loads; after it loads, `initialize` is called once and `renderButton` four times, with the four language/theme combinations and width 280; switching theme and language changes which variant is visible without any new `renderButton` call; a credential passed to the callback reaches `onSuccess`.
- `src/pages/LoginPage.test.tsx` is updated to the new structure. Its existing tests keep passing (form, links, the section shown only with a client id).
- Update CLAUDE.md's Google notes: replace the `key={language}` explanation with this approach, why (re-rendering is what bounces), and the cost (four Google iframes on /login instead of one).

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

- Upgrading or replacing `@react-oauth/google` (it still loads the script).
- One Tap, the register page, the backend, Google Cloud.
- Checking the real button in a browser: the person does that, since jsdom can't render Google's iframe.
