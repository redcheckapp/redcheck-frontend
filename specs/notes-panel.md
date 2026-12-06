# Spec: notes panel

## Context

A user suggested a place to write free notes in the app, "so it feels even more like a planner". Their example: "this weekend's priorities are Algebra III and Stochastics". They asked for it as an icon under the heatmap that opens on top of the rest of the app.

The heatmap (`ProgressHeatmap`) lives in the Performance panel: on desktop it shows in Focus Mode, on mobile in the "Performance" tab. The backend half (`GET/POST/PUT/DELETE /notes`) is `redcheck-backend/specs/notes-api.md` and must be deployed first.

## Requirements

- Types `NoteRequest` (`content`) and `NoteResponse` (`id`, `content`, `createdAt`, `updatedAt`) in `src/types/index.ts`.
- `src/api/noteApi.ts` with `getNotes`, `createNote`, `updateNote`, `deleteNote`, built on the shared `api` instance like the other API files.
- `nginx.conf` gets a `location /notes` block next to the other API prefixes, or production serves `index.html` instead (see CLAUDE.md).
- New `NotesModal.tsx`, lazy-loaded like `FeedbackModal`, built on `ModalOverlay` with `onClose` (Escape, focus trap and focus restore come from there):
  - Lists the notes, most recently updated first. Each row shows the first line of the note and when it was last edited.
  - "New note" opens an empty editor; clicking a note opens it in the same editor. The editor is a textarea with a live character counter and a 5000-character cap, plus Save and Cancel.
  - Delete asks for confirmation through `useConfirm()`.
  - Empty state when there are no notes: a short line inviting the user to write the first one.
  - Loading state as an `animate-pulse` placeholder, not a spinner.
  - Errors go through `toast.error`, successes through `toast.success`.
  - Spanish and English strings in the component's own translations object, like its neighbours.
- Entry point: a "Notes" button with a lucide `StickyNote` icon directly under `<ProgressHeatmap />` in the Performance panel of `DashboardPage.tsx`. It works the same in desktop Focus Mode and the mobile Performance tab.
- `DashboardPage.tsx` holds `showNotesModal` and adds it to the Escape-cascade skip list, like `showFeedbackModal`.
- `NotesModal.test.tsx`, with `vi.mock("../api/noteApi")`, covers: the empty state; a list of notes renders; creating a note calls `createNote` with the typed content; the Save button is disabled for blank content.
- Add a short "Notes" paragraph to CLAUDE.md: where the entry point is, the modal, the endpoints and the nginx line.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| notes-tests | The notes modal tests pass | `npx vitest run src/components/NotesModal.test.tsx` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| types | The project type-checks | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| build | The production build succeeds | `npm run build` exits 0 |
| nginx-notes | nginx proxies /notes to the backend | `grep -q "location /notes" nginx.conf` exits 0 |

## Out of scope

- The backend (separate spec).
- Showing notes inside the calendar or tying them to a date or subject.
- Pinning, tags, search, rich text or Markdown rendering, autosave.
- A Command Palette action or a Sidebar entry for notes.
- Trash or undo for deleted notes.
