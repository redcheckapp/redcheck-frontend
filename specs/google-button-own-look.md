# Spec: our own Google button look, with Google's button invisible on top

## Context

After `fix: use the dark Google button in both themes so the logo keeps its size`, the button is dark in both app themes. What the person wants: the G inside its white circle, as in Google's dark button, in both themes, with the rest of the button light in light mode and dark in dark mode. Google's button can't do that: it is Google's iframe with three fixed styles, and its only light one (`outline`) draws a bare G with no circle.

Decision by the person: draw our own button and put Google's real button on top of it, fully transparent, so it still takes the click and the sign-in flow doesn't change (no backend change). Known trade-offs, accepted: it goes against Google's brand guidelines for the button, and whether the click still works can only be checked in a real browser. Hotfix committed straight to `main`.

## Requirements

- `src/components/GoogleSignInButton.tsx` takes `language` (`es`/`en`) and `dark` again, and shows our own button in the fixed 280×40 box:
  - Pill shape, 40px tall, full box width.
  - Light mode: `#F2F2F2` background (Google's neutral fill, so the white circle still shows) and dark text. Dark mode: `#131314` background, a `#8E918F` border and light text.
  - On the left, a white circle with Google's multicolor G (inline SVG), the same in both themes.
  - The text "Continuar con Google" or "Continue with Google", by language.
  - Hover and keyboard focus show on it through its container (`group-hover`, `group-focus-within`), since Google's iframe on top gets the pointer and the focus.
  - It is `aria-hidden`: Google's iframe is what users and screen readers interact with.
- Once `useGoogleOAuth().scriptLoadedSuccessfully` is true, it calls `window.google.accounts.id.initialize` once (client id from the provider, callback forwarded to the latest `onSuccess`/`onError` props through refs) and `renderButton` once, with `type: "standard"`, `size: "large"`, `shape: "pill"`, `width: 280`, into a layer that covers the whole box, sits above our button and is fully transparent (`opacity-0`). It never calls them again for a theme or language change.
- `src/pages/LoginPage.tsx` passes `dark` (from `useTheme()`) to the button again.
- `src/components/GoogleSignInButton.test.tsx` covers: nothing from Google before the script loads; after it loads, `initialize` and `renderButton` are each called once, `renderButton` into the transparent layer with width 280; the visible text follows the language and the visible button's look follows the theme with no new `renderButton` call; the circle with the G is there in both themes; a credential reaches `onSuccess`, and a missing one calls `onError`.
- `src/pages/LoginPage.test.tsx` is updated: a language switch changes the visible text and a theme switch changes the look, both without remounting the provider.
- Update CLAUDE.md's Google notes: the overlay approach, why (no Google style has the circled G on a light button), the trade-offs, and that the click must be checked in a browser after any change.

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

- Changing the sign-in flow or the backend.
- Checking in a browser that the click reaches Google and signs in: the person does that.
