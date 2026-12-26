import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent, type TouchEvent } from "react";
import { toast } from "react-hot-toast";
import { getProgressHeatmap } from "../api/progressRecordApi";
import { getTasksForDateRange } from "../api/taskApi";
import { getCalendarEventsForDateRange, createCalendarEvent, updateCalendarEvent, deleteCalendarEvent } from "../api/calendarEventApi";
import { createRecurringCalendarEvent } from "../api/recurringCalendarEventApi";
import { getEventCategories } from "../api/eventCategoryApi";
import type { CalendarEventRequest, CalendarEventResponse, EventCategoryResponse, ProgressRecord, RecurringCalendarEventRequest, SubjectWithTasks, TaskRequest, TaskResponse } from "../types";
import { triggerHapticFeedback } from "../utils/feedback";
import {
    DAY_VIEW_HOUR_END, DAY_VIEW_HOUR_START, formatDateKey, getEventsForDate, getHistoricalTasksForDate, getTasksForDate,
    isDateInPast, layoutMonthEvents, layoutTimedEventsForDay, monthLayout, weekDaysOf, type CalendarTask, type CalendarView,
} from "../utils/calendarDays";

// Creating a task on a date, or editing one that was clicked.
export type TaskModalState =
    | { mode: "create"; date: Date; defaultSubjectId: number | null }
    | { mode: "edit"; task: TaskResponse };

// The same for events. endDate only comes from dragging in Day view.
export type EventModalState =
    | { mode: "create"; date: Date; endDate?: Date }
    | { mode: "edit"; event: CalendarEventResponse };

// Which way the grid slides in after navigating.
export type CalendarTransition = "next" | "prev" | "fade";

// The same press and hold as in the task rows.
const LONG_PRESS_MS = 500;
const LONG_PRESS_MOVE_THRESHOLD_PX = 10;
const SWIPE_THRESHOLD_PX = 60;

export interface CalendarOptions {
    subjects: SubjectWithTasks[];
    onCreateTask: (subjectId: number, data: TaskRequest) => Promise<void>;
    onUpdateTask: (subjectId: number, taskId: number, data: TaskRequest) => Promise<void>;
    onDeleteTask: (subjectId: number, taskId: number) => Promise<void>;
    onToggleTask: (subjectId: number, taskId: number) => Promise<void>;
    // Settings toggle; hides task content, never navigation or creating.
    showTasks: boolean;
    messages: { taskRescheduled: string; errReschedule: string };
    // Legacy covers the top of an empty day with a message, so it scrolls
    // there. Without it an empty day opens at 8 like any other.
    emptyDayToTop?: boolean;
}

const vibrate = () => {
    if (localStorage.getItem("taskFeedbackEnabled") !== "false") triggerHapticFeedback();
};

// "YYYY-MM-DDTHH:mm" in local time, as the API expects a deadline.
const toDatetimeLocalValue = (date: Date) => {
    const d = new Date(date);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
};

// Cells and chips are divs with role="button"; this is their Enter and Space.
export const activateOnKey = (e: KeyboardEvent<HTMLElement>, action: () => void) => {
    if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        action();
    }
};

