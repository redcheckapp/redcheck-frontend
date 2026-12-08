import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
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

// The one panel screen readers see: the hidden ones are aria-hidden.
const visiblePanel = () => screen.getByRole("tabpanel");

const panelOf = (tab: string) =>
    document.getElementById(`connect-ai-panel-${tab}`) as HTMLElement;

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

    it("keeps every panel mounted and shows only the selected one", () => {
        renderModal();
        expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
        expect(within(visiblePanel()).getByText(/Add custom connector/)).toBeTruthy();
        expect(panelOf("chatgpt").getAttribute("aria-hidden")).toBe("true");
        expect(panelOf("chatgpt").className).toContain("invisible");

        fireEvent.click(screen.getByRole("tab", { name: "ChatGPT" }));
        expect(screen.getByRole("tab", { name: "ChatGPT" }).getAttribute("aria-selected")).toBe("true");
        expect(within(visiblePanel()).getByText(/Developer mode/)).toBeTruthy();
        expect(panelOf("claude").getAttribute("aria-hidden")).toBe("true");
        expect(panelOf("chatgpt").getAttribute("aria-hidden")).toBe("false");
    });

    it("gives every assistant four steps, none repeating the URL", () => {
        renderModal();
        for (const tab of ["claude", "chatgpt", "gemini"]) {
            const steps = panelOf(tab).querySelectorAll("ol > li");
            expect(steps).toHaveLength(4);
            steps.forEach((step) => expect(step.textContent).not.toContain(URL));
        }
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

    it("shows the Gemini app steps and a wrapping CLI command with the URL", async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
        renderModal();

        fireEvent.click(screen.getByRole("tab", { name: "Gemini" }));
        const panel = visiblePanel();
        expect(within(panel).getByText(/Open the side menu/)).toBeTruthy();
        expect(within(panel).getByText(/Using Gemini CLI\?/)).toBeTruthy();
        const command = `gemini mcp add --transport http redcheck ${URL}`;
        const code = within(panel).getByText(command);
        expect(code.className).toContain("break-all");
        expect(code.className).not.toContain("overflow-x-auto");

        fireEvent.click(within(panel).getByRole("button", { name: "Copy command" }));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith(command));
    });

    it("closes on a click on the backdrop but not inside the dialog", () => {
        const onClose = vi.fn();
        renderModal({ onClose });

        const dialog = screen.getByRole("dialog");
        fireEvent.mouseDown(dialog);
        fireEvent.click(dialog);
        expect(onClose).not.toHaveBeenCalled();

        const backdrop = screen.getByTestId("modal-backdrop");
        fireEvent.mouseDown(backdrop);
        fireEvent.click(backdrop);
        expect(onClose).toHaveBeenCalledTimes(1);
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
