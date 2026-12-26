import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { toast } from "react-hot-toast";
import { updateUiPreferences } from "../api/userApi";
import { getSharedCookie } from "../utils/cookies";
import { LanguageProvider } from "./LanguageContext";
import { DEFAULT_UI_STYLE, UiPreferencesProvider, useUiPreferences } from "./UiPreferencesContext";

vi.mock("../api/userApi", () => ({ updateUiPreferences: vi.fn() }));
vi.mock("react-hot-toast", () => ({ toast: { error: vi.fn() } }));

const EMAIL = "someone@example.com";
const DEMO_EMAIL = "demo-es@redcheck.com";

const renderPreferences = () =>
    renderHook(() => useUiPreferences(), {
        wrapper: ({ children }) => (
            <LanguageProvider>
                <UiPreferencesProvider>{children}</UiPreferencesProvider>
            </LanguageProvider>
        ),
    });

describe("UiPreferencesContext", () => {
    beforeEach(() => {
        vi.mocked(updateUiPreferences).mockReset().mockResolvedValue(undefined);
        vi.mocked(toast.error).mockReset();
        localStorage.clear();
        for (const key of ["rc_ui_style", "rc_ui_layout"]) {
            document.cookie = `${key}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
        }
    });

    it("starts with Legacy and the notebook layout", () => {
        const { result } = renderPreferences();
        expect(DEFAULT_UI_STYLE).toBe("LEGACY");
        expect(result.current.uiStyle).toBe("LEGACY");
        expect(result.current.uiLayout).toBe("NOTEBOOK");
    });

    it("uses the browser copy before the profile arrives, and ignores one that makes no sense", () => {
        localStorage.setItem("rc_ui_style", "NEW");
        localStorage.setItem("rc_ui_layout", "SIDEWAYS");
        const { result } = renderPreferences();
        expect(result.current.uiStyle).toBe("NEW");
        expect(result.current.uiLayout).toBe("NOTEBOOK");
    });

    it("lets the account win over the browser, and updates the browser copy", () => {
        localStorage.setItem("rc_ui_style", "LEGACY");
        const { result } = renderPreferences();
        act(() => result.current.syncWithProfile({ email: EMAIL, uiStyle: "NEW", uiLayout: "CLASSIC" }));
        expect(result.current.uiStyle).toBe("NEW");
        expect(result.current.uiLayout).toBe("CLASSIC");
        expect(localStorage.getItem("rc_ui_style")).toBe("NEW");
        expect(getSharedCookie("rc_ui_layout")).toBe("CLASSIC");
        expect(updateUiPreferences).not.toHaveBeenCalled();
    });

    it.each([
        ["null fields", { email: EMAIL, uiStyle: null, uiLayout: null }],
        ["a backend without the fields", { email: EMAIL }],
    ])("goes to the defaults with %s, whatever the browser remembers", (_, profile) => {
        localStorage.setItem("rc_ui_style", "NEW");
        localStorage.setItem("rc_ui_layout", "CLASSIC");
        const { result } = renderPreferences();
        act(() => result.current.syncWithProfile(profile));
        expect(result.current.uiStyle).toBe(DEFAULT_UI_STYLE);
        expect(result.current.uiLayout).toBe("NOTEBOOK");
    });

    it("applies a change at once and saves only that one", () => {
        const { result } = renderPreferences();
        act(() => result.current.syncWithProfile({ email: EMAIL }));
        act(() => result.current.setUiStyle("NEW"));
        expect(result.current.uiStyle).toBe("NEW");
        expect(updateUiPreferences).toHaveBeenCalledExactlyOnceWith({ uiStyle: "NEW" });

        act(() => result.current.setUiLayout("CLASSIC"));
        expect(result.current.uiLayout).toBe("CLASSIC");
        expect(updateUiPreferences).toHaveBeenLastCalledWith({ uiLayout: "CLASSIC" });
    });

    it("goes back with an error toast when saving fails", async () => {
        vi.mocked(updateUiPreferences).mockRejectedValue(new Error("offline"));
        const { result } = renderPreferences();
        act(() => result.current.syncWithProfile({ email: EMAIL }));
        act(() => result.current.setUiStyle("NEW"));
        expect(result.current.uiStyle).toBe("NEW");
        await waitFor(() => expect(result.current.uiStyle).toBe("LEGACY"));
        expect(localStorage.getItem("rc_ui_style")).toBe("LEGACY");
        expect(toast.error).toHaveBeenCalledOnce();
    });

    it("keeps a demo account's choice in the browser and never sends it", () => {
        localStorage.setItem("rc_ui_style", "NEW");
        const { result } = renderPreferences();
        act(() => result.current.syncWithProfile({ email: DEMO_EMAIL, uiStyle: "LEGACY", uiLayout: null }));
        expect(result.current.uiStyle).toBe("NEW");

        act(() => result.current.setUiLayout("CLASSIC"));
        expect(result.current.uiLayout).toBe("CLASSIC");
        expect(localStorage.getItem("rc_ui_layout")).toBe("CLASSIC");
        expect(updateUiPreferences).not.toHaveBeenCalled();
    });
});