// All of the calendar's state, data and gestures, with no markup. Legacy's
// AgendaView and Cuaderno's calendar both use it.
export const useCalendar = ({
    subjects, onCreateTask, onUpdateTask, onDeleteTask, onToggleTask, showTasks, messages, emptyDayToTop = true,
}: CalendarOptions) => {
    const [view, setView] = useState<CalendarView>("month");
    const [currentDate, setCurrentDate] = useState(new Date());
    const [transitionVariant, setTransitionVariant] = useState<CalendarTransition>("fade");
    const [datePickerOpen, setDatePickerOpen] = useState(false);
    const [taskModalState, setTaskModalState] = useState<TaskModalState | null>(null);
    const [eventModalState, setEventModalState] = useState<EventModalState | null>(null);
    // The "Task or Event" menu every "+" opens.
    const [addChooser, setAddChooser] = useState<{ date: Date; rect: DOMRect } | null>(null);
    // Month's "+N more" preview. Cleared on every navigation and not only on
    // mouseleave, since the grid it hangs from is remounted.
    const [morePopover, setMorePopover] = useState<{ tasks: CalendarTask[]; rect: DOMRect } | null>(null);

    const todayObj = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth();

    // --- Navigation ---------------------------------------------------
    const go = (date: Date, variant: CalendarTransition) => {
        setTransitionVariant(variant);
        setMorePopover(null);
        setCurrentDate(date);
    };
    const step = (direction: 1 | -1) => {
        const day = currentDate.getDate();
        const date = view === "month" ? new Date(currentYear, currentMonth + direction, 1)
            : new Date(currentYear, currentMonth, day + direction * (view === "week" ? 7 : 1));
        go(date, direction === 1 ? "next" : "prev");
    };
    const handlePrev = () => step(-1);
    const handleNext = () => step(1);
    const handleToday = () => go(new Date(), "fade");
    const changeView = (nextView: CalendarView) => {
        setTransitionVariant("fade");
        setMorePopover(null);
        setView(nextView);
    };
    const jumpToDay = (date: Date) => {
        go(date, "fade");
        setView("day");
    };
    const handleJumpToDate = (date: Date) => {
        setDatePickerOpen(false);
        jumpToDay(date);
    };

    // A clearly horizontal flick steps to the next or previous period. Only
    // measured from start to end, so vertical scrolling is never affected.
    const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
    const handleGridTouchStart = (e: TouchEvent<HTMLDivElement>) => {
        const touch = e.touches[0];
        swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
    };
    const handleGridTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
        const start = swipeStartRef.current;
        swipeStartRef.current = null;
        if (!start) return;
        const touch = e.changedTouches[0];
        const deltaX = touch.clientX - start.x;
        const deltaY = touch.clientY - start.y;
        if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX || Math.abs(deltaX) < Math.abs(deltaY) * 1.5) return;
        if (deltaX < 0) handleNext();
        else handlePrev();
    };
    const handleGridTouchCancel = () => { swipeStartRef.current = null; };

    // On the grid itself and not on window, because the calendar stays mounted
    // while hidden (Focus Mode, other tabs) and must not take keys then.
    const handleGridKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const actions: Record<string, () => void> = {
            arrowleft: handlePrev,
            arrowright: handleNext,
            t: handleToday,
            d: () => changeView("day"),
            w: () => changeView("week"),
            m: () => changeView("month"),
        };
        const action = actions[e.key.toLowerCase()];
        if (!action) return;
        e.preventDefault();
        action();
    };

    // --- Data ---------------------------------------------------------
    const [records, setRecords] = useState<Record<string, ProgressRecord>>({});
    const [loadingRecords, setLoadingRecords] = useState(true);
    useEffect(() => {
        const fetchHeatmap = async () => {
            try {
                const data = await getProgressHeatmap();
                setRecords(Object.fromEntries(data.map(item => [item.date.split("T")[0], item])));
            } catch (error) {
                console.error("Error loading the heatmap:", error);
            } finally {
                setLoadingRecords(false);
            }
        };
        fetchHeatmap();
    }, []);

    // Loaded once, and again when the event dialog creates or deletes one.
    const [categories, setCategories] = useState<EventCategoryResponse[]>([]);
    const fetchCategories = useCallback(async () => {
        try {
            const data = await getEventCategories();
            setCategories(data);
        } catch (error) {
            console.error("Error loading event categories:", error);
        }
    }, []);
    useEffect(() => { fetchCategories(); }, [fetchCategories]);
    const categoryById = useMemo(() => new Map(categories.map(c => [c.id, c])), [categories]);

    const currentWeekDays = useMemo(() => weekDaysOf(currentDate), [currentDate]);

    // The dates on screen. Month only renders its own days, so its range never
    // reaches the neighboring months.
    const visibleRange = useMemo(() => {
        if (view === "day") return { from: currentDate, to: currentDate };
        if (view === "week") return { from: currentWeekDays[0], to: currentWeekDays[6] };
        return { from: new Date(currentYear, currentMonth, 1), to: new Date(currentYear, currentMonth + 1, 0) };
    }, [view, currentDate, currentWeekDays, currentYear, currentMonth]);

    // Tasks of past days, one call per range and only when it has a past day.
    // The tick asks again after a change made from the calendar.
    const [historicalTasks, setHistoricalTasks] = useState<TaskResponse[]>([]);
    const [historyRefreshTick, setHistoryRefreshTick] = useState(0);
    const refreshHistory = () => setHistoryRefreshTick(tick => tick + 1);
    useEffect(() => {
        let cancelled = false;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const fetchHistory = async () => {
            if (!isDateInPast(visibleRange.from, today)) {
                setHistoricalTasks([]);
                return;
            }
            try {
                const data = await getTasksForDateRange(formatDateKey(visibleRange.from), formatDateKey(visibleRange.to));
                if (!cancelled) setHistoricalTasks(data);
            } catch (error) {
                console.error("Error loading calendar history:", error);
                if (!cancelled) setHistoricalTasks([]);
            }
        };
        fetchHistory();
        return () => { cancelled = true; };
    }, [visibleRange, historyRefreshTick]);

    // Events have no live source like subjects, so every range is fetched.
    const [events, setEvents] = useState<CalendarEventResponse[]>([]);
    const [eventsRefreshTick, setEventsRefreshTick] = useState(0);
    const refreshEvents = () => setEventsRefreshTick(tick => tick + 1);
    useEffect(() => {
        let cancelled = false;
        const fetchEvents = async () => {
            try {
                const data = await getCalendarEventsForDateRange(formatDateKey(visibleRange.from), formatDateKey(visibleRange.to));
                if (!cancelled) setEvents(data);
            } catch (error) {
                console.error("Error loading calendar events:", error);
                if (!cancelled) setEvents([]);
            }
        };
        fetchEvents();
        return () => { cancelled = true; };
    }, [visibleRange, eventsRefreshTick]);

    const subjectNameById = useMemo(() => new Map(subjects.map(subject => [subject.id, subject.name])), [subjects]);

    // The one place every view reads tasks from; past days come from the
    // history, and today and later from the dashboard's own data.
    const getMergedTasksForDate = useCallback(
        (date: Date): CalendarTask[] => {
            if (!showTasks) return [];
            return isDateInPast(date, new Date())
                ? getHistoricalTasksForDate(historicalTasks, subjectNameById, date)
                : getTasksForDate(subjects, date);
        },
        [subjects, historicalTasks, subjectNameById, showTasks]
    );

    // --- What each view shows -----------------------------------------
    const { cells: calendarCells, rowsNeeded } = useMemo(() => monthLayout(currentYear, currentMonth), [currentYear, currentMonth]);
    const { segments: monthEventSegments, rowLaneCounts: monthRowLaneCounts } = useMemo(
        () => layoutMonthEvents(events, currentYear, currentMonth),
        [events, currentYear, currentMonth]
    );

    const tasksByWeekDay = useMemo(() => currentWeekDays.map(getMergedTasksForDate), [getMergedTasksForDate, currentWeekDays]);
    const eventsByWeekDay = useMemo(() => currentWeekDays.map(date => getEventsForDate(events, date)), [events, currentWeekDays]);

    const tasksForCurrentDay = useMemo(() => getMergedTasksForDate(currentDate), [getMergedTasksForDate, currentDate]);
    const eventsForCurrentDay = useMemo(() => getEventsForDate(events, currentDate), [events, currentDate]);
    const allDayEvents = useMemo(() => eventsForCurrentDay.filter(ev => ev.allDay), [eventsForCurrentDay]);
    const timedEventBlocks = useMemo(() => layoutTimedEventsForDay(eventsForCurrentDay, currentDate), [eventsForCurrentDay, currentDate]);

    // A deadline at midnight means no time, so it goes in the all-day strip.
    const { allDayTasks, timedTasksByHour } = useMemo(() => {
        const allDay: CalendarTask[] = [];
        const byHour: Record<number, CalendarTask[]> = {};
        for (const task of tasksForCurrentDay) {
            const d = new Date(task.deadline!);
            if (d.getHours() === 0 && d.getMinutes() === 0) allDay.push(task);
            else (byHour[d.getHours()] ??= []).push(task);
        }
        return { allDayTasks: allDay, timedTasksByHour: byHour };
    }, [tasksForCurrentDay]);

    const isCurrentDayEmpty = tasksForCurrentDay.length === 0 && eventsForCurrentDay.length === 0;

    // Day view has all 24 hours, so it opens near the current one, or near 8
    // on other days, instead of at midnight.
    const dayScrollRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const container = dayScrollRef.current;
        if (view !== "day" || !container) return;
        if (isCurrentDayEmpty && emptyDayToTop) {
            container.scrollTop = 0;
            return;
        }
        const now = new Date();
        const targetHour = currentDate.toDateString() === now.toDateString() ? now.getHours() : 8;
        container.scrollTop = Math.max(0, (targetHour - 1) * 80);
    }, [view, currentDate, isCurrentDayEmpty, emptyDayToTop]);

    // --- Dialogs ------------------------------------------------------
    const openCreateModal = (date: Date) => setTaskModalState({ mode: "create", date, defaultSubjectId: subjects[0]?.id ?? null });
    const openEditModal = (task: TaskResponse) => setTaskModalState({ mode: "edit", task });
    const openCreateEventModal = (date: Date, endDate?: Date) => setEventModalState({ mode: "create", date, endDate });
    const openEditEventModal = (event: CalendarEventResponse) => setEventModalState({ mode: "edit", event });
    const openAddChooser = (e: MouseEvent<HTMLButtonElement>, date: Date) => {
        e.stopPropagation();
        setAddChooser({ date, rect: e.currentTarget.getBoundingClientRect() });
    };

    const handleCreateEvent = async (data: CalendarEventRequest) => {
        await createCalendarEvent(data);
        refreshEvents();
    };
    // The backend creates its first occurrence on the next daily run, so there
    // is nothing to fetch yet.
    const handleCreateRecurringEvent = async (data: RecurringCalendarEventRequest) => {
        await createRecurringCalendarEvent(data);
    };
    const handleUpdateEvent = async (eventId: number, data: CalendarEventRequest) => {
        await updateCalendarEvent(eventId, data);
        refreshEvents();
    };
    const handleDeleteEvent = async (eventId: number) => {
        await deleteCalendarEvent(eventId);
        refreshEvents();
    };

    // Every change to a task from the calendar refreshes the history too, or
    // one on a past day wouldn't show until the next navigation.
    const handleCreateTask = async (subjectId: number, data: TaskRequest) => {
        await onCreateTask(subjectId, data);
        refreshHistory();
    };
    const handleUpdateTask = async (subjectId: number, taskId: number, data: TaskRequest) => {
        await onUpdateTask(subjectId, taskId, data);
        refreshHistory();
    };
    const handleDeleteTask = async (subjectId: number, taskId: number) => {
        await onDeleteTask(subjectId, taskId);
        refreshHistory();
    };
    const handleToggleTask = (task: CalendarTask) => {
        onToggleTask(task.subjectId, task.id).then(refreshHistory);
    };

    // --- Dragging a task to another day or hour (mouse only) ----------
    const [draggedTask, setDraggedTask] = useState<CalendarTask | null>(null);
    const [dragOverKey, setDragOverKey] = useState<string | null>(null);

    const handleChipDragStart = (e: DragEvent<HTMLDivElement>, task: CalendarTask) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(task.id));
        setDraggedTask(task);
    };
    const handleChipDragEnd = () => {
        setDraggedTask(null);
        setDragOverKey(null);
    };
    const handleDropZoneDragOver = (e: DragEvent<HTMLDivElement>, key: string) => {
        if (!draggedTask) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (dragOverKey !== key) setDragOverKey(key);
    };
    const handleDropZoneDragLeave = (key: string) => setDragOverKey(prev => (prev === key ? null : prev));

    const rescheduleTask = async (task: CalendarTask, mutate: (d: Date) => void) => {
        if (!task.deadline) return;
        const newDeadline = new Date(task.deadline);
        mutate(newDeadline);
        try {
            await onUpdateTask(task.subjectId, task.id, {
                title: task.title,
                description: task.description ?? null,
                deadline: toDatetimeLocalValue(newDeadline),
            });
            refreshHistory();
            toast.success(messages.taskRescheduled);
        } catch (error) {
            console.error("Error rescheduling task:", error);
            toast.error(messages.errReschedule);
        }
    };
    const drop = (e: DragEvent<HTMLDivElement>, mutate: (d: Date) => void) => {
        e.preventDefault();
        setDragOverKey(null);
        setDraggedTask(null);
        if (draggedTask) rescheduleTask(draggedTask, mutate);
    };
    const moveTo = (d: Date, date: Date) => d.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
    // On a day, the task keeps its time.
    const handleDayCellDrop = (e: DragEvent<HTMLDivElement>, targetDate: Date) => drop(e, d => { moveTo(d, targetDate); });
    // On an hour, it takes that hour of the day on screen.
    const handleHourRowDrop = (e: DragEvent<HTMLDivElement>, hour: number) => drop(e, d => {
        moveTo(d, currentDate);
        d.setHours(hour, 0, 0, 0);
    });
    // On the all-day strip, it loses its time.
    const handleAllDayDrop = (e: DragEvent<HTMLDivElement>) => drop(e, d => {
        moveTo(d, currentDate);
        d.setHours(0, 0, 0, 0);
    });

    // --- Month on touch; press and hold a day to add ------------------
    // A tap opens the day, so adding needs a hold. One finger at a time, so
    // one ref is enough for every cell.
    const monthLongPressRef = useRef<{ timer: ReturnType<typeof setTimeout> | null; startX: number; startY: number } | null>(null);
    const handleMonthCellTouchStart = (e: TouchEvent<HTMLDivElement>, date: Date) => {
        const touch = e.touches[0];
        const rect = e.currentTarget.getBoundingClientRect();
        const state = { startX: touch.clientX, startY: touch.clientY, timer: null as ReturnType<typeof setTimeout> | null };
        state.timer = setTimeout(() => {
            state.timer = null;
            vibrate();
            setAddChooser({ date, rect });
        }, LONG_PRESS_MS);
        monthLongPressRef.current = state;
    };
    const handleMonthCellTouchMove = (e: TouchEvent<HTMLDivElement>) => {
        const state = monthLongPressRef.current;
        if (!state?.timer) return;
        const touch = e.touches[0];
        if (Math.abs(touch.clientX - state.startX) > LONG_PRESS_MOVE_THRESHOLD_PX || Math.abs(touch.clientY - state.startY) > LONG_PRESS_MOVE_THRESHOLD_PX) {
            clearTimeout(state.timer);
            monthLongPressRef.current = null;
        }
    };
    const clearMonthLongPress = () => {
        if (monthLongPressRef.current?.timer) clearTimeout(monthLongPressRef.current.timer);
        monthLongPressRef.current = null;
    };

    // --- Day; press and drag on empty space to create an event --------
    const dayTimelineRef = useRef<HTMLDivElement>(null);
    const [dayDragCreate, setDayDragCreate] = useState<{ startMinutes: number; currentMinutes: number } | null>(null);

    // Minutes since midnight at a height of the screen, in steps of 15. It
    // measures the timeline instead of assuming 80px an hour, because Legacy's
    // root font size is 80% on desktop.
    const minutesFromClientY = useCallback((clientY: number) => {
        const el = dayTimelineRef.current;
        if (!el) return 0;
        const rect = el.getBoundingClientRect();
        const totalMinutes = (DAY_VIEW_HOUR_END - DAY_VIEW_HOUR_START + 1) * 60;
        const pxPerMinute = rect.height / totalMinutes;
        const rawMinutes = pxPerMinute > 0 ? (clientY - rect.top) / pxPerMinute : 0;
        return Math.min(Math.max(Math.round(rawMinutes / 15) * 15, 0), totalMinutes);
    }, []);

    // Less than one step was a click and not a drag, so nothing is created.
    const finalizeTimelineDrag = (startMinutes: number, endMinutes: number) => {
        const lo = Math.min(startMinutes, endMinutes);
        const hi = Math.max(startMinutes, endMinutes);
        if (hi - lo < 15) return;
        const dayStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());
        openCreateEventModal(new Date(dayStart.getTime() + lo * 60000), new Date(dayStart.getTime() + hi * 60000));
    };

    // Chips, event blocks and buttons keep their own click and drag through
    // data-drag-ignore.
    const isDragIgnored = (target: EventTarget) => Boolean((target as HTMLElement).closest("[data-drag-ignore]"));

    const handleTimelineMouseDown = (e: MouseEvent<HTMLDivElement>) => {
        if (e.button !== 0 || isDragIgnored(e.target)) return;
        const startMinutes = minutesFromClientY(e.clientY);
        setDayDragCreate({ startMinutes, currentMinutes: startMinutes });

        const handleMouseMove = (moveEvent: globalThis.MouseEvent) => {
            setDayDragCreate(prev => prev && { ...prev, currentMinutes: minutesFromClientY(moveEvent.clientY) });
        };
        const handleMouseUp = (upEvent: globalThis.MouseEvent) => {
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleMouseUp);
            setDayDragCreate(null);
            finalizeTimelineDrag(startMinutes, minutesFromClientY(upEvent.clientY));
        };
        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mouseup", handleMouseUp);
    };

    // On touch a quick tap opens the "Task or Event" menu, and holding turns
    // the gesture into the same drag as the mouse.
    const dayTouchCreateRef = useRef<{ startX: number; startY: number; startMinutes: number; timer: ReturnType<typeof setTimeout> | null; dragging: boolean } | null>(null);

    const handleTimelineTouchStart = (e: TouchEvent<HTMLDivElement>) => {
        if (isDragIgnored(e.target)) return;
        const touch = e.touches[0];
        const state = {
            startX: touch.clientX,
            startY: touch.clientY,
            startMinutes: minutesFromClientY(touch.clientY),
            dragging: false,
            timer: null as ReturnType<typeof setTimeout> | null,
        };
        state.timer = setTimeout(() => {
            state.timer = null;
            state.dragging = true;
            vibrate();
            setDayDragCreate({ startMinutes: state.startMinutes, currentMinutes: state.startMinutes });
        }, LONG_PRESS_MS);
        dayTouchCreateRef.current = state;
    };

    const handleTimelineTouchMove = useCallback((e: globalThis.TouchEvent) => {
        const state = dayTouchCreateRef.current;
        if (!state) return;
        const touch = e.touches[0];
        if (!state.dragging) {
            if (Math.abs(touch.clientX - state.startX) > LONG_PRESS_MOVE_THRESHOLD_PX || Math.abs(touch.clientY - state.startY) > LONG_PRESS_MOVE_THRESHOLD_PX) {
                if (state.timer) clearTimeout(state.timer);
                dayTouchCreateRef.current = null;
            }
            return;
        }
        e.preventDefault();
        setDayDragCreate(prev => prev && { ...prev, currentMinutes: minutesFromClientY(touch.clientY) });
    }, [minutesFromClientY]);

    // Added by hand because React's touchmove is passive, and only a
    // non-passive one can stop the page from scrolling during the drag. The
    // timeline only exists in Day view, hence the view in the deps.
    useEffect(() => {
        const el = dayTimelineRef.current;
        if (!el) return;
        el.addEventListener("touchmove", handleTimelineTouchMove, { passive: false });
        return () => el.removeEventListener("touchmove", handleTimelineTouchMove);
    }, [view, handleTimelineTouchMove]);

    const handleTimelineTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
        const state = dayTouchCreateRef.current;
        dayTouchCreateRef.current = null;
        if (!state) return;
        if (state.timer) clearTimeout(state.timer);
        const touch = e.changedTouches[0];

        if (!state.dragging) {
            const tapDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());
            tapDate.setMinutes(state.startMinutes);
            setAddChooser({ date: tapDate, rect: new DOMRect(touch.clientX, touch.clientY, 0, 0) });
            return;
        }
        setDayDragCreate(null);
        finalizeTimelineDrag(state.startMinutes, minutesFromClientY(touch.clientY));
    };
    const handleTimelineTouchCancel = () => {
        const state = dayTouchCreateRef.current;
        dayTouchCreateRef.current = null;
        if (state?.timer) clearTimeout(state.timer);
        setDayDragCreate(null);
    };

    return {
        subjects,
        // Navigation
        view, currentDate, currentYear, currentMonth, todayObj, transitionVariant,
        handlePrev, handleNext, handleToday, changeView, jumpToDay, handleJumpToDate,
        datePickerOpen, setDatePickerOpen,
        handleGridTouchStart, handleGridTouchEnd, handleGridTouchCancel, handleGridKeyDown,
        // Content
        records, loadingRecords, events, categories, fetchCategories, categoryById, getMergedTasksForDate,
        calendarCells, rowsNeeded, monthEventSegments, monthRowLaneCounts,
        currentWeekDays, tasksByWeekDay, eventsByWeekDay,
        isCurrentDayEmpty, allDayTasks, timedTasksByHour, allDayEvents, timedEventBlocks,
        // Dialogs and menus
        taskModalState, setTaskModalState, eventModalState, setEventModalState,
        addChooser, setAddChooser, openAddChooser, morePopover, setMorePopover,
        openCreateModal, openEditModal, openCreateEventModal, openEditEventModal,
        handleCreateTask, handleUpdateTask, handleDeleteTask, handleToggleTask,
        handleCreateEvent, handleCreateRecurringEvent, handleUpdateEvent, handleDeleteEvent,
        // Dragging
        draggedTask, dragOverKey, handleChipDragStart, handleChipDragEnd,
        handleDropZoneDragOver, handleDropZoneDragLeave, handleDayCellDrop, handleHourRowDrop, handleAllDayDrop,
        // Touch and drag to create
        handleMonthCellTouchStart, handleMonthCellTouchMove, clearMonthLongPress,
        dayScrollRef, dayTimelineRef, dayDragCreate,
        handleTimelineMouseDown, handleTimelineTouchStart, handleTimelineTouchEnd, handleTimelineTouchCancel,
    };
};

export type Calendar = ReturnType<typeof useCalendar>;
