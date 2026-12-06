import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import viewSource from "./DayHistoryView.tsx?raw";
import navigatorSource from "./DayNavigator.tsx?raw";
import { LanguageProvider } from "../context/LanguageContext";
import { ThemeProvider } from "../context/ThemeContext";
import { CheckboxStyleProvider } from "../context/CheckboxStyleContext";
import { DayHistoryView } from "./DayHistoryView";
import { getDayHistory } from "../api/historyApi";
import type { DayHistory, SnapshotTask } from "../types";

vi.mock("../api/historyApi");

const task = (id: number, title: string, status: SnapshotTask["status"]): SnapshotTask => ({
    id, title, description: null, priority: "MEDIUM", deadline: null,
    completedDate: status === "COMPLETED" ? "2026-12-05T10:15:00" : null,
    recurring: false, status,
});

const makeDay = (overrides: Partial<DayHistory> = {}): DayHistory => ({
    date: "2026-12-05",
    source: "LIVE",
    capturedAt: "2026-12-06T00:00:30",
    summary: { total: 4, completed: 1, pending: 1, overdue: 2 },
    subjects: [
        { id: 1, name: "Algebra", archived: false, tasks: [task(1, "Exercise sheet", "COMPLETED"), task(2, "Read chapter 3", "PENDING"), task(3, "Lab report", "OVERDUE")] },
        { id: 2, name: "History", archived: false, tasks: [task(4, "Essay draft", "OVERDUE")] },
        { id: 3, name: "Old course", archived: true, tasks: [task(5, "Archived task", "PENDING")] },
    ],
    ...overrides,
});

const renderView = (onBackToToday = vi.fn()) => {
    render(
        <LanguageProvider>
            <ThemeProvider>
                <CheckboxStyleProvider>
                    <DayHistoryView date="2026-12-05" onBackToToday={onBackToToday} />
                </CheckboxStyleProvider>
            </ThemeProvider>
        </LanguageProvider>
    );
    return onBackToToday;
};

describe("DayHistoryView", () => {
    beforeEach(() => {
        vi.mocked(getDayHistory).mockReset();
    });

    it("shows how the day ended: subjects first, overdue last", async () => {
        vi.mocked(getDayHistory).mockResolvedValue(makeDay());
        renderView();
        await screen.findByText("Exercise sheet");

        const titles = screen.getAllByText(/Lab report|Essay draft|Exercise sheet|Read chapter 3/).map(el => el.textContent);
        expect(titles).toEqual(["Exercise sheet", "Read chapter 3", "Lab report", "Essay draft"]);
        expect(screen.getByRole("img", { name: "Completed" })).toBeTruthy();
    });

    it("lists every subject like today's list, with no dot before its name", async () => {
        vi.mocked(getDayHistory).mockResolvedValue(makeDay());
        renderView();

        // History only had overdue tasks: still listed, as an empty subject.
        const history = await screen.findByRole("region", { name: "History" });
        expect(history).toHaveTextContent("No tasks");
        expect(history.querySelector("h2")?.children.length).toBe(0);
        expect(screen.getByRole("region", { name: "Algebra" }).querySelector("h2")?.children.length).toBe(0);
    });

    it("hides archived subjects in a live snapshot", async () => {
        vi.mocked(getDayHistory).mockResolvedValue(makeDay());
        renderView();
        await screen.findByText("Exercise sheet");
        expect(screen.queryByText("Archived task")).toBeNull();
    });

    it("is read only: the only control is Back to today", async () => {
        vi.mocked(getDayHistory).mockResolvedValue(makeDay());
        const onBack = renderView();
        await screen.findByText("Exercise sheet");

        expect(screen.getAllByRole("button").map(b => b.textContent)).toEqual(["Back to today"]);
        expect(screen.queryByRole("checkbox")).toBeNull();
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(document.querySelector("input, textarea, select, [contenteditable]")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Back to today" }));
        expect(onBack).toHaveBeenCalled();
    });

    it.each(["LIVE", "RECONSTRUCTED"] as const)("a %s day's banner says only Read only and Back to today", async source => {
        vi.mocked(getDayHistory).mockResolvedValue(makeDay({ source }));
        renderView();
        await screen.findByText("Exercise sheet");

        const banner = screen.getByRole("note");
        expect(banner.textContent?.replace(/\s+/g, "")).toBe("ReadonlyBacktotoday");
        for (const gone of [/how your day ended/, /Reconstructed day/, /rebuilt it from your data/, /completed$/, /\d+ overdue/]) {
            expect(screen.queryByText(gone)).toBeNull();
        }
    });

    it("keeps archived subjects in a reconstructed day", async () => {
        vi.mocked(getDayHistory).mockResolvedValue(makeDay({ source: "RECONSTRUCTED" }));
        renderView();
        // A reconstructed day can't know old archive state, so it keeps them.
        expect(await screen.findByText("Archived task")).toBeTruthy();
    });

    it("shows the empty state for a day with no tasks", async () => {
        vi.mocked(getDayHistory).mockResolvedValue(makeDay({ subjects: [] }));
        renderView();
        expect(await screen.findByText("You had no tasks this day")).toBeTruthy();
    });

    it("offers a retry when loading fails", async () => {
        vi.mocked(getDayHistory).mockRejectedValueOnce(new Error("offline")).mockResolvedValue(makeDay());
        renderView();
        fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
        expect(await screen.findByText("Exercise sheet")).toBeTruthy();
    });

    it("imports no API that changes data", () => {
        for (const source of [viewSource, navigatorSource]) {
            const apiImports = [...source.matchAll(/from\s+["']\.\.\/api\/([^"']+)["']/g)].map(m => m[1]);
            expect(apiImports.every(name => name === "historyApi")).toBe(true);
        }
    });
});
