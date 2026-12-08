import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { LanguageProvider } from "../context/LanguageContext";
import { ThemeProvider } from "../context/ThemeContext";
import { ConnectAiCard, CONNECT_AI_DISMISSED_KEY } from "./ConnectAiCard";
import { getMcpTokens } from "../api/mcpTokenApi";

vi.mock("../api/mcpTokenApi");

const URL = "https://mcp.example.com";
const TEXT = "New: use RedCheck from Claude, ChatGPT or Gemini";

const renderCard = (props: { isDemoAccount?: boolean; mcpUrl?: string; onShowGuide?: () => void } = {}) =>
    render(
        <LanguageProvider>
            <ThemeProvider>
                <ConnectAiCard
                    onShowGuide={props.onShowGuide ?? (() => {})}
                    isDemoAccount={props.isDemoAccount ?? false}
                    mcpUrl={"mcpUrl" in props ? props.mcpUrl : URL}
                />
            </ThemeProvider>
        </LanguageProvider>
    );

describe("ConnectAiCard", () => {
    beforeEach(() => {
        document.cookie = "rc_lang=en; path=/";
        localStorage.clear();
        vi.mocked(getMcpTokens).mockReset();
    });

    it("shows when no app is connected", async () => {
        vi.mocked(getMcpTokens).mockResolvedValue([]);
        renderCard();
        expect(await screen.findByText(TEXT)).toBeTruthy();
        expect(getMcpTokens).toHaveBeenCalledTimes(1);
    });

    it("stays hidden when an app is connected", async () => {
        vi.mocked(getMcpTokens).mockResolvedValue([
            { id: 1, name: "Claude", createdAt: "2026-12-01T10:00:00", lastUsedAt: null, expiresAt: "2027-03-01T10:00:00" },
        ]);
        renderCard();
        await waitFor(() => expect(getMcpTokens).toHaveBeenCalled());
        expect(screen.queryByText(TEXT)).toBeNull();
    });

    it("hides after dismissing and stays hidden on a new render without a request", async () => {
        vi.mocked(getMcpTokens).mockResolvedValue([]);
        const first = renderCard();
        fireEvent.click(await screen.findByRole("button", { name: "Dismiss" }));
        expect(screen.queryByText(TEXT)).toBeNull();
        expect(localStorage.getItem(CONNECT_AI_DISMISSED_KEY)).toBe("1");
        first.unmount();

        vi.mocked(getMcpTokens).mockClear();
        renderCard();
        expect(screen.queryByText(TEXT)).toBeNull();
        expect(getMcpTokens).not.toHaveBeenCalled();
    });

    it("stays hidden when the request fails", async () => {
        vi.mocked(getMcpTokens).mockRejectedValue(new Error("network"));
        renderCard();
        await waitFor(() => expect(getMcpTokens).toHaveBeenCalled());
        expect(screen.queryByText(TEXT)).toBeNull();
    });

    it("is hidden and makes no request for a demo account", () => {
        renderCard({ isDemoAccount: true });
        expect(screen.queryByText(TEXT)).toBeNull();
        expect(getMcpTokens).not.toHaveBeenCalled();
    });

    it("is hidden and makes no request without an MCP URL", () => {
        // "" rather than undefined: undefined falls back to VITE_MCP_URL,
        // which a local .env may set.
        renderCard({ mcpUrl: "" });
        expect(screen.queryByText(TEXT)).toBeNull();
        expect(getMcpTokens).not.toHaveBeenCalled();
    });

    it("calls onShowGuide from Show me without dismissing", async () => {
        vi.mocked(getMcpTokens).mockResolvedValue([]);
        const onShowGuide = vi.fn();
        renderCard({ onShowGuide });
        fireEvent.click(await screen.findByRole("button", { name: "Show me" }));
        expect(onShowGuide).toHaveBeenCalledTimes(1);
        expect(screen.getByText(TEXT)).toBeTruthy();
        expect(localStorage.getItem(CONNECT_AI_DISMISSED_KEY)).toBeNull();
    });
});
