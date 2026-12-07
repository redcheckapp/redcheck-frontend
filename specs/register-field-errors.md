# Registration field errors

## Context

The backend now validates registration (`redcheck-backend/specs/register-validation.md`): an invalid request gets a 400 `ProblemDetail` with `fieldErrors: [{field, message}]`, checked before the "already registered" checks. The rules:

| Field | Rule |
|---|---|
| `username` | 3 to 30 characters, only letters, digits, `.`, `_` and `-` |
| `email` | a valid email, at most 254 characters |
| `password` | 8 to 72 characters |

`RegisterPage.tsx` (after `specs/register-errors.md`) shows a taken email or username under its field, but treats a 400 as "unknown": "Couldn't create the account". So a too-short password gets no explanation, and the form doesn't tell the user the rules before they submit.

This builds on `specs/register-errors.md`: start from a `main` that has it.

## Requirements

### Before submitting

The inputs carry the same rules, so the browser stops the form and says what's wrong before any request:

- username: `minLength={3}`, `maxLength={30}`, `pattern="[A-Za-z0-9._\-]+"` and a `title` with the rule (the browser shows it when the pattern fails);
- email: `maxLength={254}` (it is already `type="email"`);
- password: `minLength={8}`, `maxLength={72}`.

A short hint under the username and password fields says the rule all the time, in the app's muted text style: "3 to 30 letters, numbers, dots, dashes or underscores." / "De 3 a 30 letras, números, puntos, guiones o guiones bajos." and "At least 8 characters." / "Al menos 8 caracteres." While the field shows an error, the error replaces its hint.

### After submitting

The backend stays the source of truth (an old browser, or a request that skips the form):

- `utils/registerErrors.ts` gets `registerFieldErrors(error)`: for a 400 whose body has a `fieldErrors` array, the set of fields among `username`, `email` and `password` that appear in it; otherwise an empty set. Unknown field names are ignored.
- `registerErrorKind` returns a new kind, `"invalid"`, for such a 400 (a 400 without `fieldErrors` stays `unknown`).
- On `invalid`, every listed field shows **our own** translated message under it (not the backend's English text), with `aria-invalid` and `aria-describedby`, as taken fields already do:
  - username: "Use 3 to 30 letters, numbers, dots, dashes or underscores." / "Usa de 3 a 30 letras, números, puntos, guiones o guiones bajos."
  - email: "Enter a valid email address." / "Introduce un correo electrónico válido."
  - password: "Use 8 to 72 characters." / "Usa entre 8 y 72 caracteres."
- Several fields can show an error at once. Editing a field clears only its own error; typed values are kept; a language switch re-translates (messages stay as keys).
- No general message box for `invalid`: the field messages say it all.

### Docs

- `CLAUDE.md`: extend the registration errors note with the field rules and that they mirror the backend's `RegisterRequestDTO`, so a change there needs a change here.

### Tests

- `registerErrors.test.ts`: `registerFieldErrors` for a 400 with several fields, a 400 without `fieldErrors`, unknown field names and a non-400; `registerErrorKind` returns `invalid` only for a 400 with `fieldErrors`.
- `RegisterPage.test.tsx`:
  - a 400 listing `username` and `password` shows both messages, marks both inputs invalid and not the email, and shows no general box;
  - editing the password clears only the password error;
  - the inputs carry the length and pattern attributes;
  - the hints show, and an error replaces its field's hint.

## Acceptance criteria

| Id | Check | How |
|---|---|---|
| tests-pass | The whole suite passes | `npm run test` exits 0 |
| types | Type-check passes | `npx tsc -b --noEmit` exits 0 |
| lint | Lint passes | `npm run lint` exits 0 |

## Out of scope

- Backend changes.
- Password strength beyond length, a show-rules checklist, or checking username availability while typing.
