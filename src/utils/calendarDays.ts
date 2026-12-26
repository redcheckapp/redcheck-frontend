import type { CalendarEventResponse, SubjectWithTasks, TaskResponse } from "../types";

// The calendar's date rules, with no state and no markup. Both calendars
// (Legacy's AgendaView and Cuaderno's) go through these.

export type CalendarView = "day" | "week" | "month";
export type CalendarTask = TaskResponse & { subjectName: string };

export const CALENDAR_VIEWS: CalendarView[] = ["day", "week", "month"];

export const DAY_VIEW_HOUR_START = 0;
export const DAY_VIEW_HOUR_END = 23;
export const DAY_VIEW_HOURS = Array.from({ length: DAY_VIEW_HOUR_END - DAY_VIEW_HOUR_START + 1 }, (_, i) => i + DAY_VIEW_HOUR_START);

// The hourly grid's row height (h-20). Every vertical position in Day view is
// worked out from it, in rem, so it follows the root font size.
export const DAY_VIEW_ROW_HEIGHT_REM = 5;
// A 5 minute event still gets this much height, so its title can be read.
export const MIN_EVENT_BLOCK_HEIGHT_REM = 1.5;

// Week cells are one tall row, so more tasks fit before "+N more".
export const WEEK_CELL_TASK_LIMIT = 6;

const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const pendingFirst = (a: { completed: boolean }, b: { completed: boolean }) =>
    a.completed === b.completed ? 0 : a.completed ? 1 : -1;

// Tasks due on a day, from the dashboard's own data. It only has pending and
// completed-today tasks, so past days need getHistoricalTasksForDate.
export const getTasksForDate = (subjects: SubjectWithTasks[], date: Date): CalendarTask[] =>
    subjects
        .flatMap(subject =>
            subject.tasks
                .filter(task => task.deadline && isSameDay(new Date(task.deadline), date))
                .map(task => ({ ...task, subjectName: subject.name }))
        )
        .sort(pendingFirst);

export const isDateInPast = (date: Date, today: Date) => date < today && date.toDateString() !== today.toDateString();

export const formatDateKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

// The same over the flat list of GET /tasks?from=&to=, which does include
// completed tasks but not the name of their subject.
export const getHistoricalTasksForDate = (
    tasks: TaskResponse[],
    subjectNameById: Map<number, string>,
    date: Date
): CalendarTask[] =>
    tasks
        .filter(task => task.deadline && isSameDay(new Date(task.deadline), date))
        .map(task => ({ ...task, subjectName: subjectNameById.get(task.subjectId) ?? "" }))
        .sort(pendingFirst);

// A whole-day number for a date, read in local time and anchored in UTC. Two
// instants of the same day always give the same integer, so comparing events
// with days has no hour or DST boundary left to be off by one.
export const dayIndex = (date: Date): number =>
    Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);

// The whole days an event falls on, both inclusive.
export const getEventDaySpan = (event: CalendarEventResponse) => ({
    startDayIdx: dayIndex(new Date(event.startDateTime)),
    endDayIdx: dayIndex(new Date(event.endDateTime)),
});

export const getEventsForDate = (events: CalendarEventResponse[], date: Date): CalendarEventResponse[] => {
    const d = dayIndex(date);
    return events
        .filter(ev => {
            const span = getEventDaySpan(ev);
            return span.startDayIdx <= d && span.endDayIdx >= d;
        })
        .sort((a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime());
};

export const formatMinutesOfDay = (minutes: number) =>
    new Date(2000, 0, 1, 0, minutes).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

// Monday to Sunday of the week a date is in.
export const weekDaysOf = (date: Date): Date[] => {
    const day = date.getDay();
    const monday = new Date(date);
    monday.setDate(date.getDate() - day + (day === 0 ? -6 : 1));
    return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        return d;
    });
};

// A month as whole weeks from Monday; null for the cells of other months.
export const monthLayout = (year: number, month: number) => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const sundayFirst = new Date(year, month, 1).getDay();
    const firstDayOfMonth = sundayFirst === 0 ? 6 : sundayFirst - 1;
    const rowsNeeded = Math.ceil((firstDayOfMonth + daysInMonth) / 7);
    const cells = Array.from({ length: rowsNeeded * 7 }, (_, i) => {
        const dayNumber = i - firstDayOfMonth + 1;
        return dayNumber > 0 && dayNumber <= daysInMonth ? dayNumber : null;
    });
    return { daysInMonth, firstDayOfMonth, rowsNeeded, cells };
};

// The part of an all-day event that falls in one row of the month's grid.
export interface MonthEventSegment {
    event: CalendarEventResponse;
    row: number; // 0-based grid row
    colStart: number; // 0-6, Monday is 0
    colEnd: number; // 0-6, inclusive
    lane: number; // vertical slot within the row
    isStart: boolean; // has the event's real first day
    isEnd: boolean; // has the event's real last day
}

