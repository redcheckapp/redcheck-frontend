import { isAxiosError } from "axios";

export type RegisterErrorKind = "email-taken" | "username-taken" | "taken" | "unavailable" | "unknown";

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
    if (response.status === 409) {
        const detail = (response.data as { detail?: unknown } | undefined)?.detail;
        if (detail === EMAIL_TAKEN) return "email-taken";
        if (detail === USERNAME_TAKEN) return "username-taken";
        return "taken";
    }
    return "unknown";
};
