// Pure helpers for the day history view (flip back through past days):
// date stepping within the available range, the ?day= URL parameter, and
// the mobile page-flip swipe. Dates are "YYYY-MM-DD" strings in the user's
// local calendar throughout; "today" is represented as null.

import type { DayHistory, DayHistoryBounds, SnapshotSubject } from "../types";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (n: number) => String(n).padStart(2, "0");

export const toIsoDate = (date: Date): string =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// Strict: rejects anything that isn't a real calendar date (2026-02-30).
export const parseIsoDate = (value: string | null | undefined): Date | null => {
    if (!value) return null;
    const match = ISO_DATE.exec(value);
    if (!match) return null;
    const [, y, m, d] = match.map(Number);
    const date = new Date(y, m - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
    return date;
};

export const addDays = (iso: string, days: number): string => {
    const date = parseIsoDate(iso);
    if (!date) throw new Error(`Not an ISO date: ${iso}`);
    date.setDate(date.getDate() + days);
    return toIsoDate(date);
};

export const todayIso = (now: Date = new Date()): string => toIsoDate(now);

// Which past day ?day= points at, or null for today. A missing, malformed,
// future or out-of-range value falls back to today. `bounds` undefined means
// "not loaded yet": only the date itself is checked then, so a reload on a
// past day doesn't bounce to today before the bounds arrive.
export const resolveDayParam = (
    param: string | null,
    today: string,
    bounds?: DayHistoryBounds | null
): string | null => {
    if (!param || !parseIsoDate(param) || param >= today) return null;
    if (bounds === undefined) return param;
    if (!bounds || !bounds.firstDate || !bounds.lastDate) return null;
    if (param < bounds.firstDate || param > bounds.lastDate) return null;
    return param;
};

// The day before `current` (null = today), or undefined when there is none.
// From today it goes to the newest day with history, normally yesterday.
export const previousDay = (current: string | null, bounds: DayHistoryBounds | null | undefined): string | undefined => {
    if (!bounds?.firstDate || !bounds.lastDate) return undefined;
    if (current === null) return bounds.lastDate;
    const prev = addDays(current, -1);
    return prev >= bounds.firstDate ? prev : undefined;
};

// The day after `current`, or null (today) once past the newest day with
// history. undefined from today: the future has no snapshot.
export const nextDay = (current: string | null, bounds: DayHistoryBounds | null | undefined): string | null | undefined => {
    if (current === null) return undefined;
    const next = addDays(current, 1);
    if (!bounds?.lastDate || next > bounds.lastDate) return null;
    return next;
};

// --- What the photo shows ---

// Mirrors today's list: archived subjects are hidden there, so a live
// snapshot hides them too. A reconstructed one can't know whether a subject
// was archived back then (its flag is today's), so it keeps them rather
// than lose that day's tasks.
export const visibleSubjects = (day: DayHistory): SnapshotSubject[] =>
    day.source === "LIVE" ? day.subjects.filter(subject => !subject.archived) : day.subjects;

// Counted from what's shown, so the line always matches the list below it.
export const summarize = (subjects: SnapshotSubject[]) => {
    const tasks = subjects.flatMap(subject => subject.tasks);
    return {
        total: tasks.length,
        completed: tasks.filter(task => task.status === "COMPLETED").length,
        overdue: tasks.filter(task => task.status === "OVERDUE").length,
    };
};

// --- Date picker ---

// The weeks a month calendar shows, as ISO dates: whole weeks, so the first
// and last are padded with days from the neighbouring months. `month` is
// 0-based like Date's; `weekStartsOn` 0 = Sunday, 1 = Monday.
export const monthGrid = (year: number, month: number, weekStartsOn = 1): string[][] => {
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const lead = (first.getDay() - weekStartsOn + 7) % 7;
    const weekCount = Math.ceil((lead + daysInMonth) / 7);
    const start = toIsoDate(new Date(year, month, 1 - lead));
    return Array.from({ length: weekCount }, (_, w) =>
        Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d))
    );
};

// The same day `months` months away, kept inside the shorter month
// (31 Jan + 1 month = 28 Feb).
export const addMonths = (iso: string, months: number): string => {
    const date = parseIsoDate(iso);
    if (!date) throw new Error(`Not an ISO date: ${iso}`);
    const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(date.getDate(), lastDay));
    return toIsoDate(target);
};

// --- Mobile page-flip swipe ---

export const SWIPE_MIN_DISTANCE_PX = 60;
export const SWIPE_HORIZONTAL_RATIO = 1.5;
// Touches that start this close to either screen edge are left alone: the
// system back gesture and the sidebar drawer live there.
export const SWIPE_EDGE_ZONE_PX = 24;

export interface SwipeInput {
    startX: number;
    startY: number;
    endX: number;
    endY: number;
    viewportWidth: number;
}

// Swiping right goes back a day ("previous"), left goes forward ("next"),
// like turning a paper planner's pages. null = not a page flip.
export const decideSwipe = ({ startX, startY, endX, endY, viewportWidth }: SwipeInput): "previous" | "next" | null => {
    if (startX < SWIPE_EDGE_ZONE_PX || startX > viewportWidth - SWIPE_EDGE_ZONE_PX) return null;
    const dx = endX - startX;
    const dy = endY - startY;
    if (Math.abs(dx) < SWIPE_MIN_DISTANCE_PX) return null;
    if (Math.abs(dx) < SWIPE_HORIZONTAL_RATIO * Math.abs(dy)) return null;
    return dx > 0 ? "previous" : "next";
};

// --- Desktop shortcuts ---

// Arrow keys and T only flip days when the user isn't typing somewhere and
// nothing else already handled the key.
export const isHistoryShortcutTarget = (event: KeyboardEvent): boolean => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return false;
    const target = event.target as HTMLElement | null;
    if (!target || typeof target.closest !== "function") return true;
    if (target.isContentEditable) return false;
    return !target.closest("input, textarea, select, [contenteditable='true']");
};
