# New interface, part 2; the Cuaderno dashboard

## Context

Part 1 (`specs/notebook-base.md`) separated the dashboard's logic from its markup and brought in the landing's fonts, colors and pen. This part builds the new dashboard, "Cuaderno", so the person can use it for real before the rest of the app follows.

RedCheck's dashboard has two moments, and that is on purpose.

1. **Planning.** The calendar is big and in the center with everything on it, and all the tasks are beside it. Seeing both at the same time is what makes planning possible.
2. **Working.** Once the plan is clear, Focus Mode takes the noisy calendar away and leaves the tasks.

Cuaderno keeps both moments and makes each one better at its job. On desktop the calendar and the tasks are never in separate views while planning, and no calendar shows in Focus Mode.

## Requirements

### Desktop, planning

This is how the dashboard opens.

```
+--------+--------------------------------------+----------------------+
| index  |  December 2026      Day Week Month   |  Today      [Focus]  |
|        |  +----+----+----+----+----+----+---+ |  By subject | Plan   |
| Today  |  |    |    |    |    |    |    |   | |                      |
| Rout.  |  +----+----+----+----+----+----+---+ |  Overdue             |
| Notes  |  |    |    |    |    |    |    |   | |  [ ] Networks lab    |
| Trash  |  +----+----+----+----+----+----+---+ |                      |
|        |  |    |    |    |    |    |    |   | |  Statistics          |
| AI     |  +----+----+----+----+----+----+---+ |  [ ] Study unit 4    |
| Set.   |                                      |  + Add task          |
+--------+--------------------------------------+----------------------+
```

- **Index**, on the left. Only navigation; Today, Routines, Notes, Trash, Connect AI, Settings and Log out, plus the notifications bell. 200px wide with labels, or 64px with icons only, which is how it starts below 1280px. The person can switch between both.
- **Calendar**, in the center. It takes all the width the other two leave, so on a 1440px screen it is at least 780px, against about 620px today. It keeps its Day, Week and Month views and everything it does now, including creating, editing and dragging tasks.
- **Tasks**, on the right. A column about 420px wide with the whole list, scrolling on its own.
- Below 1024px wide the calendar gets narrower before the tasks do, and nothing is ever cut off without a way to reach it.

### Desktop, Focus Mode

```
+----+-----------------------------------------------+-----------------+
| i  |   < Thursday, 3 December >   [Back to plan]   |  3 of 8 done    |
| n  |                                               |                 |
| d  |   Good morning, Paco                          |  Consistency    |
| e  |   By subject | Plan                           |  (heatmap)      |
| x  |                                               |                 |
|    |   Overdue                                     |  Notes          |
|    |   [ ] Networks lab                  Tuesday   |                 |
|    |   ------------------------------------------  |                 |
|    |   Statistics                                  |                 |
|    |   [ ] Study unit 4                    18:00   |                 |
+----+-----------------------------------------------+-----------------+
```

- The calendar leaves and the list becomes the page, on ruled paper, centered and at most 760px wide, with larger text. The index goes to icons only.
- The greeting is the one place in the dashboard with Fraunces, at about 40px.
- A quiet margin on the right has today's progress, the consistency heatmap and the way into Notes. It hides below 1280px. There is no month grid or any other calendar here.
- A button that is always in view, "Modo Foco" / "Focus Mode" while planning and "Volver a planificar" / "Back to planning" in focus, switches between both moments. The command palette action does too.
- The switch is one movement under 400ms, instant under reduced motion. The list keeps its scroll, search, open form and selection, since it is the same list.

### The list

- **Overdue first**, above the subjects, and not at the bottom as in Legacy.
- **Two orders** for the same tasks, in a selector on top. "Por asignatura" / "By subject" groups them as today. "Plan de hoy" / "Today's plan" is one single list in SmartCheck's order.
- **Today's plan** replaces the SmartCheck modal here. The risk level and the support message go on top, then the tasks, each with its number drawn by hand, its subject and SmartCheck's reason under it. Pending tasks the plan does not include go last, under "Fuera del plan" / "Not in the plan". An overdue task keeps its place in the plan and says it is overdue.
- With no plan yet, that order shows a short line and the button to ask for one, disabled with its reason when nothing is pending. While SmartCheck works it says so, and the list stays usable. When the plan is ready the view does not change by itself; the selector shows a mark until it is opened.
- When the dashboard loads it reads today's plan once with `getTodaysAnalysis`, without blocking. A 404 or any failure means no plan. Today the plan is lost on reload even though the backend has it.
- Everything the current list does still works; search, sorting, adding, editing, routines per subject, bulk selection of tasks and subjects, archived subjects, swipe on rows, long press, undo after deleting, and the day history with its URL, keys and swipe. Sorting and subject selection only apply to "By subject".

