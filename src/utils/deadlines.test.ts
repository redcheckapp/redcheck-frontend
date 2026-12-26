import { describe, expect, it } from "vitest";
import { deadlineUrgency, describeDeadline } from "./deadlines";

const words = { today: "Today", tomorrow: "Tomorrow", dayAfter: "Day after tomorrow" };
const lateAtNight = new Date(2026, 11, 26, 23, 0);

describe("deadlineUrgency", () => {
    it.each([
        ["2026-12-25T23:59:00", "overdue"],
        ["2026-12-26T09:00:00", "today"],
        ["2026-12-26T23:59:00", "today"],
        ["2026-12-27T00:00:00", "tomorrow"],
        ["2026-12-27T09:00:00", "tomorrow"],
        ["2026-12-28T23:59:00", "dayAfter"],
        ["2026-12-29T00:00:00", "later"],
        ["2027-01-15T10:00:00", "later"],
    ])("counts %s by calendar days as %s", (deadline, urgency) => {
        expect(deadlineUrgency(deadline, lateAtNight)).toBe(urgency);
    });
});

describe("describeDeadline", () => {
    it.each([
        ["2026-12-26T23:30:00", "Today, 11:30 PM"],
        ["2026-12-27T09:00:00", "Tomorrow, 9:00 AM"],
        ["2026-12-28T00:00:00", "Day after tomorrow"],
        ["2026-12-29T00:00:00", "Tuesday"],
        ["2027-01-15T00:00:00", "Jan 15, 2027"],
    ])("says %s as %s", (deadline, text) => {
        expect(describeDeadline(deadline, lateAtNight, words, "en-US").replace(/\s/g, " ")).toBe(text);
    });
});
