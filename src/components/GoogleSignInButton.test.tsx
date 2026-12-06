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

const noop = () => {};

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
        render(<GoogleSignInButton language="es" dark={false} onSuccess={noop} onError={noop} />);
        expect(gsi.initialize).not.toHaveBeenCalled();
        expect(gsi.renderButton).not.toHaveBeenCalled();
    });

    it("renders Google's button once, at width 280, into a transparent layer on top", () => {
        render(<GoogleSignInButton language="es" dark={false} onSuccess={noop} onError={noop} />);

        expect(gsi.initialize).toHaveBeenCalledTimes(1);
        expect(gsi.initialize.mock.calls[0][0]).toMatchObject({ client_id: "test-client-id" });

        expect(gsi.renderButton).toHaveBeenCalledTimes(1);
        const [container, options] = gsi.renderButton.mock.calls[0];
        const layer = screen.getByTestId("google-button-real");
        expect(container).toBe(layer);
        expect(options).toMatchObject({ width: 280, shape: "pill", size: "large" });
        expect(layer.className).toContain("opacity-0");
        expect(layer.className).toContain("z-10");
    });

    it("follows language and theme with our own look, without re-rendering Google's button", () => {
        const { rerender } = render(<GoogleSignInButton language="es" dark={false} onSuccess={noop} onError={noop} />);
        const look = screen.getByTestId("google-button-look");
        expect(look).toHaveTextContent("Continuar con Google");
        expect(look.className).toContain("bg-[#F2F2F2]");
        expect(look).toHaveAttribute("aria-hidden", "true");
        expect(screen.getByTestId("google-button-logo").className).toContain("bg-white");

        rerender(<GoogleSignInButton language="en" dark={true} onSuccess={noop} onError={noop} />);
        expect(look).toHaveTextContent("Continue with Google");
        expect(look.className).toContain("bg-[#131314]");
        expect(screen.getByTestId("google-button-logo").className).toContain("bg-white");

        expect(gsi.initialize).toHaveBeenCalledTimes(1);
        expect(gsi.renderButton).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId("google-button-box").className).toContain("w-[280px]");
    });

    it("forwards Google's credential to the latest onSuccess", () => {
        const first = vi.fn();
        const latest = vi.fn();
        const onError = vi.fn();
        const { rerender } = render(<GoogleSignInButton language="es" dark={false} onSuccess={first} onError={onError} />);
        rerender(<GoogleSignInButton language="en" dark={true} onSuccess={latest} onError={onError} />);

        gsi.initialize.mock.calls[0][0].callback({ credential: "google-jwt" });

        expect(latest).toHaveBeenCalledWith({ credential: "google-jwt", clientId: "test-client-id" });
        expect(first).not.toHaveBeenCalled();
        expect(onError).not.toHaveBeenCalled();
    });

    it("calls onError when Google returns no credential", () => {
        const onError = vi.fn();
        render(<GoogleSignInButton language="es" dark={false} onSuccess={noop} onError={onError} />);

        gsi.initialize.mock.calls[0][0].callback({});
        expect(onError).toHaveBeenCalledTimes(1);
    });
});
