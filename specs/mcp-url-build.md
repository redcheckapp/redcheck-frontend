# MCP URL in the production build

## Context

Settings → Connected apps (`specs/connected-apps.md`) shows the connector URL, `<VITE_MCP_URL>/mcp` with a copy button, in its empty state, so a user with no app connected yet knows what to paste into Claude or ChatGPT. The variable was left unset until `redcheck-mcp` had a domain. It now runs at `https://mcp.redcheckapp.com`, but the production build still doesn't get the variable, so that state only says no app is connected.

Vite reads `VITE_*` variables at build time. In production they come from the CI workflow as Docker build args, which the `Dockerfile` turns into environment variables for `npm run build` (as `VITE_API_URL` and `VITE_GOOGLE_CLIENT_ID` already do).

## Requirements

- `Dockerfile`: `ARG VITE_MCP_URL` and `ENV VITE_MCP_URL=$VITE_MCP_URL`, next to the other two, before `npm run build`.
- `.github/workflows/deploy.yml`: `VITE_MCP_URL=https://mcp.redcheckapp.com` in the build step's `build-args`, next to `VITE_API_URL`. A plain value, not a secret: the URL is public.
- `CLAUDE.md`: the `VITE_MCP_URL` line in Environment says production gets it as a Docker build arg from the workflow, like the other two.

No code change: `ConnectedAppsSection.tsx` already reads `import.meta.env.VITE_MCP_URL`, and its test covers both the set and the unset case.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| dockerfile-arg | The Dockerfile passes the variable to Vite | `grep -q "ENV VITE_MCP_URL=" Dockerfile` exits 0 |
| workflow-arg | The workflow sets the production URL | `grep -q "VITE_MCP_URL=https://mcp.redcheckapp.com" .github/workflows/deploy.yml` exits 0 |
| tests-pass | The test suite still passes | `npm run test` exits 0 |

## Out of scope

- Running tests or lint in the frontend's CI (it only builds and deploys today).
- Changes to the Connected apps section itself.
