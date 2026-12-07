import { isAxiosError } from "axios";

export type RegisterErrorKind =
    "email-taken" | "username-taken" | "taken" | "invalid" | "unavailable" | "unknown";

export type RegisterField = "username" | "email" | "password";

const REGISTER_FIELDS: readonly RegisterField[] = ["username", "email", "password"];

// The registration rules, mirrored from redcheck-backend's RegisterRequestDTO
// (specs/register-field-errors.md): a change there needs a change here.
export const REGISTER_RULES = {
    usernameMinLength: 3,
    usernameMaxLength: 30,
    usernamePattern: "[A-Za-z0-9._\\-]+",
    emailMaxLength: 254,
    passwordMinLength: 8,
    passwordMaxLength: 72,
} as const;

// The fields a 400 validation ProblemDetail lists in `fieldErrors` (unknown
// names ignored). Empty for anything else.
export const registerFieldErrors = (error: unknown): Set<RegisterField> => {
    const fields = new Set<RegisterField>();
    if (!isAxiosError(error) || error.response?.status !== 400) return fields;
    const list = (error.response.data as { fieldErrors?: unknown } | undefined)?.fieldErrors;
    if (!Array.isArray(list)) return fields;
    for (const entry of list) {
        const field = (entry as { field?: unknown } | null)?.field;
        if (REGISTER_FIELDS.includes(field as RegisterField)) fields.add(field as RegisterField);
    }
    return fields;
};

// The backend's `detail` for each taken field (redcheck-backend's
// AuthService#register). Matched as exact text: if those messages change
// there, these cases fall back to the generic "taken" one. A stable error
// code from the backend would remove this coupling.
const EMAIL_TAKEN = "Email already registered";
const USERNAME_TAKEN = "Username already registered";

// Tells apart why POST /auth/register failed (spec: specs/register-errors.md).
export const registerErrorKind = (error: unknown): RegisterErrorKind => {
    if (!isAxiosError(error)) return "unknown";
    const response = error.response;
    if (!response) return "unavailable";
    if (response.status >= 500) return "unavailable";
    if (response.status === 400 && Array.isArray((response.data as { fieldErrors?: unknown } | undefined)?.fieldErrors)) {
        return "invalid";
    }
    if (response.status === 409) {
        const detail = (response.data as { detail?: unknown } | undefined)?.detail;
        if (detail === EMAIL_TAKEN) return "email-taken";
        if (detail === USERNAME_TAKEN) return "username-taken";
        return "taken";
    }
    return "unknown";
};
