import { describe, it, expect } from "vitest";
import {
    addDays, addMonths, decideSwipe, isHistoryShortcutTarget, monthGrid, nextDay, parseIsoDate, previousDay,
    resolveDayParam, summarize, toIsoDate, visibleSubjects,
} from "./dayHistory";
import type { DayHistory, DayHistoryBounds, SnapshotSubject } from "../types";

const bounds: DayHistoryBounds = { firstDate: "2026-11-20", lastDate: "2026-12-05" };
const TODAY = "2026-12-06";

describe("dates", () => {
    it("parses only real calendar dates", () => {
        expect(parseIsoDate("2026-12-06")).not.toBeNull();
        expect(parseIsoDate("2026-02-30")).toBeNull();
        expect(parseIsoDate("2026-1-5")).toBeNull();
        expect(parseIsoDate("yesterday")).toBeNull();
        expect(parseIsoDate(null)).toBeNull();
    });

    it("steps across month and year ends", () => {
        expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
        expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
        expect(toIsoDate(new Date(2026, 0, 5))).toBe("2026-01-05");
    });
});

describe("monthGrid", () => {
    it("pads whole weeks starting on Monday", () => {
        // December 2026 starts on a Tuesday.
        const weeks = monthGrid(2026, 11);
        expect(weeks[0][0]).toBe("2026-11-30");
        expect(weeks[0][1]).toBe("2026-12-01");
        expect(weeks.at(-1)?.at(-1)).toBe("2027-01-03");
        expect(weeks.every(week => week.length === 7)).toBe(true);
        expect(weeks).toHaveLength(5);
    });

    it("can start on Sunday", () => {
        expect(monthGrid(2026, 11, 0)[0][0]).toBe("2026-11-29");
    });

    it("shows six weeks when the month needs them", () => {
        // August 2026 starts on a Saturday and has 31 days.
        const weeks = monthGrid(2026, 7);
        expect(weeks).toHaveLength(6);
        expect(weeks[0][5]).toBe("2026-08-01");
        expect(weeks[5][0]).toBe("2026-08-31");
    });

    it("steps months keeping the day inside the shorter month", () => {
        expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
        expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
        expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
    });
});

describe("resolveDayParam", () => {
    it("falls back to today for missing, invalid or future values", () => {
        expect(resolveDayParam(null, TODAY, bounds)).toBeNull();
        expect(resolveDayParam("nonsense", TODAY, bounds)).toBeNull();
        expect(resolveDayParam("2026-02-30", TODAY, bounds)).toBeNull();
        expect(resolveDayParam(TODAY, TODAY, bounds)).toBeNull();
        expect(resolveDayParam("2027-01-01", TODAY, bounds)).toBeNull();
    });

    it("falls back to today outside the range with history", () => {
        expect(resolveDayParam("2026-11-19", TODAY, bounds)).toBeNull();
        expect(resolveDayParam("2026-12-01", TODAY, { firstDate: null, lastDate: null })).toBeNull();
        expect(resolveDayParam("2026-12-01", TODAY, null)).toBeNull();
    });

    it("keeps a valid past day, even before the bounds load", () => {
        expect(resolveDayParam("2026-12-01", TODAY, bounds)).toBe("2026-12-01");
        expect(resolveDayParam("2026-12-01", TODAY, undefined)).toBe("2026-12-01");
    });
});

describe("previousDay / nextDay", () => {
    it("goes from today to the newest day with history", () => {
        expect(previousDay(null, bounds)).toBe("2026-12-05");
    });

    it("stops at the first day", () => {
        expect(previousDay("2026-11-21", bounds)).toBe("2026-11-20");
        expect(previousDay("2026-11-20", bounds)).toBeUndefined();
    });

    it("has nowhere to go back without history", () => {
        expect(previousDay(null, undefined)).toBeUndefined();
        expect(previousDay(null, { firstDate: null, lastDate: null })).toBeUndefined();
    });

    it("returns to today after the newest day, and never past today", () => {
        expect(nextDay("2026-12-04", bounds)).toBe("2026-12-05");
        expect(nextDay("2026-12-05", bounds)).toBeNull();
        expect(nextDay(null, bounds)).toBeUndefined();
    });
});

describe("decideSwipe", () => {
    const base = { startX: 200, startY: 300, endY: 300, viewportWidth: 400 };

    it("swipe right goes back a day, left goes forward", () => {
        expect(decideSwipe({ ...base, endX: 270 })).toBe("previous");
        expect(decideSwipe({ ...base, endX: 130 })).toBe("next");
    });

    it("ignores short swipes", () => {
        expect(decideSwipe({ ...base, endX: 259 })).toBeNull();
    });

    it("ignores mostly vertical movement", () => {
        expect(decideSwipe({ ...base, endX: 280, endY: 360 })).toBeNull();
        expect(decideSwipe({ ...base, endX: 290, endY: 360 })).toBe("previous");
    });

    it("ignores touches that start at either edge", () => {
        expect(decideSwipe({ ...base, startX: 10, endX: 200 })).toBeNull();
        expect(decideSwipe({ ...base, startX: 390, endX: 200 })).toBeNull();
    });
});

describe("isHistoryShortcutTarget", () => {
    const key = (target: EventTarget, init: KeyboardEventInit = {}) => {
        const event = new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true, ...init });
        Object.defineProperty(event, "target", { value: target });
        return event;
    };

    it("accepts keys on the page itself", () => {
        expect(isHistoryShortcutTarget(key(document.body))).toBe(true);
    });

    it("ignores keys typed into fields", () => {
        expect(isHistoryShortcutTarget(key(document.createElement("input")))).toBe(false);
        expect(isHistoryShortcutTarget(key(document.createElement("textarea")))).toBe(false);
        expect(isHistoryShortcutTarget(key(document.createElement("select")))).toBe(false);
    });

    it("ignores handled keys and modifier combinations", () => {
        const handled = key(document.body);
        handled.preventDefault();
        expect(isHistoryShortcutTarget(handled)).toBe(false);
        expect(isHistoryShortcutTarget(key(document.body, { ctrlKey: true }))).toBe(false);
    });
});

describe("visibleSubjects / summarize", () => {
    const subject = (id: number, archived: boolean, statuses: ("COMPLETED" | "PENDING" | "OVERDUE")[]): SnapshotSubject => ({
        id, name: `S${id}`, archived,
        tasks: statuses.map((status, i) => ({
            id: id * 10 + i, title: `T${i}`, description: null, priority: "MEDIUM",
            deadline: null, completedDate: null, recurring: false, status,
        })),
    });
    const day = (source: DayHistory["source"]): DayHistory => ({
        date: "2026-12-05", source, capturedAt: "2026-12-06T00:00:30",
        summary: { total: 0, completed: 0, pending: 0, overdue: 0 },
        subjects: [subject(1, false, ["COMPLETED", "PENDING", "OVERDUE"]), subject(2, true, ["PENDING"])],
    });

    it("hides archived subjects in live snapshots only", () => {
        expect(visibleSubjects(day("LIVE")).map(s => s.id)).toEqual([1]);
        expect(visibleSubjects(day("RECONSTRUCTED")).map(s => s.id)).toEqual([1, 2]);
    });

    it("counts what is shown", () => {
        expect(summarize(visibleSubjects(day("LIVE")))).toEqual({ total: 3, completed: 1, overdue: 1 });
    });
});
