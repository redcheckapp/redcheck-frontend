import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LanguageProvider } from "../context/LanguageContext";
import { ThemeProvider } from "../context/ThemeContext";
import { DayNavigator } from "./DayNavigator";
import type { DayHistoryBounds } from "../types";

const bounds: DayHistoryBounds = { firstDate: "2026-11-20", lastDate: "2026-12-05" };
const TODAY = "2026-12-06";

const renderNavigator = (currentDay: string | null, extra: Partial<React.ComponentProps<typeof DayNavigator>> = {}) => {
    const onNavigate = vi.fn();
    render(
        <LanguageProvider>
            <ThemeProvider>
                <DayNavigator currentDay={currentDay} today={TODAY} bounds={bounds} onNavigate={onNavigate} {...extra} />
            </ThemeProvider>
        </LanguageProvider>
    );
    return onNavigate;
};

describe("DayNavigator", () => {
    it("on today, says Today, can go back and can't go forward", () => {
        const onNavigate = renderNavigator(null);
        expect(screen.getByText("Today")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Next day" })).toBeDisabled();
        fireEvent.click(screen.getByRole("button", { name: "Previous day" }));
        expect(onNavigate).toHaveBeenCalledWith("2026-12-05");
    });

    it("from yesterday, next returns to today", () => {
        const onNavigate = renderNavigator("2026-12-05");
        expect(screen.queryByText("Today")).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Next day" }));
        expect(onNavigate).toHaveBeenCalledWith(null);
    });

    it("disables previous on the first day", () => {
        renderNavigator("2026-11-20");
        expect(screen.getByRole("button", { name: "Previous day" })).toBeDisabled();
    });

    it("disables going back while there is no history", () => {
        renderNavigator(null, { bounds: { firstDate: null, lastDate: null } });
        expect(screen.getByRole("button", { name: "Previous day" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Go to a date" })).toBeDisabled();
    });

    it("flips with the arrow keys and returns with T when enabled", () => {
        const onNavigate = renderNavigator("2026-12-01", { keyboardEnabled: true });
        fireEvent.keyDown(window, { key: "ArrowLeft" });
        expect(onNavigate).toHaveBeenLastCalledWith("2026-11-30");
        fireEvent.keyDown(window, { key: "ArrowRight" });
        expect(onNavigate).toHaveBeenLastCalledWith("2026-12-02");
        fireEvent.keyDown(window, { key: "t" });
        expect(onNavigate).toHaveBeenLastCalledWith(null);
    });

    it("ignores the keyboard when disabled", () => {
        const onNavigate = renderNavigator("2026-12-01", { keyboardEnabled: false });
        fireEvent.keyDown(window, { key: "ArrowLeft" });
        expect(onNavigate).not.toHaveBeenCalled();
    });

    it("clamps a picked date into the range with history", () => {
        const onNavigate = renderNavigator("2026-12-01");
        const input = document.querySelector('input[type="date"]') as HTMLInputElement;
        fireEvent.change(input, { target: { value: "2026-11-01" } });
        expect(onNavigate).toHaveBeenLastCalledWith("2026-11-20");
        fireEvent.change(input, { target: { value: TODAY } });
        expect(onNavigate).toHaveBeenLastCalledWith(null);
    });
});
