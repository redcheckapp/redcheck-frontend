import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { GoogleSignInButton } from "./GoogleSignInButton";

const oauth = vi.hoisted(() => ({ scriptLoadedSuccessfully: false }));

vi.mock("@react-oauth/google", () => ({
    useGoogleOAuth: () => ({ clientId: "test-client-id", scriptLoadedSuccessfully: oauth.scriptLoadedSuccessfully }),
}));

// Stands in for Google Identity Services, which jsdom can't load.
const gsi = {
    initialize: vi.fn(),
    renderButton: vi.fn(),
};

const visibleVariants = () =>
    ["es", "en"].filter((locale) => {
        const el = screen.getByTestId(`google-button-${locale}`);
        return el.classList.contains("visible") && el.getAttribute("aria-hidden") === "false" && !el.hasAttribute("inert");
    });

describe("GoogleSignInButton", () => {
    beforeEach(() => {
        oauth.scriptLoadedSuccessfully = true;
        gsi.initialize.mockReset();
        gsi.renderButton.mockReset();
        (window as unknown as { google: unknown }).google = { accounts: { id: gsi } };
    });

    afterEach(() => {
        delete (window as unknown as { google?: unknown }).google;
    });

    it("renders nothing from Google before the script loads", () => {
        oauth.scriptLoadedSuccessfully = false;
        render(<GoogleSignInButton language="es" onSuccess={vi.fn()} onError={vi.fn()} />);
        expect(gsi.initialize).not.toHaveBeenCalled();
        expect(gsi.renderButton).not.toHaveBeenCalled();
    });

    it("initializes once and renders both languages in the dark style at width 280", () => {
        render(<GoogleSignInButton language="es" onSuccess={vi.fn()} onError={vi.fn()} />);

        expect(gsi.initialize).toHaveBeenCalledTimes(1);
        expect(gsi.initialize.mock.calls[0][0]).toMatchObject({ client_id: "test-client-id" });

        expect(gsi.renderButton).toHaveBeenCalledTimes(2);
        const locales = gsi.renderButton.mock.calls.map(([, options]) => options.locale);
        expect(locales.sort()).toEqual(["en", "es"]);
        for (const [container, options] of gsi.renderButton.mock.calls) {
            expect(options).toMatchObject({ theme: "filled_black", width: 280, text: "continue_with", shape: "pill" });
            expect(container).toBe(screen.getByTestId(`google-button-${options.locale}`));
        }
    });

    it("switches the visible language without re-rendering", () => {
        const onSuccess = vi.fn();
        const onError = vi.fn();
        const { rerender } = render(<GoogleSignInButton language="es" onSuccess={onSuccess} onError={onError} />);
        expect(visibleVariants()).toEqual(["es"]);

        rerender(<GoogleSignInButton language="en" onSuccess={onSuccess} onError={onError} />);
        expect(visibleVariants()).toEqual(["en"]);

        expect(gsi.initialize).toHaveBeenCalledTimes(1);
        expect(gsi.renderButton).toHaveBeenCalledTimes(2);
        expect(screen.getByTestId("google-button-box").className).toContain("w-[280px]");
    });

    it("forwards Google's credential to the latest onSuccess", () => {
        const first = vi.fn();
        const latest = vi.fn();
        const onError = vi.fn();
        const { rerender } = render(<GoogleSignInButton language="es" onSuccess={first} onError={onError} />);
        rerender(<GoogleSignInButton language="en" onSuccess={latest} onError={onError} />);

        const { callback } = gsi.initialize.mock.calls[0][0];
        callback({ credential: "google-jwt" });

        expect(latest).toHaveBeenCalledWith({ credential: "google-jwt", clientId: "test-client-id" });
        expect(first).not.toHaveBeenCalled();
        expect(onError).not.toHaveBeenCalled();
    });

    it("calls onError when Google returns no credential", () => {
        const onError = vi.fn();
        render(<GoogleSignInButton language="es" onSuccess={vi.fn()} onError={onError} />);

        gsi.initialize.mock.calls[0][0].callback({});
        expect(onError).toHaveBeenCalledTimes(1);
    });
});
