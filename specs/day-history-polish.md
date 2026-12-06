# Day history: polish after the first hands-on review

## Context

The day history view (`specs/day-history-view.md`) was tried with sample data, and three things didn't fit how the rest of the app looks. This spec changes only those three; everything else in `day-history-view.md` still holds.

## Requirements

1. **No visible scrollbar in the calendar.** The agenda column (`AgendaView`, inside the dashboard's BLOCK 1 `<main>`) shows a scrollbar. It must be hidden in every browser (`scrollbar-width: none` and `::-webkit-scrollbar { display: none }`) for that element and everything inside it, while scrolling by wheel, trackpad, touch and keyboard keeps working. Done from `DashboardPage.tsx` on that wrapper, without changing `AgendaView.tsx`.
2. **Overdue at the bottom of a past day, like today's list.** `DayHistoryView` shows the subjects first and the overdue section last, in the same order today's list uses (subjects, then `OverdueSection`). This replaces "Overdue section on top" from `day-history-view.md`. Every subject in the snapshot is listed, as today's list does, even when all its tasks that day were overdue (it then shows the empty "No tasks" line).
3. **No colored dot before a subject's name in a past day.** The subject header shows just the name, like today's list.
4. `DayHistoryView.test.tsx` checks the new order (a normal task comes before an overdue one) and that subject headers have no dot.
5. `CLAUDE.md`'s "Day history" note is updated to match.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| history-view | The history view tests pass | `npx vitest run src/components/DayHistoryView.test.tsx` exits 0 |
| types | Type-check passes | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| build | The build succeeds | `npm run build` exits 0 |

## Out of scope

- Any other change to `AgendaView` (its look and behaviour stay as they are).
- The backend and the sample data.
