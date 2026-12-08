# Copy colons: undo the colons the copy purge added

## Context

The copy purge (`specs/copy-purge.md`, PR 40) replaced long dashes with colons in a few texts. The person finds that just as mechanical as the dashes, so those texts get a period, a comma or a semicolon instead, or are rewritten so they read naturally.

## Requirements

Rewrite these texts in both languages, keeping their meaning and the same tone.

- `DeveloperPage.tsx` `subtitle` ("Solo visible para ti" / "Only visible to you", then what the page holds).
- `DeveloperPage.tsx` `usersFootnote`, which defines "Activos" and "Usan la app" (and the English pair) with a colon after each name.
- `DeveloperPage.tsx` `aiFootnote`, whose last sentence starts "Cada análisis" / "Each analysis" followed by a colon.

Any other user-facing text in `src/` with a colon added by PR 40 in a "label then explanation" shape gets the same treatment. Colons that are structure rather than prose stay, such as the calendar's "subject, then task title" `aria-label`/`title`, the reminder toast (task title, then when it's due), times like `HH:MM` and anything in code.

Rule for the future, added to `CLAUDE.md`'s "Copy style" note in one sentence. Don't swap a long dash for a colon by reflex; prefer a period, a comma or a semicolon.

No new automated check, since a colon is often correct and a check would be noise.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| types | Type-check passes | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |

## Out of scope

- Colons that were there before PR 40.
- The landing and the MCP server.
