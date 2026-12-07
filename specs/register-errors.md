# Registration errors

## Context

`RegisterPage.tsx` shows "An account with this email already exists" for **any** failed registration. Since the backend's error handler (`redcheck-backend/specs/error-handler.md`), `POST /auth/register` answers with an RFC 9457 `ProblemDetail` that says what went wrong, but the page ignores it. So someone who picks a taken username is told their email is taken, and a backend outage reads as a taken email too.

What the backend returns today (`AuthService#register`):

| Case | Status | `detail` |
|---|---|---|
| Email taken (checked first) | 409 | `Email already registered` |
| Username taken | 409 | `Username already registered` |
| Success | 200 | (token) |

`RegisterRequestDTO` has no `@Valid` constraints, so registration never returns `fieldErrors`. Anything else (5xx, network error) means the service is unavailable.

## Requirements

### Telling the cases apart

- A small pure function, `registerErrorKind(error)` in `src/utils/registerErrors.ts`, maps the thrown error to `"email-taken" | "username-taken" | "taken" | "unavailable" | "unknown"`:
  - 409 with `detail` `Email already registered` → `email-taken`;
  - 409 with `detail` `Username already registered` → `username-taken`;
  - any other 409 → `taken` (still an "already exists" message, without saying which field);
  - no response (network) or 5xx → `unavailable`;
  - anything else → `unknown`.
- It matches the backend's `detail` text exactly. A comment says so and points to `AuthService#register`: if those messages change, this breaks. (A stable error code from the backend would be better; that is a separate backend change.)

### What the user sees

- **Email taken:** under the email field, "An account with this email already exists." / "Ya existe una cuenta con este correo electrónico." The email input gets `aria-invalid="true"` and `aria-describedby` pointing to that message.
- **Username taken:** the same under the username field: "This username is taken. Try another one." / "Este nombre de usuario ya está cogido. Prueba con otro."
- **Taken (other 409):** the general message box: "An account with this email or username already exists." / "Ya existe una cuenta con ese correo o nombre de usuario."
- **Unavailable:** the general message box: "RedCheck isn't available right now. Try again in a moment." / "RedCheck no está disponible ahora mismo. Inténtalo de nuevo en un momento."
- **Unknown:** the general message box: "Couldn't create the account. Try again." / "No se pudo crear la cuenta. Inténtalo de nuevo."
- Editing a field clears that field's error. Submitting again clears all of them first. Typed values are never cleared.

### Docs

- `CLAUDE.md`: a short note on registration errors and the coupling to the backend's `detail` text.

### Tests

- `src/utils/registerErrors.test.ts`: every row of the mapping, including a 409 with no body and a network error.
- `RegisterPage.test.tsx` (mocking `../api/registerApi`):
  - a taken username shows the message under the username field, marks only that input invalid, and keeps the typed values;
  - a taken email shows its message under the email field;
  - a 500 shows the unavailable message and no field error;
  - typing in the username field after its error clears it;
  - success still navigates to `/login`.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| types | Type-check passes | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |

## Out of scope

- Backend changes: error codes, or validating registration (password length, email format), which `RegisterRequestDTO` doesn't do today.
- Other pages' error handling.
