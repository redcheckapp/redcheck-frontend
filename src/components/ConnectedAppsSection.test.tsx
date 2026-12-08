import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { LanguageProvider } from "../context/LanguageContext";
import { ThemeProvider } from "../context/ThemeContext";
import { ConfirmProvider } from "../context/ConfirmContext";
import { ConnectedAppsSection } from "./ConnectedAppsSection";
import { getMcpTokens, revokeMcpToken } from "../api/mcpTokenApi";
import type { McpTokenResponse } from "../types";

vi.mock("../api/mcpTokenApi");

const makeToken = (id: number, name: string, lastUsedAt: string | null = null): McpTokenResponse => ({
    id,
    name,
    createdAt: "2026-12-01T10:00:00",
    lastUsedAt,
    expiresAt: "2027-03-01T10:00:00",
});

const renderSection = (mcpUrl?: string, onShowGuide?: () => void) =>
    render(
        <LanguageProvider>
            <ThemeProvider>
                <ConfirmProvider>
                    <ConnectedAppsSection mcpUrl={mcpUrl} onShowGuide={onShowGuide} />
                </ConfirmProvider>
            </ThemeProvider>
        </LanguageProvider>
    );

describe("ConnectedAppsSection guide button", () => {
    beforeEach(() => {
        vi.mocked(getMcpTokens).mockReset();
    });

    it("offers How to connect only with onShowGuide, and calls it", async () => {
        vi.mocked(getMcpTokens).mockResolvedValue([]);
        const onShowGuide = vi.fn();
        renderSection("https://mcp.example.com", onShowGuide);

        fireEvent.click(await screen.findByRole("button", { name: "How to connect" }));
        expect(onShowGuide).toHaveBeenCalledOnce();
    });

    it("has no How to connect button without onShowGuide", async () => {
        vi.mocked(getMcpTokens).mockResolvedValue([]);
        renderSection("https://mcp.example.com");

        expect(await screen.findByText("No apps connected.")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "How to connect" })).toBeNull();
    });
});

describe("ConnectedAppsSection", () => {
    beforeEach(() => {
        vi.mocked(getMcpTokens).mockReset();
        vi.mocked(revokeMcpToken).mockReset();
    });

    it("lists the connected apps", async () => {
        vi.mocked(getMcpTokens).mockResolvedValue([
            makeToken(1, "Claude", "2026-12-06T18:30:00"),
            makeToken(2, "ChatGPT"),
        ]);
        renderSection();

        expect(await screen.findByText("Claude")).toBeTruthy();
        expect(screen.getByText("ChatGPT")).toBeTruthy();
        expect(screen.getByText(/Last used:/)).toBeTruthy();
        expect(screen.getAllByText(/Expires on/)).toHaveLength(2);
    });

    it("says when an app was never used", async () => {
        vi.mocked(getMcpTokens).mockResolvedValue([makeToken(2, "ChatGPT")]);
        renderSection();
        expect(await screen.findByText(/Never used/)).toBeTruthy();
    });

    it("revokes an app after confirming", async () => {
        vi.mocked(getMcpTokens).mockResolvedValue([makeToken(1, "Claude")]);
        vi.mocked(revokeMcpToken).mockResolvedValue();
        renderSection();

        fireEvent.click(await screen.findByRole("button", { name: "Revoke Claude" }));
        expect(await screen.findByText(/Claude will lose access to your RedCheck/)).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Revoke" }));

        await waitFor(() => expect(revokeMcpToken).toHaveBeenCalledWith(1));
        await waitFor(() => expect(screen.queryByRole("button", { name: "Revoke Claude" })).toBeNull());
    });

    it("does nothing when the confirmation is cancelled", async () => {
        vi.mocked(getMcpTokens).mockResolvedValue([makeToken(1, "Claude")]);
        renderSection();

        fireEvent.click(await screen.findByRole("button", { name: "Revoke Claude" }));
        fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));

        await waitFor(() => expect(screen.queryByText(/will lose access/)).toBeNull());
        expect(revokeMcpToken).not.toHaveBeenCalled();
        expect(screen.getByText("Claude")).toBeTruthy();
    });

    it("keeps the app when revoking fails", async () => {
        vi.mocked(getMcpTokens).mockResolvedValue([makeToken(1, "Claude")]);
        vi.mocked(revokeMcpToken).mockRejectedValue(new Error("network"));
        renderSection();

        fireEvent.click(await screen.findByRole("button", { name: "Revoke Claude" }));
        fireEvent.click(await screen.findByRole("button", { name: "Revoke" }));

        await waitFor(() => expect(revokeMcpToken).toHaveBeenCalledWith(1));
        expect(screen.getByText("Claude")).toBeTruthy();
    });

    it("shows how to connect an app when none is connected and the URL is known", async () => {
        vi.mocked(getMcpTokens).mockResolvedValue([]);
        renderSection("https://mcp.example.com/");

        expect(await screen.findByText("No apps connected.")).toBeTruthy();
        expect(screen.getByText("https://mcp.example.com/mcp")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Copy URL" })).toBeTruthy();
    });

    it("only says nothing is connected when the URL isn't known", async () => {
        vi.mocked(getMcpTokens).mockResolvedValue([]);
        // "" rather than undefined: undefined falls back to VITE_MCP_URL,
        // which a local .env may set.
        renderSection("");

        expect(await screen.findByText("No apps connected.")).toBeTruthy();
        expect(screen.queryByText(/add a connector/)).toBeNull();
        expect(screen.queryByRole("button", { name: "Copy URL" })).toBeNull();
    });

    it("shows an error with a working Retry", async () => {
        vi.mocked(getMcpTokens)
            .mockRejectedValueOnce(new Error("network"))
            .mockResolvedValueOnce([makeToken(1, "Claude")]);
        renderSection();

        expect(await screen.findByText("Couldn't load your connected apps.")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Retry" }));

        expect(await screen.findByText("Claude")).toBeTruthy();
        expect(getMcpTokens).toHaveBeenCalledTimes(2);
    });
});
