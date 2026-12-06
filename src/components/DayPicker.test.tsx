import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { createRef } from "react";
import { LanguageProvider } from "../context/LanguageContext";
import { DayPicker } from "./DayPicker";

const TODAY = "2026-12-06";
const MIN = "2026-11-20";

// Limited like the day history (first snapshot to today) unless
// `unlimited`, like the agenda.
const renderPicker = (selected = "2026-12-01", { unlimited = false } = {}) => {
    const onPick = vi.fn();
    const onClose = vi.fn();
    const anchorRef = createRef<HTMLButtonElement>();
    const limits = unlimited ? {} : { min: MIN, max: TODAY };
    render(
        <LanguageProvider>
            <button ref={anchorRef}>anchor</button>
            <p>elsewhere</p>
            <DayPicker selected={selected} today={TODAY} {...limits} onPick={onPick} onClose={onClose} anchorRef={anchorRef} />
        </LanguageProvider>
    );
    return { onPick, onClose };
};

const day = (label: string) => screen.getByRole("button", { name: label });

describe("DayPicker", () => {
    it("shows the selected day's month and picks a day", () => {
        const { onPick, onClose } = renderPicker();
        expect(screen.getByRole("dialog", { name: "Go to a date" })).toBeTruthy();
        expect(screen.getByText("December 2026")).toBeTruthy();
        expect(day("Tuesday, December 1, 2026").getAttribute("aria-current")).toBeNull();
        expect(day("Sunday, December 6, 2026").getAttribute("aria-current")).toBe("date");

        fireEvent.click(day("Thursday, December 3, 2026"));
        expect(onPick).toHaveBeenCalledWith("2026-12-03");
        expect(onClose).toHaveBeenCalledWith("pick");
    });

    it("disables days outside the range", () => {
        const { onPick } = renderPicker();
        // After today.
        expect(day("Monday, December 7, 2026")).toBeDisabled();
        fireEvent.click(day("Monday, December 7, 2026"));
        expect(onPick).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
        expect(screen.getByText("November 2026")).toBeTruthy();
        // Before the first day with history.
        expect(day("Thursday, November 19, 2026")).toBeDisabled();
        expect(day("Friday, November 20, 2026")).not.toBeDisabled();
    });

    it("stops month navigation at the months holding the limits", () => {
        renderPicker();
        expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();
        fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
        expect(screen.getByRole("button", { name: "Previous month" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Next month" })).not.toBeDisabled();
    });

    it("closes on Escape and on a click outside, but not on its anchor", () => {
        const { onClose } = renderPicker();
        fireEvent.mouseDown(screen.getByText("anchor"));
        expect(onClose).not.toHaveBeenCalled();
        fireEvent.mouseDown(screen.getByText("elsewhere"));
        expect(onClose).toHaveBeenLastCalledWith("outside");
        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
        expect(onClose).toHaveBeenLastCalledWith("escape");
    });

    it("moves with the keyboard, never past the range", () => {
        const { onPick } = renderPicker();
        expect(document.activeElement).toBe(day("Tuesday, December 1, 2026"));

        fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
        expect(document.activeElement).toBe(day("Wednesday, December 2, 2026"));
        fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
        expect(screen.getByText("November 2026")).toBeTruthy();
        expect(document.activeElement).toBe(day("Wednesday, November 25, 2026"));
        // A month ahead is December 25: clamped to today.
        fireEvent.keyDown(document.activeElement!, { key: "PageDown" });
        expect(document.activeElement).toBe(day("Sunday, December 6, 2026"));

        // Enter on a native button is a click.
        fireEvent.click(document.activeElement!);
        expect(onPick).toHaveBeenCalledWith(TODAY);
    });

    describe("without limits, as in the agenda", () => {
        it("lets every day be picked, future ones included", () => {
            const { onPick } = renderPicker("2026-12-01", { unlimited: true });
            expect(screen.queryAllByRole("button", { name: /2026$/ }).some(b => (b as HTMLButtonElement).disabled)).toBe(false);
            fireEvent.click(day("Thursday, December 24, 2026"));
            expect(onPick).toHaveBeenCalledWith("2026-12-24");
        });

        it("never stops month navigation", () => {
            renderPicker("2026-12-01", { unlimited: true });
            const next = screen.getByRole("button", { name: "Next month" });
            fireEvent.click(next);
            fireEvent.click(next);
            expect(screen.getByText("February 2027")).toBeTruthy();
            expect(next).not.toBeDisabled();

            const previous = screen.getByRole("button", { name: "Previous month" });
            for (let i = 0; i < 14; i++) fireEvent.click(previous);
            expect(screen.getByText("December 2025")).toBeTruthy();
            expect(previous).not.toBeDisabled();
        });

        it("keeps the Today button, which picks today", () => {
            const { onPick } = renderPicker("2027-03-10", { unlimited: true });
            fireEvent.click(screen.getByRole("button", { name: "Today" }));
            expect(onPick).toHaveBeenCalledWith(TODAY);
        });
    });
});
