# Cuaderno; the classic logo and fewer lines

## Context

The person tried Cuaderno (`specs/notebook-dashboard.md`) and asked for two changes. The index lost RedCheck's logo, replaced by a loose pen check, although Design direction in `CLAUDE.md` says the logo stays. The ruled paper of Focus Mode has a line under every line of text, so one task takes four or five and the page feels saturated.

They chose one line per task from three options. This replaces what the earlier spec says about ruled paper and about the text sitting on its rules.

## Requirements

### Logo

- The index shows the classic logo, a red (`#cc2229`) rounded square with a thick white check, like the one in Legacy and login.
- With labels, "REDCHECK" goes beside it in heavy type, and the bell still fits in the 200px. With icons only, the square goes alone, centered. The phone's drawer shows both.
- The logo goes to today's list when pressed, and has an accessible name.
- The hand-drawn check stays for its other uses, such as finishing the day.

### Lines

- In Focus Mode and on phones, one 1px rule separates each task from the next, in both orders. No rule crosses or underlines the text inside a task.
- Each subject's heading, and "Atrasadas" and "Fuera del plan", have one rule under the heading and its description. Space separates a group from the previous one, with no empty ruled lines.
- The title, subject, description and reason of a task sit closer together than now, so they read as one thing and more tasks fit on the screen. Titles stay at 18px and the rest at 14px at the normal font size.
- The rules keep the soft 12% color, in light and dark. The font size setting still works, and nothing overlaps at the largest size.
- Touch targets stay at 44px or more on phones.
- The planning column and the calendar do not change.
- The ruled paper CSS (`.rc-ruled`, `--rc-line`, `--rc-paper-rule`) goes away with its last use, and `CLAUDE.md` describes the new rule in its place.

### Screenshots

- The agent takes the screenshots again with a demo account and checks them against this spec before finishing; planning and both orders of Focus Mode in light and dark at 1440 by 900, the largest font size, and the Tasks tab and the drawer at 360 by 800.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| logo | The index shows the classic logo, with the name only when it has labels, and it goes to today | `npx vitest run src/notebook/NotebookIndex.test.tsx` exits 0 |
| lines | No ruled paper is left in the notebook | `npx vitest run src/notebook/style.test.ts` exits 0 |
| types | The project type-checks | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| build | The production build succeeds | `npm run build` exits 0 |

## Out of scope

- Legacy, and anything else in Cuaderno.
- The release (part 3).