### Phones

- The three tabs stay; Tasks, Calendar and Progress. Tasks is the Focus Mode page with overdue first and the selector, and Progress has what the desktop margin has.
- The menu opens the index as a drawer, with the same gestures as now.
- Touch targets are at least 44px.

### Look

- The app is a daily tool, so it is dense, calm and legible. The landing's giant type, colored bands and scroll effects do not come here.
- Light mode is papel with tinte for secondary areas, and dark mode is mesa with carpeta. Areas are separated by 1px rules at 12%, not by floating cards. No shadows except on what really floats, such as menus and dialogs.
- Text is Atkinson, 16px for tasks while planning and 18px in Focus Mode, never under 12px at the normal font size. Sizes go through the `--text-*` tokens or `--rc-font-scale`, so the font size setting reaches all of them, calendar chips included.
- Radius is 2 to 4px. Labels are in sentence case, with no uppercase or wide tracking.
- **Red** is what needs attention, which is overdue tasks, high priority, the current time and the main button. Boli on mesa only reaches 3.4 to 1, so in dark mode overdue is a boli mark beside text in papel, never small red text.
- **Green** is done. Subject colors stay in the calendar because they are data. Selection uses the text color at 8% with a border, not blue, and priority low and medium need no color.
- **The pen.** Completing a task strikes its text in boli, once, by hand, following the text when it wraps; then the text drops to 64% and the box fills in hecho. The person's checkbox shape and icon still apply. Finishing the last task draws the large check, in place of the confetti. A page that loads with completed tasks shows them already struck, without animation. Haptics stay as they are.
- Paper rules sit under the text while the font size setting changes, so the spacing between rules follows the text's line height. While planning there is no ruled paper, since the calendar already has its lines.

### Trying it

- Settings, Appearance, gets "Interfaz" / "Interface" with "Nueva" / "New" and "Legacy". The row is in the Settings of both interfaces, so there is always a way back.
- Until part 3 only admins see it (`isAdmin`), plus everyone in a development build. For anyone else Legacy is used whatever is stored. One constant, `NEW_UI_RELEASED`, controls this.
- The layout choice between "Cuaderno" and "Clásica" does not show yet, as "Clásica" arrives in part 3.
- Dialogs, Trash, Routines, login and the other pages keep their current look for now. It will clash with the new dashboard, and that is expected.

### Code

- The new interface lives in `src/notebook/` and uses `useDashboard`. It imports nothing from `src/legacy/`, and Legacy imports nothing from it.
- The calendar's rules (dates, past days, dragging, placing tasks by hour) go to shared hooks or utils that both calendars use, without changing how Legacy's behaves. Only the markup is new. The traps listed in `CLAUDE.md` for the calendar apply here too.
- Text is in Spanish and English and follows the copy style.

### Screenshots

- Nothing here is done until it has been seen. The agent runs the app with a demo account and takes screenshots into `.screenshots/` (git ignored) of planning, Focus Mode by subject and Focus Mode by plan, in light and dark, at 1440 by 900, and of the Tasks tab at 360 by 800.
- It opens them, checks them against this spec, fixes what fails and lists them in the report. If the backend or a browser is not available, it stops and says so.

### Docs

- `CLAUDE.md` describes Cuaderno and says why the calendar and the tasks are together while planning, so nobody separates them later.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| two-moments | It opens with the calendar and the list both visible, Focus Mode removes the calendar and keeps the list, and going back restores it with the search and open form intact | `npx vitest run src/notebook/NotebookDashboard.test.tsx` exits 0 |
| list | Overdue first, both orders, tasks outside the plan last, no plan yet, and a plan read on load | `npx vitest run src/notebook/TaskList.test.tsx` exits 0 |
| pen-strike | Completing strikes once, tasks loaded as completed are struck without animation, and the checkbox settings apply | `npx vitest run src/notebook/TaskRow.test.tsx` exits 0 |
| setting | The row shows for admins only until release, and changing it switches the interface without loading the data again | `npx vitest run src/pages/DashboardPage.test.tsx` exits 0 |
| separate | Neither interface imports from the other, and `src/notebook/` has no `rounded-2xl`, `uppercase`, `bg-gradient` or `gray-` classes | `npx vitest run src/notebook/style.test.ts` exits 0 |
| types | The project type-checks | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| build | The production build succeeds | `npm run build` exits 0 |

## Out of scope

- The release (part 3), with the default, the notice, "Clásica" in the new style, and the other screens.
- Dragging a task from the list onto the calendar. It fits planning well, so it is worth its own spec after trying this.
- New backend endpoints, and any change to what SmartCheck returns.
- Changing Legacy, apart from the new row in Settings.
