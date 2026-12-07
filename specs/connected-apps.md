# Connected apps

## Context

RedCheck can now be used from agents (Claude, ChatGPT...) through `redcheck-mcp`. When a user connects one, the MCP server signs them in with OAuth and the backend issues an MCP token for that app: it lasts 90 days (24 hours for demo accounts) and can be revoked one by one (`redcheck-backend/specs/mcp-tokens.md`). Today the only way to revoke one is calling the API by hand.

This spec adds a "Connected apps" section to Settings: the user sees which apps have access to their RedCheck and can revoke any of them.

Depends on `redcheck-backend` PR #20 (MCP tokens) being merged and deployed.

## Requirements

### API

- `src/api/mcpTokenApi.ts` on the shared `api` instance: `getMcpTokens()` (`GET /mcp-tokens`) and `revokeMcpToken(id)` (`DELETE /mcp-tokens/{id}`).
- `McpTokenResponse` in `src/types/index.ts`: `id`, `name`, `createdAt`, `lastUsedAt` (nullable), `expiresAt`. Timestamps are local Europe/Madrid without an offset, like the rest of the API.
- `nginx.conf` gets a `location /mcp-tokens` line proxying to the backend, like the other top-level endpoints, or the calls fall through to `index.html` in production.

### Settings section

- A new "Connected apps" / "Apps conectadas" section in `SettingsModal.tsx`, between Accessibility and Support.
- Loaded when the section is shown, not on every dashboard load.
- One row per token, most recent first, as the API returns them: the app's name, when it was connected, when it was last used ("Never used" / "Sin usar" when null) and when it expires. Dates in the user's language, as elsewhere in the app.
- Each row has a Revoke / Revocar button. It asks first through `useConfirm()` ("<name> will lose access to your RedCheck"), then calls the API, removes the row and shows a success toast. A failure shows an error toast and keeps the row.
- Empty state: a short line saying no app is connected, and how to connect one. When `VITE_MCP_URL` is set, it shows the connector URL (`<VITE_MCP_URL>/mcp`) with a copy button. When it isn't set, only the first line shows.
- Loading: placeholder rows with `animate-pulse`, like `TrashView.tsx`. Error: a message with a Retry button.
- Every string in both languages through `LanguageContext`. Works in light and dark mode, and on mobile.

### Docs and tests

- `CLAUDE.md`: a short note on the section and the `nginx.conf` line. `VITE_MCP_URL` goes in the Environment list.
- A Vitest + React Testing Library test for the section, with the API module mocked: it lists tokens, shows "Never used" for a null `lastUsedAt`, revokes after confirming (and not when cancelled), shows the empty state with and without `VITE_MCP_URL`, and shows the error state with a working Retry.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| tests-pass | The whole test suite passes | `npm run test` exits 0 |
| types | The project type-checks | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |

## Out of scope

- Creating tokens from the web app: only the MCP server's sign-in creates them.
- Scopes or per-app permissions.
- Changes to `redcheck-backend`, `redcheck-mcp` or deployment.
