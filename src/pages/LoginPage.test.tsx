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

// jsdom can't load Google's script, so the provider is a stand-in that
// records its mounts. GoogleSignInButton is real; with the script never
// loaded it only renders its two empty language slots.
const google = vi.hoisted(() => ({ providerMounts: 0 }));

vi.mock("@react-oauth/google", () => ({
    GoogleOAuthProvider: ({ children }: { children: ReactNode }) => {
        useEffect(() => { google.providerMounts += 1; }, []);
        return <>{children}</>;
    },
    useGoogleOAuth: () => ({ clientId: "test-client-id", scriptLoadedSuccessfully: false }),
}));

const visibleGoogleVariant = () =>
    screen.getAllByTestId(/^google-button-(es|en)$/)
        .filter((el) => el.classList.contains("visible"))
        .map((el) => el.dataset.testid);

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
        google.providerMounts = 0;
    });

    it("shows the variant for the app language and follows a switch without remounting", async () => {
        startWith("es", "light");
        await renderFreshLoginPageWithClientId("test-client-id.apps.googleusercontent.com");
        expect(visibleGoogleVariant()).toEqual(["google-button-es"]);

        // Two toggles render (mobile row + floating); either switches.
        fireEvent.click(screen.getAllByTitle("Switch to English")[0]);
        expect(visibleGoogleVariant()).toEqual(["google-button-en"]);
        expect(google.providerMounts).toBe(1);

        vi.unstubAllEnvs();
        vi.resetModules();
    });

    it("keeps the same button, in the same fixed box, after a theme switch", async () => {
        startWith("en", "light");
        await renderFreshLoginPageWithClientId("test-client-id.apps.googleusercontent.com");
        const before = screen.getByTestId("google-button-en");
        expect(visibleGoogleVariant()).toEqual(["google-button-en"]);

        fireEvent.click(screen.getAllByTitle("Toggle theme")[0]);
        expect(visibleGoogleVariant()).toEqual(["google-button-en"]);
        expect(screen.getByTestId("google-button-en")).toBe(before);
        expect(screen.getByTestId("google-button-box").className).toContain("w-[280px]");
        expect(google.providerMounts).toBe(1);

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
