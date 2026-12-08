# Connect RedCheck to an AI assistant

## Context

`redcheck-mcp` (`https://mcp.redcheckapp.com/mcp`) lets Claude, ChatGPT or Gemini use a user's RedCheck by talking. Today the only place the app mentions it is the empty state of Settings → Connected apps (`ConnectedAppsSection.tsx`): one line and a URL, at the bottom of a modal. Almost nobody will find it, and "add a connector with this URL" means nothing to most users.

This adds one guide, a modal with the steps for each assistant, and several ways to reach it.

## Requirements

### The guide: `ConnectAiModal.tsx`

Built on `ModalOverlay` like the other modals (focus trap, Escape, backdrop). Own translations (es/en), like `ConnectedAppsSection`.

- **Header:** "Usa RedCheck desde tu IA" / "Use RedCheck from your AI", and one line on what it's for: "Pídele a Claude, ChatGPT o Gemini que te organice la semana, cree tareas a partir de una lista o te prepare el plan del día." / "Ask Claude, ChatGPT or Gemini to plan your week, turn a list into tasks or prepare your day."
- **The connector URL** `<VITE_MCP_URL>/mcp` with a copy button (toast on copy, as in `ConnectedAppsSection`). The helper that builds it moves to `src/utils/mcpUrl.ts` (`connectorUrl(base?)`, trailing slashes removed, `null` without a base) and both components use it.
- **Three tabs: Claude, ChatGPT, Gemini.** Proper tabs (`role="tablist"`, `tab`, `tabpanel`, `aria-selected`, arrow keys move between them). Each tab is a short numbered list:
  - **Claude** (claude.ai or the desktop app):
    1. Settings → Connectors → "Add custom connector".
    2. Name: RedCheck. URL: the connector URL.
    3. Press Connect, sign in with your RedCheck account and allow access.
    4. In a chat, turn RedCheck on from the tools menu.
  - **ChatGPT:**
    1. Settings → Apps & Connectors → Advanced settings → turn on Developer mode.
    2. Create a connector. Name: RedCheck. URL: the connector URL. Authentication: OAuth.
    3. Sign in with your RedCheck account and allow access.
    4. In a chat, choose RedCheck from the + menu.
  - **Gemini** (the Gemini app):
    1. Open the side menu (the two-line icon, top left) → Customise → Connectors.
    2. Next to the connectors search bar, press "+ Custom".
    3. In "Connect to an MCP server", paste the connector URL into "MCP server URL".
    4. Sign in with your RedCheck account and allow access.
    5. Ask it something, e.g. "What do I have pending today in RedCheck?".
    - Below, a smaller "Using Gemini CLI?" block: run `gemini mcp add --transport http redcheck <connector URL>` (copyable code block), then `/mcp auth redcheck` inside `gemini` to sign in.
  - Under the tabs, one line: "Depende de tu plan: no todos los planes de cada asistente permiten añadir conectores." / "Availability depends on your plan: not every plan of each assistant allows custom connectors."
- **Footer:** "Inicias sesión con tu cuenta de RedCheck. Puedes quitar el acceso cuando quieras en Ajustes → Apps conectadas." / "You sign in with your RedCheck account. You can remove access any time in Settings → Connected apps." The last part is a button that closes this modal and opens Settings.
- The exact step texts are a draft: the person checks them against each product before merging (menus change). The Gemini app steps were given by the person, who connected it. Keep them in one place in the component so they are easy to update.
- Without `VITE_MCP_URL` the modal still opens but every entry point below is hidden, so in practice it never shows without a URL.

### Ways in

All open the same modal, held in `DashboardPage.tsx` state like `SettingsModal` (`isConnectAiOpen`).

1. **Dashboard card.** A small dismissible card at the top of the tasks column, under the greeting: icon, "Nuevo: usa RedCheck desde Claude, ChatGPT o Gemini" / "New: use RedCheck from Claude, ChatGPT or Gemini", a "Ver cómo" / "Show me" button and a close button (`aria-label`).
   - Shown only when `VITE_MCP_URL` is set, the user hasn't dismissed it (`localStorage` `rc_connect_ai_dismissed`), and `GET /mcp-tokens` returns no tokens.
   - That request runs once on dashboard load and only while the card could show (not dismissed). A failed request hides the card (no error shown).
   - Closing it, or connecting an app, hides it for good. Opening the guide from it doesn't dismiss it.
   - Not shown to demo accounts (their MCP tokens are read-only and last 24 h; no reason to push them).
2. **Sidebar entry.** "Conectar con IA" / "Connect AI" with a `Plug` icon, in `Sidebar.tsx`'s footer next to Routines/Trash, following their pattern (collapsed: icon with tooltip; mobile drawer: same item).
3. **Command palette.** Action "Conectar con Claude, ChatGPT o Gemini" / "Connect Claude, ChatGPT or Gemini", with keywords `mcp`, `claude`, `chatgpt`, `gemini`, `ia`, `ai`.
4. **Onboarding tour.** A fifth step before the last button: "Úsalo desde tu IA" / "Use it from your AI", "Conecta RedCheck con Claude, ChatGPT o Gemini y gestiona tus tareas hablando. Lo tienes en «Conectar con IA», en la barra lateral." / "Connect RedCheck to Claude, ChatGPT or Gemini and manage your tasks by talking. Find it under \"Connect AI\" in the sidebar." Icon `Plug`. Only when `VITE_MCP_URL` is set.
5. **Settings → Connected apps.** The empty state keeps the URL and copy button and adds a "Ver cómo conectar" / "How to connect" button that closes Settings and opens the guide. `ConnectedAppsSection` gets an optional `onShowGuide` prop; without it the button isn't shown.

The entry points are hidden for a missing `VITE_MCP_URL`, so a local checkout without it looks as before.

### Docs

- `CLAUDE.md`: a "Connect AI" note: the modal, its entry points, the `rc_connect_ai_dismissed` flag, that the dashboard card makes one `GET /mcp-tokens` only while it could show, and that the step texts must be checked against each product when they change. It also says the landing's `/connect` page (`redcheck-landing`) carries the same steps, so a change here needs one there.

### Tests

- `mcpUrl.test.ts`: with and without a base, trailing slashes.
- `ConnectAiModal.test.tsx`: shows the connector URL; copy writes it to the clipboard; the three tabs switch panels and the arrow keys move between them; the Gemini tab shows the app steps and the CLI command contains the URL; the Settings button calls its callback.
- Dashboard card (in its own component, `ConnectAiCard.tsx`, with its test): shown with no tokens; hidden with tokens, after dismiss (and stays hidden on a new render), on a failed request, for a demo account and without `VITE_MCP_URL`; "Show me" calls its callback.
- `ConnectedAppsSection.test.tsx`: the empty state shows "How to connect" only with `onShowGuide`, and calls it.
- `OnboardingTour`: the AI step is there with an MCP URL and absent without one.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| types | Type-check passes | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |

## Out of scope

- Backend or `redcheck-mcp` changes.
- The landing page section and the public `/connect` page (`redcheck-landing/specs/connect-ai.md`).
- Tracking or analytics beyond what Connected apps already shows.
