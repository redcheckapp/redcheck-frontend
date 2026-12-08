# Connect AI guide: polish

## Context

The Connect AI guide (`specs/connect-ai.md`, `ConnectAiModal.tsx`) is live. Seen in production:

- The modal changes height when switching between Claude, ChatGPT and Gemini: each tab has a different number of steps of different lengths, and only Gemini has the CLI block.
- The steps read differently per assistant: some embed the URL, some don't, Gemini has five steps and the others four.
- Clicking outside the modal doesn't close it.
- The Gemini CLI command has a horizontal scrollbar (`overflow-x-auto whitespace-nowrap`), drawn in light colors even in dark mode.

Start from a `main` that has `specs/connect-ai.md`.

## Requirements

### Same height for every tab

- The three panels are rendered at once, stacked in the same grid cell (`grid` with every panel in `[grid-area:1/1]`). Only the selected one is visible; the others are `invisible` and `aria-hidden`, so the area is as tall as the tallest panel and the modal never resizes when switching tabs.
- Each panel keeps its own `role="tabpanel"`, `id` (`connect-ai-panel-<tab>`) and `aria-labelledby`, matching each tab's `aria-controls`.

### Uniform steps

Every assistant gets the same four steps, in the same shape. The URL is never repeated inside a step: it's in the box above ("the URL above"). Menu names stay in English in both languages, quoted, since that's how many users see those products.

| Step | Claude | ChatGPT | Gemini |
|---|---|---|---|
| 1. Open | Open «Settings» → «Connectors». | Open «Settings» → «Apps & Connectors» → «Advanced settings» and turn on «Developer mode». | Open the side menu (☰) → «Customise» → «Connectors». |
| 2. Add | Press «Add custom connector», name it RedCheck and paste the URL above. | Press «Create», name it RedCheck, paste the URL above and choose OAuth. | Press «+ Custom» and paste the URL above into «MCP server URL». |
| 3. Sign in | Sign in with your RedCheck account and allow access. | (same) | (same) |
| 4. Use | In a chat, turn RedCheck on from the tools menu and ask what you need. | In a chat, pick RedCheck from the + menu and ask what you need. | In a chat, ask what you need, e.g. «What's pending today?». |

Spanish, same tone as the rest of the app ("tú"):

| Step | Claude | ChatGPT | Gemini |
|---|---|---|---|
| 1 | Abre «Settings» → «Connectors». | Abre «Settings» → «Apps & Connectors» → «Advanced settings» y activa «Developer mode». | Abre el menú lateral (☰) → «Customise» → «Connectors». |
| 2 | Pulsa «Add custom connector», llámalo RedCheck y pega la URL de arriba. | Pulsa «Create», llámalo RedCheck, pega la URL de arriba y elige OAuth. | Pulsa «+ Custom» y pega la URL de arriba en «MCP server URL». |
| 3 | Inicia sesión con tu cuenta de RedCheck y permite el acceso. | (igual) | (igual) |
| 4 | En un chat, activa RedCheck en el menú de herramientas y pídele lo que necesites. | En un chat, elige RedCheck en el menú + y pídele lo que necesites. | En un chat, pídele lo que necesites, por ejemplo «¿Qué tengo pendiente hoy?». |

The Gemini CLI block stays under Gemini's steps, same look as now.

### Close on outside click

- `ModalOverlay` gets an optional `closeOnBackdropClick` (default `false`, so every other modal is unchanged: some hold forms that would lose typed input). With it, a press that starts **and** ends on the backdrop itself calls `onClose`; a press that starts inside the dialog (e.g. selecting text) and ends outside doesn't.
- `ConnectAiModal` turns it on.

### No horizontal scrollbar

- The CLI command wraps instead of scrolling: `whitespace-normal break-all`, no `overflow-x-auto`. Nothing in the modal scrolls sideways at any width.
- If the modal itself needs a vertical scrollbar on a short screen, it follows the theme (`[color-scheme:dark]` under `dark:`, or the app's existing scrollbar styling if `index.css` has one).

### Docs

- `CLAUDE.md`: the Connect AI note says the tabs share one grid cell (so the modal never resizes), that steps follow the four-step shape, and that `closeOnBackdropClick` exists and is opt-in.

### Tests

- `ConnectAiModal.test.tsx`: update to the new texts; each tab's panel is the only visible one (`aria-hidden` on the others); every assistant has exactly four steps; no step contains the URL; clicking the backdrop calls `onClose`; a click inside the dialog doesn't.
- `ModalOverlay`: without `closeOnBackdropClick` a backdrop click does nothing; with it, it closes; a press that starts inside and ends on the backdrop doesn't close.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| types | Type-check passes | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |

## Out of scope

- Other modals' backdrop behavior.
- The landing's `/connect` page (it will copy these texts when its spec runs).
