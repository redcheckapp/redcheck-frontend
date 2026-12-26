import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CheckboxStyleProvider } from "../context/CheckboxStyleContext";
import { LanguageProvider } from "../context/LanguageContext";
import type { TaskResponse } from "../types";
import { TaskRow } from "./TaskRow";
import { makeTask, startInEnglish } from "./testing";

const actions = { onToggle: vi.fn(), onToggleSelect: vi.fn(), onLongPress: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };

const row = (task: TaskResponse, isSelecting = false) => (
    <LanguageProvider>
        <CheckboxStyleProvider>
            <ul><TaskRow task={task} roomy isSelecting={isSelecting} isSelected={false} isCollapsed={false} {...actions} /></ul>
        </CheckboxStyleProvider>
    </LanguageProvider>
);

const pending = makeTask(1, "Finish the lab");
const completed = { ...pending, completed: true };

describe("TaskRow", () => {
    beforeEach(() => {
        startInEnglish();
        vi.clearAllMocks();
    });

    it("strikes a task with the pen when it is completed, once", () => {
        const { rerender } = render(row(pending));
        const title = screen.getByText("Finish the lab");
        expect(title).not.toHaveClass("pen-strike");

        rerender(row(completed));
        expect(title).toHaveClass("pen-strike", "pen-strike-draw");

        // Still the same drawn stroke, on the same element, so it can't replay.
        rerender(row({ ...completed, description: "changed" }));
        expect(screen.getByText("Finish the lab")).toBe(title);

        rerender(row(pending));
        expect(title).not.toHaveClass("pen-strike");
    });

    it("shows a task that was already completed as struck, without drawing it", () => {
        render(row(completed));
        const title = screen.getByText("Finish the lab");
        expect(title).toHaveClass("pen-strike");
        expect(title).not.toHaveClass("pen-strike-draw");
    });

    it("uses the person's checkbox shape and icon", () => {
        localStorage.setItem("rc_checkbox_style", "circle");
        localStorage.setItem("rc_checkbox_icon", "star");
        render(row(completed));
        const mark = screen.getByTestId("check-mark");
        expect(mark).toHaveClass("rounded-full");
        expect(mark.querySelector(".lucide-star")).not.toBeNull();
    });

    describe("what matters first", () => {
        beforeEach(() => { vi.useFakeTimers({ now: new Date(2026, 11, 26, 12, 0), toFake: ["Date"] }); });
        afterEach(() => { vi.useRealTimers(); });

        it.each([
            ["2026-12-24T10:00:00", /^Overdue since Dec 24$/, "bg-boli"],
            ["2026-12-26T18:00:00", /^Today, /, "bg-red-100"],
            ["2026-12-27T18:00:00", /^Tomorrow, /, "bg-yellow-100"],
            ["2026-12-28T18:00:00", /^Day after tomorrow, /, "bg-green-100"],
        ])("gives a deadline on %s its words and its color", (deadline, words, color) => {
            render(row({ ...pending, deadline }));
            expect(screen.getByText(words)).toHaveClass(color);
        });

        it("leaves later deadlines and completed tasks quiet", () => {
            const { rerender } = render(row({ ...pending, deadline: "2026-12-30T18:00:00" }));
            expect(screen.getByText(/^Wednesday, /).className).not.toMatch(/\bbg-/);
            rerender(row({ ...completed, deadline: "2026-12-26T18:00:00", priority: "HIGH" }));
            expect(screen.getByText(/^Today, /).className).not.toMatch(/\bbg-/);
            expect(screen.queryByText("High priority")).toBeNull();
        });

        it("gives priority a color of its own, and nothing to medium", () => {
            const { rerender } = render(row({ ...pending, priority: "HIGH" }));
            expect(screen.getByText("High priority")).toHaveClass("bg-orange-100");
            rerender(row({ ...pending, priority: "LOW" }));
            expect(screen.getByText("Low priority")).toHaveClass("bg-mesa/8");
            rerender(row(pending));
            expect(screen.queryByText(/priority/)).toBeNull();
        });
    });

    it("toggles from the checkbox, and selects from anywhere on the row while selecting", () => {
        const { rerender } = render(row(pending));
        fireEvent.click(screen.getByRole("checkbox"));
        expect(actions.onToggle).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByText("Finish the lab"));
        expect(actions.onToggleSelect).not.toHaveBeenCalled();

        rerender(row(pending, true));
        fireEvent.click(screen.getByText("Finish the lab"));
        fireEvent.click(screen.getByRole("checkbox"));
        expect(actions.onToggleSelect).toHaveBeenCalledTimes(2);
        expect(actions.onToggle).toHaveBeenCalledOnce();
    });
});
