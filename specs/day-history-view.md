# Spec: day history view (flip back through past days)

## Context

Users want to look back at past days like flipping back pages in a paper planner: how their task list ended each day, with completed tasks ticked, pending ones unticked, and the overdue ones they had. A past day is a final photo: nothing in it can be changed. Only today is editable.

The backend stores one immutable snapshot per user and day and serves it read-only (`redcheck-backend/specs/day-snapshots.md`):

- `GET /tasks/history` returns `{ firstDate, lastDate }`, both null when the user has no history.
- `GET /tasks/history/{date}` returns `{ date, source, capturedAt, summary, subjects }`. `source` is `LIVE` (captured when the day ended) or `RECONSTRUCTED` (rebuilt from data for days before the feature existed, an approximation). Each task has a `status`: `COMPLETED`, `PENDING` or `OVERDUE`. It returns `404` when there is no snapshot.

`/tasks` is already proxied in `nginx.conf`. The calendar (`AgendaView`) is not part of this work and keeps working as it does.

## Requirements

### Where it lives

1. History is shown in the same Tasks panel as today's list (the center column on desktop, the Tasks tab on mobile), not on a separate page. A date header (`DayNavigator`) sits on top of the list, on today as well: `‹  Thursday, 3 Dec  ›`, with the date in the user's language.
2. On today, the header shows "Today" and `›` is disabled. `‹` is enabled when `lastDate` is not null.
3. Going back swaps today's list for `DayHistoryView`. Today's state (inline forms, search, sort) stays in `DashboardPage` and is there again on return. Entering history exits task and subject selection mode.

### The photo

4. `DayHistoryView` shows the snapshot laid out like today's list: the overdue section on top (red, as `OverdueSection`), then each subject with its tasks. Completed tasks show a ticked checkbox and pending ones an empty one, using the user's checkbox shape and icon settings.
5. A summary line on top: "5 of 8 completed · 2 overdue".
6. A day with no tasks shows its own empty state ("You had no tasks this day").
7. A banner says what the page is, and has a "Back to today" button:
   - `LIVE`: "This is how your day ended · Read only".
   - `RECONSTRUCTED`: "Reconstructed day · Read only", with a line explaining it was rebuilt from your data because history didn't exist yet, so it may not match exactly how the day ended. It must be clear it is not an exact photo.
8. A slightly muted background on the panel while in history, so it reads as an archived page.

### Read only by construction

9. `DayHistoryView` and its row component (`SnapshotTaskRow`) render no control that changes anything: checkboxes are plain elements, not buttons or inputs; there are no edit or delete icons, add-task forms, inline edit, selection mode, long-press, drag or context actions. The only interactive elements are navigation (`‹`, `›`, jump to date, back to today).
10. Neither component imports any mutation function from `src/api/` (create, update, toggle, delete, restore). They only read from `src/api/historyApi.ts`, which has only `getHistoryBounds()` and `getDayHistory(date)`.
11. Search, the sort toggles, the "Select" button and the bulk toolbar are hidden while in history.

### Navigation (both)

12. Day by day, like a paper planner: `‹` goes to the previous day, `›` to the next, and from yesterday `›` returns to today. `‹` is disabled on `firstDate`.
13. A jump-to-date button in the header opens a native `<input type="date">` (same `showPicker()` approach as `AgendaView`), limited to `firstDate` through today. Picking today returns to today.
14. The current day is in the URL as `?day=YYYY-MM-DD` on `/dashboard`. Entering history pushes one browser history entry, and later flips replace it, so the browser or Android back button returns to today in one step. Reloading keeps the day. A missing, malformed, future or out-of-range `day` falls back to today.
15. Bounds are fetched once when the dashboard loads, without blocking it (a failure just leaves `‹` disabled). Fetched days are cached in memory for the session, and the previous day is prefetched after showing one, so flipping back feels instant. While a day loads, a skeleton shaped like the list is shown. If the request fails, an error state with a retry button is shown.

### Desktop

16. `←` and `→` go to the previous and next day, and `T` returns to today, only when focus is not in an input, textarea, select or contenteditable, no modal or the command palette is open, and the event was not already handled (`defaultPrevented`). Escape in history returns to today, as part of the dashboard's existing Escape cascade.
17. Command palette actions: "Previous day", "Go to date…" (opens the date picker) and, while in history, "Back to today".

### Mobile

18. A horizontal swipe on the Tasks panel flips the page: swiping right goes back a day, swiping left goes forward. It triggers only when the horizontal movement is at least 60px and at least 1.5 times the vertical movement, and touches that start within 24px of either screen edge are ignored (system back gesture and the drawer). The swipe decision is a pure function in `src/utils/dayHistory.ts` so it can be tested. Hand-rolled touch handlers, like `AgendaView`'s swipe; no gesture library.
19. Flipping plays a short page-turn transition in the direction of travel (CSS transform and opacity, under 250ms), turned off under `prefers-reduced-motion`. A short vibration through `triggerHapticFeedback` when haptic feedback is enabled.
20. The date header stays at the top of the panel while scrolling (`sticky`), and the `‹`/`›` buttons stay visible so the swipe is not the only way.

### Text and docs

21. Every string in Spanish and English through `LanguageContext`.
22. `CLAUDE.md` gets a short "Day history" note: where it lives, why it is read only by construction, and the URL and navigation rules.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| history-utils | Date stepping and clamping to bounds, `?day=` parsing with fallbacks, and the swipe decision (threshold, direction, ratio, edge zones) | `npx vitest run src/utils/dayHistory.test.ts` exits 0 |
| history-view | Renders sections, ticked and unticked tasks, summary, empty day, both banners; has no button, input or checkbox control besides navigation | `npx vitest run src/components/DayHistoryView.test.tsx` exits 0 |
| navigator | Disabled `‹` and `›` at the bounds, Today label, back to today, keyboard shortcuts ignored inside inputs | `npx vitest run src/components/DayNavigator.test.tsx` exits 0 |
| types | The project type-checks | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| build | The production build succeeds | `npm run build` exits 0 |

## Out of scope

- Any change to `AgendaView` (the calendar), including links from a past calendar day to its photo.
- Searching, filtering or sorting inside a past day.
- Looking at future days.
- Statistics or charts over the history.
- Exporting or sharing a day.
- The backend (see `redcheck-backend/specs/day-snapshots.md`).
