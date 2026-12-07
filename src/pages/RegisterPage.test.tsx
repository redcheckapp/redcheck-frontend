import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { ThemeProvider } from "../context/ThemeContext";
import { LanguageProvider } from "../context/LanguageContext";
import RegisterPage from "./RegisterPage";
import { register } from "../api/registerApi";

vi.mock("../api/registerApi");

const httpError = (status: number, data?: unknown): AxiosError => {
    const response = {
        status, data, statusText: "", headers: {}, config: { headers: new AxiosHeaders() },
    } as AxiosResponse;
    return new AxiosError("Request failed", "ERR_BAD_RESPONSE", undefined, undefined, response);
};

const renderRegisterPage = () =>
    render(
        <MemoryRouter initialEntries={["/register"]}>
            <LanguageProvider>
                <ThemeProvider>
                    <Routes>
                        <Route path="/register" element={<RegisterPage />} />
                        <Route path="/login" element={<p>Login screen</p>} />
                    </Routes>
                </ThemeProvider>
            </LanguageProvider>
        </MemoryRouter>
    );

// Fill the form and submit it (fireEvent.submit skips the browser's own
// required-field check, which jsdom doesn't run anyway).
const fillAndSubmit = async () => {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Username"), "paco");
    await user.type(screen.getByLabelText("Email address"), "paco@example.com");
    await user.type(screen.getByLabelText("Password"), "secret123");
    fireEvent.submit(screen.getByRole("button", { name: "Create account" }).closest("form")!);
    return user;
};

describe("RegisterPage errors", () => {
    beforeEach(() => {
        document.cookie = "rc_lang=en; path=/";
        vi.mocked(register).mockReset();
    });

    it("shows a taken username under the username field and keeps what was typed", async () => {
        vi.mocked(register).mockRejectedValue(httpError(409, { detail: "Username already registered" }));
        renderRegisterPage();
        await fillAndSubmit();

        expect(await screen.findByText("This username is taken. Try another one.")).toBeTruthy();
        const username = screen.getByLabelText("Username");
        expect(username.getAttribute("aria-invalid")).toBe("true");
        expect(username.getAttribute("aria-describedby")).toBe("register-username-error");
        expect(screen.getByLabelText("Email address").getAttribute("aria-invalid")).toBeNull();
        expect((username as HTMLInputElement).value).toBe("paco");
        expect((screen.getByLabelText("Email address") as HTMLInputElement).value).toBe("paco@example.com");
        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("shows a taken email under the email field", async () => {
        vi.mocked(register).mockRejectedValue(httpError(409, { detail: "Email already registered" }));
        renderRegisterPage();
        await fillAndSubmit();

        expect(await screen.findByText("An account with this email already exists.")).toBeTruthy();
        expect(screen.getByLabelText("Email address").getAttribute("aria-invalid")).toBe("true");
        expect(screen.getByLabelText("Username").getAttribute("aria-invalid")).toBeNull();
    });

    it("says the service is unavailable on a server error", async () => {
        vi.mocked(register).mockRejectedValue(httpError(500));
        renderRegisterPage();
        await fillAndSubmit();

        expect((await screen.findByRole("alert")).textContent)
            .toBe("RedCheck isn't available right now. Try again in a moment.");
        expect(screen.getByLabelText("Username").getAttribute("aria-invalid")).toBeNull();
        expect(screen.getByLabelText("Email address").getAttribute("aria-invalid")).toBeNull();
    });

    it("clears the username error once the username is edited", async () => {
        vi.mocked(register).mockRejectedValue(httpError(409, { detail: "Username already registered" }));
        renderRegisterPage();
        const user = await fillAndSubmit();

        await screen.findByText("This username is taken. Try another one.");
        await user.type(screen.getByLabelText("Username"), "2");
        expect(screen.queryByText("This username is taken. Try another one.")).toBeNull();
        expect(screen.getByLabelText("Username").getAttribute("aria-invalid")).toBeNull();
    });

    it("shows our message under every field a validation 400 lists", async () => {
        vi.mocked(register).mockRejectedValue(httpError(400, {
            detail: "Request validation failed",
            fieldErrors: [
                { field: "username", message: "Username must be 3 to 30 characters long" },
                { field: "password", message: "Password must be 8 to 72 characters long" },
            ],
        }));
        renderRegisterPage();
        await fillAndSubmit();

        expect(await screen.findByText("Use 3 to 30 letters, numbers, dots, dashes or underscores.")).toBeTruthy();
        expect(screen.getByText("Use 8 to 72 characters.")).toBeTruthy();
        expect(screen.queryByText("Username must be 3 to 30 characters long")).toBeNull();
        expect(screen.getByLabelText("Username").getAttribute("aria-invalid")).toBe("true");
        expect(screen.getByLabelText("Password").getAttribute("aria-invalid")).toBe("true");
        expect(screen.getByLabelText("Password").getAttribute("aria-describedby")).toBe("register-password-error");
        expect(screen.getByLabelText("Email address").getAttribute("aria-invalid")).toBeNull();
        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("clears only the password error when the password is edited", async () => {
        vi.mocked(register).mockRejectedValue(httpError(400, {
            fieldErrors: [{ field: "username" }, { field: "password" }],
        }));
        renderRegisterPage();
        const user = await fillAndSubmit();

        await screen.findByText("Use 8 to 72 characters.");
        await user.type(screen.getByLabelText("Password"), "x");
        expect(screen.queryByText("Use 8 to 72 characters.")).toBeNull();
        expect(screen.getByLabelText("Password").getAttribute("aria-invalid")).toBeNull();
        expect(screen.getByText("Use 3 to 30 letters, numbers, dots, dashes or underscores.")).toBeTruthy();
        expect(screen.getByLabelText("Username").getAttribute("aria-invalid")).toBe("true");
    });

    it("puts the backend's rules on the inputs", () => {
        renderRegisterPage();
        const username = screen.getByLabelText("Username");
        expect(username.getAttribute("minlength")).toBe("3");
        expect(username.getAttribute("maxlength")).toBe("30");
        expect(username.getAttribute("pattern")).toBe("[A-Za-z0-9._\\-]+");
        expect(screen.getByLabelText("Email address").getAttribute("maxlength")).toBe("254");
        const password = screen.getByLabelText("Password");
        expect(password.getAttribute("minlength")).toBe("8");
        expect(password.getAttribute("maxlength")).toBe("72");
    });

    it("shows the hints, and an error replaces its field's hint", async () => {
        vi.mocked(register).mockRejectedValue(httpError(400, { fieldErrors: [{ field: "password" }] }));
        renderRegisterPage();

        expect(screen.getByText("3 to 30 letters, numbers, dots, dashes or underscores.")).toBeTruthy();
        expect(screen.getByText("At least 8 characters.")).toBeTruthy();
        expect(screen.getByLabelText("Password").getAttribute("aria-describedby")).toBe("register-password-hint");

        await fillAndSubmit();
        await screen.findByText("Use 8 to 72 characters.");
        expect(screen.queryByText("At least 8 characters.")).toBeNull();
        expect(screen.getByText("3 to 30 letters, numbers, dots, dashes or underscores.")).toBeTruthy();
    });

    it("still goes to the login page on success", async () => {
        vi.mocked(register).mockResolvedValue();
        renderRegisterPage();
        await fillAndSubmit();

        expect(await screen.findByText("Login screen")).toBeTruthy();
        expect(register).toHaveBeenCalledWith({ username: "paco", email: "paco@example.com", password: "secret123" });
    });
});
