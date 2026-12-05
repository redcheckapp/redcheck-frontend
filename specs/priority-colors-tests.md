# Spec: tests for priorityColors.ts

## Context

`src/utils/priorityColors.ts` drives the "sort by priority" toggle and every priority badge, but has no tests.

## Requirements

1. Add `src/utils/priorityColors.test.ts`, following the existing utils tests (`chartTicks.test.ts`, `cookies.test.ts`): explicit imports from `vitest`, no globals.
2. `sortTasksByPriority`:
   - orders HIGH, then MEDIUM, then LOW;
   - is stable: tasks with the same priority keep their relative order;
   - returns a new array and leaves the input untouched;
   - handles an empty list.
3. `PRIORITY_ORDER` is `["HIGH", "MEDIUM", "LOW"]`.
4. `getPriorityColor` returns an object with `bg`, `text`, `dot` and `border` for each of the three priorities, and different `dot` classes for each.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| tests-pass | The whole suite passes, new tests included | `npm run test` exits 0 |
| lint-clean | No lint errors | `npm run lint` exits 0 |

## Out of scope

- Changing `priorityColors.ts` itself. If a test reveals a bug, describe it in the final summary instead of fixing it.
