# Copy purge: long texts, long dashes and «» quotes

## Context

Some user-facing texts in the app run long, and the copy mixes styles: long dashes (`—`, `–`) and Spanish angle quotes (`«»`, added recently in the Connect AI guide). The person wants short, plain copy: no long dashes, straight double quotes (`"`) instead of `«»`, and no paragraph-length texts where a sentence does.

## Requirements

### Rules for user-facing text

User-facing text is every string a user can see or hear: the `translations` objects of each component, the Connect AI `STEPS`, JSX text, and `aria-label`, `title`, `placeholder` and `alt` values, toasts, and `confirm()` titles and messages.

1. **No long dashes.** No `—` or `–`. Rewrite with a comma, a colon, a period or parentheses, whichever reads naturally. A range uses "a" / "to" or a plain hyphen ("8 a 72", "8-72").
2. **Straight double quotes.** `«` and `»` become `"`. Inside a double-quoted JS string, write the string with single quotes or a template literal rather than escaping, if that reads better.
3. **Short.** Say one thing, once. Guides:
   - button labels, tab names, titles: a few words;
   - toasts and inline errors: one short sentence, ideally under 80 characters;
   - descriptions, hints, empty states, onboarding steps: one or two short sentences, ideally under 120 characters;
   - nothing over 160 characters, except the legal pages (`TermsPage`, `PrivacyPage` or wherever the terms and privacy texts live), which keep their content (rules 1 and 2 still apply there).
   When shortening, keep the meaning and any information the user needs (a limit, a consequence, where to find something). Cut repetition, filler ("Por motivos de seguridad, ..." can often be shorter) and explanations of how things work internally.
4. Spanish and English stay equivalent: shorten both, same tone as today ("tú", casual English).

Not in scope: code comments, `CLAUDE.md`, specs, commit messages, test names. They may keep long dashes. (Tests that assert a text change with it.)

### A check that keeps it this way

`src/copyStyle.test.ts`, run by `npm run test`, parses every `.ts`/`.tsx` file under `src/` except `*.test.*` with the TypeScript compiler API (`typescript` is already a dev dependency) and fails, listing file, line and text, when:

- any string literal, template literal part or JSX text contains `—`, `–`, `«` or `»`;
- a string that is a property value inside an object literal bound to a `const` named `translations` or `STEPS` (at any depth, including arrays), or a JSX text, is longer than 160 characters, unless the file is in a short allow-list at the top of the test (the legal pages), each entry with a one-line reason.

Comments are not string literals, so they never trip it.

### Docs

- `CLAUDE.md`: a short "Copy style" section with the three rules and a pointer to `copyStyle.test.ts`.

### Tests

- `copyStyle.test.ts` itself, plus a small case proving it catches each rule (e.g. run its checker function on an inline source string with a `—`, a `«`, and a 161-character translation).
- Existing tests that assert changed texts are updated to the new texts.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| tests-pass | The whole suite passes, copy check included | `npm run test` exits 0 |
| types | Type-check passes | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |

## Out of scope

- The landing (`redcheck-landing/specs/copy-purge.md`) and the MCP server's pages and tool texts (`redcheck-mcp/specs/copy-purge.md`).
- Backend messages and emails.
- Changing what any feature does.
