import { describe, it, expect } from "vitest";
import type { TaskPriority } from "../types";
import { getPriorityColor, PRIORITY_ORDER, sortTasksByPriority } from "./priorityColors";

type Item = { id: number; priority: TaskPriority };

const ALL_PRIORITIES: TaskPriority[] = ["HIGH", "MEDIUM", "LOW"];

describe("PRIORITY_ORDER", () => {
    it("lists priorities highest first", () => {
        expect(PRIORITY_ORDER).toEqual(["HIGH", "MEDIUM", "LOW"]);
    });
});

describe("sortTasksByPriority", () => {
    it("orders HIGH, then MEDIUM, then LOW", () => {
        const tasks: Item[] = [
            { id: 1, priority: "LOW" },
            { id: 2, priority: "HIGH" },
            { id: 3, priority: "MEDIUM" },
        ];
        expect(sortTasksByPriority(tasks).map((t) => t.priority)).toEqual(["HIGH", "MEDIUM", "LOW"]);
    });

    it("keeps the relative order of tasks sharing a priority", () => {
        const tasks: Item[] = [
            { id: 1, priority: "MEDIUM" },
            { id: 2, priority: "LOW" },
            { id: 3, priority: "HIGH" },
            { id: 4, priority: "MEDIUM" },
            { id: 5, priority: "HIGH" },
            { id: 6, priority: "LOW" },
            { id: 7, priority: "MEDIUM" },
        ];
        expect(sortTasksByPriority(tasks).map((t) => t.id)).toEqual([3, 5, 1, 4, 7, 2, 6]);
    });

    it("returns a new array and leaves the input untouched", () => {
        const tasks: Item[] = [
            { id: 1, priority: "LOW" },
            { id: 2, priority: "HIGH" },
        ];
        const snapshot = tasks.map((t) => ({ ...t }));
        const sorted = sortTasksByPriority(tasks);
        expect(sorted).not.toBe(tasks);
        expect(tasks).toEqual(snapshot);
    });

    it("handles an empty list", () => {
        expect(sortTasksByPriority([])).toEqual([]);
    });
});

describe("getPriorityColor", () => {
    it.each(ALL_PRIORITIES)("returns bg, text, dot and border classes for %s", (priority) => {
        const color = getPriorityColor(priority);
        for (const key of ["bg", "text", "dot", "border"] as const) {
            expect(typeof color[key]).toBe("string");
            expect(color[key].length).toBeGreaterThan(0);
        }
    });

    it("uses a different dot class for each priority", () => {
        const dots = ALL_PRIORITIES.map((p) => getPriorityColor(p).dot);
        expect(new Set(dots).size).toBe(ALL_PRIORITIES.length);
    });
});
