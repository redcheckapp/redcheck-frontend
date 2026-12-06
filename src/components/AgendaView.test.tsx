import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { LanguageProvider } from "../context/LanguageContext";
import { AgendaView } from "./AgendaView";

vi.mock("../api/progressRecordApi", () => ({ getProgressHeatmap: vi.fn().mockResolvedValue([]) }));
vi.mock("../api/taskApi", () => ({ getTasksForDateRange: vi.fn().mockResolvedValue([]) }));
vi.mock("../api/calendarEventApi", () => ({
    getCalendarEventsForDateRange: vi.fn().mockResolvedValue([]),
    createCalendarEvent: vi.fn(),
    updateCalendarEvent: vi.fn(),
    deleteCalendarEvent: vi.fn(),
}));
vi.mock("../api/recurringCalendarEventApi", () => ({ createRecurringCalendarEvent: vi.fn() }));
vi.mock("../api/eventCategoryApi", () => ({ getEventCategories: vi.fn().mockResolvedValue([]) }));

const renderAgenda = () =>
    render(
        <LanguageProvider>
            <AgendaView
                subjects={[]}
                onCreateTask={vi.fn()}
                onUpdateTask={vi.fn()}
                onDeleteTask={vi.fn()}
                onToggleTask={vi.fn()}
            />
        </LanguageProvider>
    );

const title = () => screen.getByRole("heading", { level: 1 }).textContent ?? "";
const openPicker = () => fireEvent.click(screen.getByRole("button", { name: "Jump to a date" }));
// The header has its own "Today" button too; this is the picker's.
const pickerToday = () => within(screen.getByRole("dialog", { name: "Go to a date" })).getByRole("button", { name: "Today" });

describe("AgendaView jump to date", () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date(2026, 11, 6, 12));
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it("opens the shared DayPicker, with no limits and a Today button", () => {
        renderAgenda();
        openPicker();
        expect(screen.getByRole("dialog", { name: "Go to a date" })).toBeTruthy();
        expect(pickerToday()).toBeTruthy();
        expect(screen.getByRole("button", { name: "Next month" })).not.toBeDisabled();
        expect(screen.getByRole("button", { name: "Thursday, December 24, 2026" })).not.toBeDisabled();
    });

    it("moves the agenda to the picked day, future ones included, and Today brings it back", () => {
        renderAgenda();
        expect(title()).toMatch(/december/i);

        openPicker();
        const next = screen.getByRole("button", { name: "Next month" });
        fireEvent.click(next);
        fireEvent.click(next);
        fireEvent.click(screen.getByRole("button", { name: "Wednesday, February 10, 2027" }));
        expect(screen.queryByRole("dialog", { name: "Go to a date" })).toBeNull();
        expect(title()).toMatch(/february/i);
        expect(title()).toMatch(/2027/);

        openPicker();
        fireEvent.click(pickerToday());
        expect(title()).toMatch(/december/i);
        expect(title()).toMatch(/2026/);
    });
});
