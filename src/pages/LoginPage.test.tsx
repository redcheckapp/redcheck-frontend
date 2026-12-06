import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { useEffect, type ReactNode } from "react";
import { ThemeProvider } from "../context/ThemeContext";
import { LanguageProvider } from "../context/LanguageContext";
import LoginPage from "./LoginPage";

vi.mock("../api/authApi", () => ({
    login: vi.fn(),
    loginWithGoogle: vi.fn(),
}));

// jsdom can't render Google's real button (an iframe from Google's script),
// so these stand-ins record what LoginPage hands the library instead.
const google = vi.hoisted(() => ({
    providerMounts: [] as string[],
    loginProps: [] as { theme?: string; width?: string | number }[],
}));

vi.mock("@react-oauth/google", () => ({
    GoogleOAuthProvider: ({ locale, children }: { locale?: string; children: ReactNode }) => {
        // Records a mount, not a render: a language switch must remount it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        useEffect(() => { google.providerMounts.push(locale ?? ""); }, []);
        return <>{children}</>;
    },
    GoogleLogin: (props: { theme?: string; width?: string | number }) => {
        google.loginProps.push(props);
        return <div data-testid="google-login" />;
    },
}));

// Cookies win over localStorage in both contexts, so set them to pin the
// starting language and theme.
const startWith = (language: "es" | "en", theme: "light" | "dark") => {
    document.cookie = `rc_lang=${language}; path=/`;
    document.cookie = `rc_theme=${theme}; path=/`;
};

const renderLoginPage = () =>
    render(
        <MemoryRouter>
            <LanguageProvider>
                <ThemeProvider>
                    <LoginPage />
                </ThemeProvider>
            </LanguageProvider>
        </MemoryRouter>
    );

describe("LoginPage", () => {
    it("renders the sign-in form without crashing", () => {
        renderLoginPage();
        expect(screen.getByRole("button", { name: /log in to redcheck|entrar a redcheck/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /^demo$/i })).toBeInTheDocument();
    });

    it("lets the user type into the identifier and password fields", async () => {
        const user = userEvent.setup();
        const { container } = renderLoginPage();

        const identifierInput = container.querySelector<HTMLInputElement>('input[name="emailOrUsername"]')!;
        const passwordInput = container.querySelector<HTMLInputElement>('input[name="password"]')!;

        await user.type(identifierInput, "ana@example.com");
        await user.type(passwordInput, "hunter2");

        expect(identifierInput).toHaveValue("ana@example.com");
        expect(passwordInput).toHaveValue("hunter2");
    });

    it("has a link to the register page", () => {
        renderLoginPage();
        const registerLink = screen.getByRole("link", { name: /register here|regístrate aquí/i });
        expect(registerLink).toHaveAttribute("href", "/register");
    });

    it("has a link to the forgot-password page", () => {
        renderLoginPage();
        const forgotPasswordLink = screen.getByRole("link", { name: /forgot your password\?|¿olvidaste tu contraseña\?/i });
        expect(forgotPasswordLink).toHaveAttribute("href", "/forgot-password");
    });

    // Both Google tests pin VITE_GOOGLE_CLIENT_ID themselves: a local .env may
    // set a real one, which used to make the "no client id" case depend on
    // the machine (it only passed while GOOGLE_SIGN_IN_ENABLED was false).
    it("does not render the Google sign-in section when no client id is configured", async () => {
        await renderFreshLoginPageWithClientId("");
        expect(screen.queryByText(/or continue with|o continúa con/i)).not.toBeInTheDocument();
        vi.unstubAllEnvs();
        vi.resetModules();
    });

    // Tied to GOOGLE_SIGN_IN_ENABLED in LoginPage.tsx: if that off switch is
    // set to false again, this assertion flips with it.
    it("renders the Google sign-in section when a client id is configured", async () => {
        await renderFreshLoginPageWithClientId("test-client-id.apps.googleusercontent.com");
        expect(screen.getByText(/or continue with|o continúa con/i)).toBeInTheDocument();
        vi.unstubAllEnvs();
        vi.resetModules();
    });
});

describe("LoginPage Google button", () => {
    beforeEach(() => {
        google.providerMounts.length = 0;
        google.loginProps.length = 0;
    });

    it("passes the app language to Google and follows a language switch", async () => {
        startWith("es", "light");
        await renderFreshLoginPageWithClientId("test-client-id.apps.googleusercontent.com");
        expect(google.providerMounts).toEqual(["es"]);

        // Two toggles render (mobile row + floating); either switches.
        fireEvent.click(screen.getAllByTitle("Switch to English")[0]);
        expect(google.providerMounts).toEqual(["es", "en"]);

        vi.unstubAllEnvs();
        vi.resetModules();
    });

    it("keeps a fixed width in both themes and switches the button's colors", async () => {
        startWith("en", "light");
        await renderFreshLoginPageWithClientId("test-client-id.apps.googleusercontent.com");
        expect(google.loginProps.at(-1)).toMatchObject({ theme: "outline", width: 280 });

        fireEvent.click(screen.getAllByTitle("Toggle theme")[0]);
        expect(google.loginProps.at(-1)).toMatchObject({ theme: "filled_black", width: 280 });
        expect(screen.getByTestId("google-button-box").className).toContain("w-[280px]");

        vi.unstubAllEnvs();
        vi.resetModules();
    });
});

// LoginPage reads the client id at module-load time, so both it and its
// context providers must be re-imported fresh after stubbing the env var —
// otherwise LoginPage's freshly re-imported LanguageContext module wouldn't
// be the same one a statically-imported provider renders, and useLanguage()
// would find no matching provider.
async function renderFreshLoginPageWithClientId(clientId: string) {
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", clientId);
    vi.resetModules();

    const { default: FreshLoginPage } = await import("./LoginPage");
    const { LanguageProvider: FreshLanguageProvider } = await import("../context/LanguageContext");
    const { ThemeProvider: FreshThemeProvider } = await import("../context/ThemeContext");

    render(
        <MemoryRouter>
            <FreshLanguageProvider>
                <FreshThemeProvider>
                    <FreshLoginPage />
                </FreshThemeProvider>
            </FreshLanguageProvider>
        </MemoryRouter>
    );
}
