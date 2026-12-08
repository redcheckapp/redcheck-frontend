import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LanguageProvider } from "../context/LanguageContext";
import { OnboardingTour } from "./OnboardingTour";

const renderTour = (mcpUrl: string) =>
    render(
        <LanguageProvider>
            <OnboardingTour isOpen onClose={() => {}} mcpUrl={mcpUrl} />
        </LanguageProvider>
    );

// Clicks Next until the last step's "Get started" button shows.
const goToLastStep = () => {
    while (!screen.queryByRole("button", { name: "Get started" })) {
        fireEvent.click(screen.getByRole("button", { name: "Next" }));
    }
};

describe("OnboardingTour AI step", () => {
    beforeEach(() => {
        document.cookie = "rc_lang=en; path=/";
    });

    it("ends with the AI step when the MCP URL is known", () => {
        renderTour("https://mcp.example.com");
        goToLastStep();
        expect(screen.getByText("Use it from your AI")).toBeTruthy();
    });

    it("has no AI step without an MCP URL", () => {
        renderTour("");
        goToLastStep();
        expect(screen.queryByText("Use it from your AI")).toBeNull();
        expect(screen.getByText("Work distraction-free")).toBeTruthy();
    });
});
