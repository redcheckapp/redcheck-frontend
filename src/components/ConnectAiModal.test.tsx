import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { LanguageProvider } from "../context/LanguageContext";
import { ThemeProvider } from "../context/ThemeContext";
import { ConnectAiModal } from "./ConnectAiModal";

const URL = "https://mcp.example.com/mcp";

const renderModal = (handlers: { onClose?: () => void; onOpenSettings?: () => void } = {}) =>
    render(
        <LanguageProvider>
            <ThemeProvider>
                <ConnectAiModal
                    isOpen
                    onClose={handlers.onClose ?? (() => {})}
                    onOpenSettings={handlers.onOpenSettings ?? (() => {})}
                    mcpUrl="https://mcp.example.com/"
                />
            </ThemeProvider>
        </LanguageProvider>
    );

describe("ConnectAiModal", () => {
    beforeEach(() => {
        document.cookie = "rc_lang=en; path=/";
        localStorage.clear();
    });

    it("shows the connector URL", () => {
        renderModal();
        expect(screen.getByText(URL)).toBeTruthy();
    });

    it("copies the connector URL", async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
        renderModal();

        fireEvent.click(screen.getByRole("button", { name: "Copy URL" }));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith(URL));
    });

    it("switches the panel when clicking a tab", () => {
        renderModal();
        expect(screen.getByRole("tab", { name: "Claude" }).getAttribute("aria-selected")).toBe("true");
        expect(screen.getByText(/Add custom connector/)).toBeTruthy();

        fireEvent.click(screen.getByRole("tab", { name: "ChatGPT" }));
        expect(screen.getByRole("tab", { name: "ChatGPT" }).getAttribute("aria-selected")).toBe("true");
        expect(screen.getByText(/turn on Developer mode/)).toBeTruthy();
        expect(screen.queryByText(/Add custom connector/)).toBeNull();
    });

    it("moves between tabs with the arrow keys, wrapping around", () => {
        renderModal();
        const claude = screen.getByRole("tab", { name: "Claude" });
        claude.focus();

        fireEvent.keyDown(claude, { key: "ArrowRight" });
        const chatgpt = screen.getByRole("tab", { name: "ChatGPT" });
        expect(chatgpt.getAttribute("aria-selected")).toBe("true");
        expect(document.activeElement).toBe(chatgpt);

        fireEvent.keyDown(chatgpt, { key: "ArrowLeft" });
        fireEvent.keyDown(screen.getByRole("tab", { name: "Claude" }), { key: "ArrowLeft" });
        const gemini = screen.getByRole("tab", { name: "Gemini" });
        expect(gemini.getAttribute("aria-selected")).toBe("true");
        expect(document.activeElement).toBe(gemini);
    });

    it("shows the Gemini app steps and a CLI command with the URL", async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
        renderModal();

        fireEvent.click(screen.getByRole("tab", { name: "Gemini" }));
        expect(screen.getByText(/Open the side menu/)).toBeTruthy();
        expect(screen.getByText(/Using Gemini CLI\?/)).toBeTruthy();
        const command = `gemini mcp add --transport http redcheck ${URL}`;
        expect(screen.getByText(command)).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Copy command" }));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith(command));
    });

    it("closes and opens Settings from the footer button", () => {
        const onClose = vi.fn();
        const onOpenSettings = vi.fn();
        renderModal({ onClose, onOpenSettings });

        fireEvent.click(screen.getByRole("button", { name: "Settings → Connected apps" }));
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(onOpenSettings).toHaveBeenCalledTimes(1);
    });
});
