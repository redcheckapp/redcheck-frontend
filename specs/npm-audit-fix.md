# Dependencies: fix the npm audit findings

## Context

`npm audit` on `main` reports 27 vulnerabilities (1 low, 12 moderate, 13 high, 1 critical). None comes from the notes Markdown libraries; they were already there. Two reach the browser: `axios`, whose advisories mostly hit Node's HTTP adapter and prototype-pollution gadgets, and `react-router`, which has an open redirect through a backslash in `<Link>` and `useNavigate`. The rest are build and dev tooling: `vite`, `vitest`, `postcss`, `typescript-eslint`, `cross-spawn` and others. Every finding says "fix available via `npm audit fix`", without `--force`, so the fixes are compatible upgrades inside the ranges `package.json` already allows.

## Requirements

1. Run `npm audit fix` without `--force`. Only `package.json` and `package-lock.json` change; no source file does.
2. If a finding can only be fixed with `--force` (a major version jump), leave it and list it in the commit message, not in a code change.
3. The app behaves the same: types, lint, the whole test suite and the build all pass on the upgraded dependencies.
4. `npm audit` exits 0 afterwards. If something can't be fixed without `--force`, this check fails and the report says which packages remain and why.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| audit | No known vulnerabilities remain | `npm audit` exits 0 |
| types | Type-check passes | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| build | The build succeeds | `npm run build` exits 0 |

## Out of scope

- Major version upgrades (`npm audit fix --force`).
- Any source change, including adapting code to a new API.
