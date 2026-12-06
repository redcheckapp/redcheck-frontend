# One date picker for the agenda and the day history

## Context

There are two "jump to a date" calendars that look alike but aren't the same:

- the agenda header's (`AgendaView.tsx`, an inline `DatePickerPopover`);
- the day navigator's (`DayPicker.tsx`, `specs/day-picker.md`).

They differ in size, cell shape, today's marking, keyboard support and placement. Only `DayPicker` has the "Today" button at the bottom, which the person finds very useful. The person wants both to be exactly the same, keeping `DayPicker`'s design.

## Requirements

1. **`DayPicker` works without limits.** `min` and `max` become optional: without them every day can be picked and month navigation never stops. The day history still passes `min` = first snapshot and `max` = today, so it behaves as before. `today` stays required; it marks today and is where the "Today" button goes. Nothing else about `DayPicker` changes: look, portal and placement, keyboard, Escape, click outside, and the "Today" button.
2. **The agenda uses `DayPicker`.** `AgendaView`'s header calendar button opens `DayPicker`:
   - anchored to that button;
   - `selected` is the agenda's current date and `today` is today;
   - no `min` or `max`.

   Picking a day calls the existing `handleJumpToDate`. Picking today, including with the "Today" button, jumps to today.
3. **`DatePickerPopover` is deleted** from `AgendaView.tsx`, together with anything only it used. Nothing else in `AgendaView` changes: the header's ‹ Today › buttons, the views and the grid stay as they are.
4. **Escape on the agenda's picker** closes only the picker, as it already does in the day history. It must not also trigger the dashboard's Escape cascade.
5. **Tests**:
   - `DayPicker.test.tsx` covers a picker without limits: no disabled days, and month navigation never disabled.
   - A new `AgendaView.test.tsx`, with its APIs mocked, covers:
     - the header button opens `DayPicker` (a dialog with "Go to a date");
     - picking a day moves the agenda to it;
     - its "Today" button goes back to today.
   - The existing `DayPicker` and `DayNavigator` tests still pass.
6. `CLAUDE.md` says there is one date picker, `DayPicker`, used by both.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| day-picker | The picker tests pass | `npx vitest run src/components/DayPicker.test.tsx` exits 0 |
| navigator | The navigator tests pass | `npx vitest run src/components/DayNavigator.test.tsx` exits 0 |
| agenda | The agenda tests pass | `npx vitest run src/components/AgendaView.test.tsx` exits 0 |
| types | Type-check passes | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| build | The build succeeds | `npm run build` exits 0 |

## Out of scope

- Any other change to the agenda (views, grid, the ‹ Today › header buttons).
- Marking days with tasks or events inside the picker.
