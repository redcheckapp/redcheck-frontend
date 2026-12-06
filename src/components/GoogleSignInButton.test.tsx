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

const renderButton = (props: { language: "es" | "en"; dark: boolean }, onSuccess = vi.fn(), onError = vi.fn()) => {
    const utils = render(<GoogleSignInButton {...props} onSuccess={onSuccess} onError={onError} />);
    const rerender = (next: { language: "es" | "en"; dark: boolean }) =>
        utils.rerender(<GoogleSignInButton {...next} onSuccess={onSuccess} onError={onError} />);
    return { ...utils, rerender };
};

const visibleVariants = () =>
    ["es-outline", "es-filled_black", "en-outline", "en-filled_black"].filter((id) => {
        const el = screen.getByTestId(`google-button-${id}`);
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
        renderButton({ language: "es", dark: false });
        expect(gsi.initialize).not.toHaveBeenCalled();
        expect(gsi.renderButton).not.toHaveBeenCalled();
    });

    it("initializes once and renders the four language/theme variants at width 280", () => {
        renderButton({ language: "es", dark: false });

        expect(gsi.initialize).toHaveBeenCalledTimes(1);
        expect(gsi.initialize.mock.calls[0][0]).toMatchObject({ client_id: "test-client-id" });

        expect(gsi.renderButton).toHaveBeenCalledTimes(4);
        const variants = gsi.renderButton.mock.calls.map(([, options]) => `${options.locale}-${options.theme}`);
        expect(variants.sort()).toEqual(["en-filled_black", "en-outline", "es-filled_black", "es-outline"]);
        for (const [container, options] of gsi.renderButton.mock.calls) {
            expect(options).toMatchObject({ width: 280, text: "continue_with", shape: "pill" });
            expect(container).toBe(screen.getByTestId(`google-button-${options.locale}-${options.theme}`));
        }
    });

    it("switches the visible variant on theme and language change without re-rendering", () => {
        const { rerender } = renderButton({ language: "es", dark: false });
        expect(visibleVariants()).toEqual(["es-outline"]);

        rerender({ language: "es", dark: true });
        expect(visibleVariants()).toEqual(["es-filled_black"]);

        rerender({ language: "en", dark: true });
        expect(visibleVariants()).toEqual(["en-filled_black"]);

        rerender({ language: "en", dark: false });
        expect(visibleVariants()).toEqual(["en-outline"]);

        expect(gsi.initialize).toHaveBeenCalledTimes(1);
        expect(gsi.renderButton).toHaveBeenCalledTimes(4);
        expect(screen.getByTestId("google-button-box").className).toContain("w-[280px]");
    });

    it("forwards Google's credential to the latest onSuccess", () => {
        const first = vi.fn();
        const latest = vi.fn();
        const onError = vi.fn();
        const { rerender } = render(<GoogleSignInButton language="es" dark={false} onSuccess={first} onError={onError} />);
        rerender(<GoogleSignInButton language="en" dark={false} onSuccess={latest} onError={onError} />);

        const { callback } = gsi.initialize.mock.calls[0][0];
        callback({ credential: "google-jwt" });

        expect(latest).toHaveBeenCalledWith({ credential: "google-jwt", clientId: "test-client-id" });
        expect(first).not.toHaveBeenCalled();
        expect(onError).not.toHaveBeenCalled();
    });

    it("calls onError when Google returns no credential", () => {
        const onError = vi.fn();
        renderButton({ language: "es", dark: false }, vi.fn(), onError);

        gsi.initialize.mock.calls[0][0].callback({});
        expect(onError).toHaveBeenCalledTimes(1);
    });
});
