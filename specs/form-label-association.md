# Spec: associate form labels with their fields

## Context

Several forms render a `<label>` next to its field without linking them. Screen readers can't tell which label belongs to which field, clicking a label doesn't focus its field, and tests can't use `getByLabelText`. This was already noted as pending in this repo's CLAUDE.md.

## Scope

16 labels without `htmlFor`:

| File | Form | Labels |
|---|---|---|
| `src/components/TaskItem.tsx` | edit task | title, description, deadline, priority |
| `src/components/OverdueTaskRow.tsx` | edit overdue task | title, description, deadline, priority |
| `src/components/SubjectSection.tsx` | edit subject | name, description |
| `src/components/SubjectSection.tsx` | new task | title, description, deadline, priority |
| `src/pages/DashboardPage.tsx` | new subject | name, description |

## Requirements

1. Every label in the table gets `htmlFor` pointing to the `id` of its own field (`input` or `select`).
2. Ids must be unique on the page. These components render once per task or subject, so ids come from React's `useId()` (one call per component, plus a per-field suffix). No hardcoded ids.
3. Nothing changes visually: class names and markup structure stay as they are, apart from the new attributes.
4. New tests check the association with `getByLabelText` for the edit forms of `TaskItem` and `OverdueTaskRow`, following the existing test conventions (see `src/test/setup.ts` and the existing `*.test.tsx` files).

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| tests-pass | The whole test suite passes, new tests included | `npm run test` exits 0 |
| lint-clean | No lint errors | `npm run lint` exits 0 |
| no-new-type-errors | No new TypeScript errors | Manual: `npx tsc -b --noEmit` shows only the pre-existing `LoginPage.tsx` error |

## Out of scope

- The pre-existing type error in `src/pages/LoginPage.tsx` (`locale` prop on `GoogleLogin`).
- Labels inside `RecurrenceFieldset` and any other accessibility work.
- Changing `package.json` or adding dependencies.
