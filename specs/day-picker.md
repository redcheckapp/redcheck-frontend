# Day history: an in-app date picker

## Context

The day navigator's "Go to a date" button opens the browser's native date picker (a hidden `<input type="date">` and `showPicker()`). It doesn't match the app's look, it can't be styled, and the browser places it, sometimes partly off screen. This spec replaces it with a small calendar popover drawn by the app. Everything else in `day-history-view.md` and `day-history-polish.md` still holds.

## Requirements

1. **New `src/components/DayPicker.tsx`**: a month calendar in a popover anchored to the navigator's calendar button.
   - It opens inward: below the button, aligned to the button's right edge so it grows toward the panel, never past the screen. If there isn't room below, it opens above. Its width never exceeds the viewport minus a small margin.
   - Same look as the rest of the app: `bg-white dark:bg-gray-900`, a light border, `rounded-2xl`, `shadow-xl`. A header with the month and year and ‹ › buttons for the previous and next month. Weekday initials. Day cells are `rounded-xl` buttons. The selected day is filled red (`bg-red-500 text-white`), today has a red outline, and days outside the range are faded and disabled. A footer button goes back to today.
   - Days from `bounds.firstDate` up to today can be picked. Earlier and later days are disabled, and month navigation stops at the months holding those limits.
   - The week starts on the same weekday that `AgendaView` uses for each language. Month and weekday names come from the locale (`es-ES` or `en-US`).
   - Picking a day navigates there, or to today if it is today, and closes the popover.
   - It closes on a click outside, on Escape, and after picking. Escape closes only the popover; it doesn't also leave the past day.
   - Keyboard: focus goes to the selected day when it opens. Arrow keys move by a day or a week, Page Up and Page Down by a month, Enter or Space picks. Focus returns to the calendar button when it closes.
   - Accessible: `role="dialog"` with a label, and the grid's day buttons have full-date `aria-label`s.
2. **`DayNavigator.tsx`** renders `DayPicker` instead of the hidden native input. The popover is controlled from outside: `pickerOpen` and `onPickerOpenChange` props replace `dateInputRef`. The ←/→/T shortcuts are off while it is open.
3. **`DashboardPage.tsx`**: the command palette's "Go to date…" opens the same popover through that state. The Escape cascade closes the popover first.
4. **`src/utils/dayHistory.ts`**: `openDatePicker` is removed. A pure helper `monthGrid(year, month, weekStartsOn)` returns the ISO dates of the weeks shown for that month, including the days that pad the first and last week.
5. **Tests**:
   - `dayHistory.test.ts` covers `monthGrid`: the first weekday, padding, and a 6-week month.
   - `DayPicker.test.tsx` covers: picking a day; disabled days outside the range; month navigation limits; Escape and a click outside closing it; and the arrow keys.
   - `DayNavigator.test.tsx` replaces the native-input test with picking through the popover.
6. `CLAUDE.md`'s "Day history" note is updated to match.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| day-picker | The picker tests pass | `npx vitest run src/components/DayPicker.test.tsx` exits 0 |
| navigator | The navigator tests pass | `npx vitest run src/components/DayNavigator.test.tsx` exits 0 |
| helpers | The helper tests pass | `npx vitest run src/utils/dayHistory.test.ts` exits 0 |
| types | Type-check passes | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| build | The build succeeds | `npm run build` exits 0 |

## Out of scope

- `AgendaView`'s own jump-to-date picker.
- Marking which days have tasks inside the picker.
- The backend.
