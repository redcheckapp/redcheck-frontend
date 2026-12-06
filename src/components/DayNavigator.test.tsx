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

    it("picks a day from the in-app picker, and today means today", () => {
        const onNavigate = renderNavigator("2026-12-01");
        expect(document.querySelector('input[type="date"]')).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Go to a date" }));
        fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
        fireEvent.click(screen.getByRole("button", { name: "Thursday, November 26, 2026" }));
        expect(onNavigate).toHaveBeenLastCalledWith("2026-11-26");
        expect(screen.queryByRole("dialog")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Go to a date" }));
        fireEvent.click(screen.getByRole("button", { name: "Today" }));
        expect(onNavigate).toHaveBeenLastCalledWith(null);
    });

    it("clamps a day after the newest snapshot to it", () => {
        const onNavigate = renderNavigator("2026-12-01", { bounds: { firstDate: "2026-11-20", lastDate: "2026-12-03" } });
        fireEvent.click(screen.getByRole("button", { name: "Go to a date" }));
        fireEvent.click(screen.getByRole("button", { name: "Saturday, December 5, 2026" }));
        expect(onNavigate).toHaveBeenLastCalledWith("2026-12-03");
    });

    it("leaves the arrow keys to the picker while it's open", () => {
        const onNavigate = renderNavigator("2026-12-01", { keyboardEnabled: true });
        fireEvent.click(screen.getByRole("button", { name: "Go to a date" }));
        fireEvent.keyDown(window, { key: "ArrowLeft" });
        expect(onNavigate).not.toHaveBeenCalled();
    });

    it("can be opened from outside, as the command palette does", () => {
        const onPickerOpenChange = vi.fn();
        renderNavigator("2026-12-01", { pickerOpen: true, onPickerOpenChange });
        expect(screen.getByRole("dialog", { name: "Go to a date" })).toBeTruthy();
        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
        expect(onPickerOpenChange).toHaveBeenCalledWith(false);
    });
});
