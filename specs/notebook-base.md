# New interface, part 1; the base

## Context

RedCheck gets a new interface in the landing's style (`CLAUDE.md`, Design direction), and the current one stays as "Legacy", chosen in Settings. Legacy is frozen; it keeps what it has today and only gets bug and security fixes, while new features go to the new interface.

Today `DashboardPage.tsx` holds the logic and the markup together, so a second interface would mean copying both. This part separates them and brings in the landing's fonts, colors and pen. Nobody sees any change yet.

The parts are

1. this base,
2. the "Cuaderno" dashboard, for the person to try (`specs/notebook-dashboard.md`),
3. the release, with the other screens restyled, the "Clásica" layout in the new style, the new look as default and a notice about Legacy (its own spec, after trying part 2).

Before the work starts, the person copies `fraunces-latin.woff2`, `atkinson-hyperlegible-next-latin.woff2` and their two OFL files from `redcheck-landing/public/fonts/` to `public/fonts/` here. If they are missing, stop and ask.

## Requirements

### Splitting the dashboard

- The state, effects and handlers of `DashboardPage.tsx` move to `src/hooks/useDashboard.tsx`. Its markup moves to `src/legacy/LegacyDashboard.tsx`, which gets everything from the hook.
- `DashboardPage.tsx` calls the hook once and renders the interface in use, each in its own lazy chunk. In this part that is always Legacy. Switching interface later must not fetch the data again or lose the open day.
- The components that only the dashboard's main view uses move to `src/legacy/` with their tests. These are `Sidebar`, `SmartCheckButton`, `SubjectBalance`, `SubjectSection`, `TaskItem`, `OverdueSection`, `OverdueTaskRow`, `AgendaView` and `DashboardSkeleton`. Any of them that something else imports stays where it is, and the report says so.
- Modals, Trash, Routines, the day history and the command palette stay shared for now.
- Files move with `git mv`, which keeps their history and their text. `DashboardPage.tsx` itself becomes `useDashboard.tsx`, because its messages have emojis that an agent may not write again; the markup is what gets written anew in `LegacyDashboard.tsx`, with its comments reworded where the harness asks.
- This is a move and not a rewrite. Legacy looks and works exactly as before, and the existing tests pass with only their import paths changed.

### Preferences

- `UiPreferencesContext.tsx` holds `uiStyle` (`NEW` or `LEGACY`) and `uiLayout` (`NOTEBOOK` or `CLASSIC`), kept in the browser under `rc_ui_style` and `rc_ui_layout` with the same cookie and `localStorage` pattern as `CheckboxStyleContext`. The browser copy lets the dashboard paint the right interface before the profile arrives.
- When the profile loads, the account wins over the browser. If the account has no choice the default applies, even if the browser remembers one from another account. The default is one constant, `DEFAULT_UI_STYLE`, which is `LEGACY` until part 3.
- Changing a preference applies at once and is saved with `PATCH /users/me/ui-preferences` (`redcheck-backend/specs/ui-preferences.md`). If saving fails it goes back to the previous value with an error toast.
- Demo accounts are shared, so their choice stays in the browser and is never sent; for them the browser copy wins.
- A profile without these fields, from a backend that is not updated yet, counts as no choice.

### Style

- `index.css`'s `@theme` gets the landing's colors with the same names and values, `mesa` `#0b1120`, `carpeta` `#111827`, `papel` `#ffffff`, `boli` `#cc2229`, `hecho` `#00b87c` and `tinte` `#f0f1f2`.
- It also gets `--font-display` (Fraunces) and `--font-text` (Atkinson Hyperlegible Next), with the landing's two `@font-face` blocks. `--font-sans` is not touched, since that would change Legacy.
- The new interface is marked by the class `ui-new` on `html`, set while a new dashboard is mounted and removed after. On the class, and never outside it, the font becomes `--font-text` and the 80% root font size no longer applies, because Atkinson at that size is too small to read. The font size setting and the colorblind filter work in both.
- `PenCheck.tsx` mirrors the landing's `PenCheck.astro`, with the same path, the draw animation and its reduced motion rule. The landing already notes that a change to the path needs both repos, and `CLAUDE.md` here says the same.
- Ruled paper and grain become classes in `index.css`, `rc-paper` and `rc-grain`, with the landing's SVG tiles as background images and never a filter.

### Docs

- `CLAUDE.md` explains the split, that `src/legacy/` is frozen and what frozen means, where the preferences live, and the `ui-new` class. File paths that moved are updated.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| preferences | Account over browser, no choice means the default, demo accounts never send, a failed save goes back | `npx vitest run src/context/UiPreferencesContext.test.tsx` exits 0 |
| pen | The path matches the landing's and is shown whole when not animated | `npx vitest run src/components/PenCheck.test.tsx` exits 0 |
| types | The project type-checks | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| build | The production build succeeds | `npm run build` exits 0 |

The person also opens the app and checks that Legacy looks the same as before, on desktop and phone, light and dark.

## Out of scope

- Anything a user can see, including the row in Settings (part 2).
- Changing how Legacy looks or works, or cleaning up its code beyond the move.
- The backend, which has its own spec.