// All-day events are one continuous bar across the days they cover, split in
// one segment per row. Overlapping ones get different lanes, and a lane is
// only reused once its previous event has ended.
export const layoutMonthEvents = (events: CalendarEventResponse[], year: number, month: number) => {
    const { daysInMonth, firstDayOfMonth } = monthLayout(year, month);
    const monthStartIdx = dayIndex(new Date(year, month, 1));
    const monthEndIdx = dayIndex(new Date(year, month, daysInMonth));

    const raw: (Omit<MonthEventSegment, "lane"> & { spanStartIdx: number })[] = [];
    for (const event of events) {
        if (!event.allDay) continue;
        const span = getEventDaySpan(event);
        const clippedEnd = Math.min(span.endDayIdx, monthEndIdx);
        let cursor = Math.max(span.startDayIdx, monthStartIdx);
        while (cursor <= clippedEnd) {
            const cellIndex = firstDayOfMonth + (cursor - monthStartIdx);
            const colStart = cellIndex % 7;
            const extra = Math.min(6 - colStart, clippedEnd - cursor);
            raw.push({
                event,
                row: Math.floor(cellIndex / 7),
                colStart,
                colEnd: colStart + extra,
                isStart: cursor === span.startDayIdx,
                isEnd: cursor + extra === span.endDayIdx,
                spanStartIdx: span.startDayIdx,
            });
            cursor += extra + 1;
        }
    }

    // Earlier and then longer events take the lower lanes.
    raw.sort((a, b) => a.spanStartIdx - b.spanStartIdx || (b.colEnd - b.colStart) - (a.colEnd - a.colStart));

    const rowLaneEnds: number[][] = [];
    const segments: MonthEventSegment[] = raw.map(segment => {
        const lanes = (rowLaneEnds[segment.row] ??= []);
        let lane = lanes.findIndex(end => end < segment.colStart);
        if (lane === -1) lane = lanes.length;
        lanes[lane] = segment.colEnd;
        return { ...segment, lane };
    });

    return { segments, rowLaneCounts: rowLaneEnds.map(lanes => lanes.length) };
};

export interface DayEventBlock {
    event: CalendarEventResponse;
    start: Date; // clipped to the day
    end: Date;
    startMinutes: number; // since the day's midnight
    endMinutes: number;
    col: number; // column within its group of overlapping events
    totalCols: number; // columns of that group
}

// Places a day's timed events by their real duration, side by side when they
// overlap. Events are clipped to the day, grouped while each one starts before
// the group ends, and given the lowest free column. The column count belongs
// to the group, so an overlap elsewhere doesn't narrow the others.
export const layoutTimedEventsForDay = (events: CalendarEventResponse[], date: Date): DayEventBlock[] => {
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const clipped = events
        .filter(ev => !ev.allDay)
        .map(ev => {
            const rawStart = new Date(ev.startDateTime);
            const rawEnd = new Date(ev.endDateTime);
            const start = rawStart < dayStart ? dayStart : rawStart;
            const end = rawEnd > dayEnd ? dayEnd : rawEnd;
            const startMinutes = (start.getTime() - dayStart.getTime()) / 60000;
            // An event with no duration still counts as 15 minutes.
            const endMinutes = Math.max(startMinutes + 15, (end.getTime() - dayStart.getTime()) / 60000);
            return { event: ev, start, end, startMinutes, endMinutes };
        })
        .sort((a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes);

    const results: DayEventBlock[] = [];
    let groupStart = 0;
    while (groupStart < clipped.length) {
        let groupEnd = clipped[groupStart].endMinutes;
        let next = groupStart + 1;
        while (next < clipped.length && clipped[next].startMinutes < groupEnd) {
            groupEnd = Math.max(groupEnd, clipped[next].endMinutes);
            next++;
        }

        const columnEnds: number[] = [];
        const group = clipped.slice(groupStart, next).map(item => {
            let col = columnEnds.findIndex(end => end <= item.startMinutes);
            if (col === -1) col = columnEnds.length;
            columnEnds[col] = item.endMinutes;
            return { ...item, col };
        });
        results.push(...group.map(item => ({ ...item, totalCols: columnEnds.length })));

        groupStart = next;
    }
    return results;
};

// The title over the calendar. The short one is for narrow screens and only
// differs in Day view, the one that doesn't fit.
export const calendarTitles = (view: CalendarView, date: Date, months: string[]) => {
    const year = date.getFullYear();
    if (view === "month") {
        const title = `${months[date.getMonth()]} ${year}`;
        return { title, shortTitle: title };
    }
    if (view === "week") {
        const days = weekDaysOf(date);
        const [first, last] = [days[0], days[6]];
        const title = first.getMonth() === last.getMonth()
            ? `${first.getDate()} - ${last.getDate()} ${months[first.getMonth()]} ${first.getFullYear()}`
            : `${first.getDate()} ${months[first.getMonth()].substring(0, 3)} - ${last.getDate()} ${months[last.getMonth()].substring(0, 3)} ${last.getFullYear()}`;
        return { title, shortTitle: title };
    }
    const month = months[date.getMonth()];
    return {
        title: `${date.getDate()} ${month} ${year}`,
        shortTitle: `${date.getDate()} ${month.substring(0, 3)} ${year}`,
    };
};
