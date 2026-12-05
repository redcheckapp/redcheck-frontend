# Spec: tests for feedback.ts

## Context

`triggerHapticFeedback` in `src/utils/feedback.ts` must never throw and must report whether the browser accepted the vibration. It has no tests.

## Requirements

1. Add `src/utils/feedback.test.ts`, following the existing utils tests: explicit imports from `vitest`, no globals.
2. Cover these cases, stubbing `navigator.vibrate` per test and restoring it afterwards so tests don't leak into each other:
   - no Vibration API at all: returns `false`;
   - the browser accepts: returns `true`, and `vibrate` was called with the default 40 ms;
   - a custom duration is passed through;
   - the browser rejects (`vibrate` returns `false`): returns `false`;
   - `vibrate` throws: returns `false` and doesn't throw.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| tests-pass | The whole suite passes, new tests included | `npm run test` exits 0 |
| lint-clean | No lint errors | `npm run lint` exits 0 |

## Out of scope

- Changing `feedback.ts` itself, or `src/test/setup.ts`.
