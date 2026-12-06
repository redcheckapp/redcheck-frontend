# Notes: Markdown with help for people who don't know it

## Context

Notes (`NotesModal.tsx`, see the "Notes" entry in `CLAUDE.md`) are plain text in a textarea. The person wants users to be able to format them (headings, bold, lists, checklists, links) and see them rendered nicely. Most users don't know Markdown, so writing needs help: a toolbar that inserts the syntax, shortcuts, lists that continue on their own, a preview, and a short cheat sheet. Notes stay Markdown text on the wire, so the backend doesn't change. Existing notes are plain text and must still look the same.

## Requirements

1. **Dependencies:** `react-markdown`, `remark-gfm` (checklists, tables, strikethrough, autolinks) and `remark-breaks` (a single line break shows as a break, so existing plain-text notes keep their lines). No raw HTML plugin, so HTML in a note is shown as text, never run. `NotesModal` is already lazy-loaded, so these stay out of the main bundle.
2. **New `src/components/NoteMarkdown.tsx`** renders a note's Markdown in the app's style, through react-markdown's component mapping (no typography plugin). It covers headings (scaled down to fit the modal), paragraphs, bold, italic, strikethrough, lists, checklists, quotes, inline code and code blocks, tables (scrolling sideways when wide), horizontal rules and links. Links open in a new tab with `rel="noopener noreferrer"`, and unsafe URLs (`javascript:`) are dropped by react-markdown's default URL check. Images are not loaded; their alt text is shown instead, so a note can't pull in outside content. It works in light and dark mode.
3. **Checklists can be ticked while reading.** A checklist item in the rendered note is a real checkbox. Ticking it flips that line's `[ ]` or `[x]` in the content and saves the note at once through `updateNote`. If the save fails, it goes back and shows the usual save error toast. The line comes from the Markdown node's source position, via a pure helper.
4. **New `src/components/NoteEditor.tsx`**, the editing screen:
   - **Toolbar** above the textarea: bold, italic, heading, bulleted list, numbered list, checklist, link, quote, inline code. Each button wraps the selection, or the current line for block formats, or inserts the syntax with the cursor in the right place when nothing is selected. Pressing it again on already-formatted text removes the format. Icon buttons with `aria-label` and a `title` that shows the shortcut. The bar scrolls sideways on narrow screens.
   - **Shortcuts:** Ctrl/Cmd+B bold, Ctrl/Cmd+I italic, Ctrl/Cmd+K link.
   - **Lists continue on Enter:** in a `- `, `1. ` or `- [ ] ` line, Enter starts the next item (numbered lists count up, new checklist items start unticked). Enter on an empty item ends the list instead.
   - **Write / Preview tabs:** Preview shows the content through `NoteMarkdown`.
   - **"?" help:** a short cheat sheet (about 8 lines: syntax on the left, result on the right) that opens inside the editor and closes with a second click or Escape. Escape closes the cheat sheet without closing the modal.
   - The 5000-character limit and counter stay, and toolbar edits respect the limit. Undo (Ctrl+Z) keeps working after toolbar edits where the browser allows it (`document.execCommand("insertText")` with a fallback).
5. **The logic is pure, in `src/utils/noteMarkdown.ts`:**
   - `applyFormat(content, selectionStart, selectionEnd, format)` returns the new content and selection;
   - `continueList(content, cursor)` returns the new content and cursor, or `null` when Enter isn't in a list;
   - `toggleTaskAtLine(content, line)`;
   - `plainFirstLine(content)`: the first non-empty line with the Markdown syntax removed, for the list.
6. **`NotesModal.tsx` flow:**
   - The list shows each note's `plainFirstLine`.
   - Opening a note shows it rendered (`NoteMarkdown`) with Edit and Delete buttons and a back arrow.
   - Edit opens `NoteEditor`. "New note" opens the editor directly.
   - Saving returns to the rendered note.
   - Escape and the swipe to dismiss behave as they do today.
7. **Tests**:
   - `src/utils/noteMarkdown.test.ts` covers every format: toggling on and off, with and without a selection, block formats on several lines. It also covers list continuation and ending, `toggleTaskAtLine`, and `plainFirstLine`.
   - `src/components/NoteMarkdown.test.tsx` covers:
     - headings, lists and checklists render;
     - an existing plain-text note keeps its line breaks;
     - HTML shows as text;
     - a `javascript:` link has no `href`;
     - images aren't loaded;
     - links open in a new tab.
   - `src/components/NoteEditor.test.tsx` covers:
     - toolbar buttons and shortcuts;
     - Enter continues and ends a list;
     - the Preview tab;
     - the cheat sheet opening and closing.
   - `src/components/NotesModal.test.tsx` covers:
     - the rendered view;
     - ticking a checkbox calls `updateNote` with the flipped line;
     - rolling back when that save fails;
     - the list's plain first line.
8. `CLAUDE.md`'s "Notes" entry is updated.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| helpers | The Markdown helper tests pass | `npx vitest run src/utils/noteMarkdown.test.ts` exits 0 |
| render | The renderer tests pass | `npx vitest run src/components/NoteMarkdown.test.tsx` exits 0 |
| editor | The editor tests pass | `npx vitest run src/components/NoteEditor.test.tsx` exits 0 |
| modal | The notes modal tests pass | `npx vitest run src/components/NotesModal.test.tsx` exits 0 |
| types | Type-check passes | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| build | The build succeeds | `npm run build` exits 0 |

## Out of scope

- The backend: notes stay text up to 5000 characters, Markdown syntax included.
- A WYSIWYG editor (TipTap or similar).
- Images or attachments in notes.
- Searching notes, or showing them anywhere other than `NotesModal`.
