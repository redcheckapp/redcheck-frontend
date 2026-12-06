# Day history: same panel background as today

## Context

On a past day the Tasks panel gets a different background: `bg-gray-50` in light mode and `#0c1321` in dark mode, instead of today's `bg-white` / `dark:bg-gray-900` (`specs/day-history-polish.md`). The sticky day navigator matches it with `bg-gray-50/95` / `dark:bg-[#0c1321]/95`. The person finds the darker panel jarring when flipping back a day and wants the background not to change. The "Read only" line already says the day is in the past.

## Requirements

1. The Tasks panel in `DashboardPage.tsx` has the same background on a past day as on today: `bg-white dark:bg-gray-900`, in both themes.
2. The sticky day navigator on a past day uses that same background, at 95% opacity with its blur, so it blends with the panel: `bg-white/95 dark:bg-gray-900/95`.
3. Nothing else changes: the history content, the banner, the navigator's behavior and today's list.
4. The comment above the panel and `CLAUDE.md` no longer describe a muted panel in history.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| types | Type-check passes | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| build | The build succeeds | `npm run build` exits 0 |

## Out of scope

- The calendar column, the page background and `AgendaView`.
