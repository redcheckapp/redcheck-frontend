# Day history: a bare past-day banner

## Context

After using the day history in production, the person wants less text above a past day. The banner on top of `DayHistoryView` says "This is how your day ended" (or "Reconstructed day" with an explanation), and a summary line under it says "1 of 4 completed · 2 overdue". Hotfix on `main`. Everything else in `day-history-view.md`, `day-history-polish.md` and `day-picker.md` still holds.

## Requirements

1. The banner shows only the lock icon with "Read only" on the left and the "Back to today" button on the right. It keeps the current quiet look: small gray text, no card.
2. Removed:
   - the "This is how your day ended" and "Reconstructed day" titles, and their icons;
   - the explanation under a reconstructed day;
   - the summary line, "X of Y completed" and "· N overdue".

   Their unused translations and imports go too. A reconstructed day looks like a live one.
3. Unchanged: the empty-day message ("You had no tasks this day"), the subject list, the overdue section, and which subjects are hidden in `LIVE` snapshots.
4. `DayHistoryView.test.tsx` checks the banner: it has "Read only" and "Back to today", and none of the removed texts, for live and reconstructed days alike. Tests that relied on the removed texts are updated.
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

- The backend: it still stores and serves `source`; only the view stops showing it.
- The day navigator and the date picker.
