# Cuaderno; urgency in color and no scrollbars

## Context

Cuaderno (`specs/notebook-dashboard.md`) shows every deadline in the same quiet gray, and only overdue tasks and high priority have some red. The person tried it and said everything looks equally important, so the list doesn't help them decide. In Legacy the deadline had a color for how close it was, and they miss it. They also asked for the agenda's scrollbar to go.

This replaces what the earlier spec says about red and priority having no other colors.

## Requirements

### Deadlines

- The deadline of a pending task is a small label with a tinted background, and its color says how close it is, as in Legacy. Today is red, tomorrow yellow and the day after tomorrow green. Later dates stay as quiet text.
- An overdue task stands out more than one due today, with a solid red label and white text.
- The day after tomorrow is written "Pasado mañana" / "Day after tomorrow" instead of the name of the weekday.
- Completed tasks have no urgency color.
- The words always say the same as the color, so the color is never the only signal.
- Days count by the calendar and not by hours; at 23:00, something due at 9:00 the next morning is tomorrow.

### Priority

- High priority is an orange label with its flag, a different color from the deadline's, as in Legacy. Low priority is a gray label. Medium shows nothing.

### Everywhere

- Labels look the same while planning, in Focus Mode, in both orders and on phones, in light and dark, with a contrast of at least 4.5 to 1 between text and background.
- Radius is 2 to 4px, with no pills and no uppercase. They wrap to the next line when they don't fit, and are never cut off.
- The rest of the row stays quiet, so the labels are what stands out.

### Scrollbars

- The calendar, the task list and the margin of Focus Mode show no scrollbar. They still scroll with the wheel, the finger and the keyboard.

### Tests and docs

- The test that switches interface in `DashboardPage.test.tsx` waits long enough for the interface to load on a busy machine. It failed once for waiting only a second.
- `CLAUDE.md` says what each color means and why it is there, so nobody makes the list gray again.
- The agent takes screenshots with a demo account and tasks that are overdue, due today, tomorrow, the day after and later, and with high and low priority; planning and Focus Mode in light and dark at 1440 by 900, Day view, and the Tasks tab at 360 by 800. It checks them against this spec before finishing.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| days | A deadline is overdue, today, tomorrow, the day after or later by calendar days | `npx vitest run src/utils/deadlines.test.ts` exits 0 |
| labels | Each case has its own color and words, completed tasks have none, and priority has its own | `npx vitest run src/notebook/TaskRow.test.tsx` exits 0 |
| setting | Changing the interface still works, with a longer wait | `npx vitest run src/pages/DashboardPage.test.tsx` exits 0 |
| types | The project type-checks | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| build | The production build succeeds | `npm run build` exits 0 |

## Out of scope

- Legacy, and the colors of subjects in the calendar.
- Sorting tasks by urgency on their own; the "Fecha límite" and "Prioridad" buttons already sort.
- The release (part 3).
