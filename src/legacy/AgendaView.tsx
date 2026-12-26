import { useState, useEffect, useLayoutEffect, useCallback, useRef, memo, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Clock, CalendarDays, Plus, Check, ListTodo, CalendarRange } from "lucide-react";
import type { SubjectWithTasks, TaskPriority, TaskRequest, CalendarEventResponse } from "../types";
import { useLanguage } from "../context/LanguageContext"; // <-- We import the context
import { getSubjectColor } from "../utils/subjectColors";
import { getPriorityColor } from "../utils/priorityColors";
import { DEFAULT_EVENT_COLOR } from "../utils/eventCategoryColors";
import { CalendarDialogs } from "../components/CalendarDialogs";
import { DayOffIllustration } from "../components/illustrations/DayOffIllustration";
import { DayPicker } from "../components/DayPicker";
import { activateOnKey as handleActivateKeyDown, useCalendar } from "../hooks/useCalendar";
import { parseIsoDate, toIsoDate, todayIso } from "../utils/dayHistory";
import {
    CALENDAR_VIEWS as VIEW_ORDER, DAY_VIEW_HOUR_START, DAY_VIEW_HOURS as hours, DAY_VIEW_ROW_HEIGHT_REM, MIN_EVENT_BLOCK_HEIGHT_REM,
    WEEK_CELL_TASK_LIMIT, calendarTitles, formatMinutesOfDay, getEventsForDate,
    type CalendarTask, type CalendarView as ViewMode, type DayEventBlock, type MonthEventSegment,
} from "../utils/calendarDays";

// Legacy's calendar; only the markup. Its state, data and gestures are in
// useCalendar, shared with the new interface's calendar.

interface AgendaViewProps {
    subjects?: SubjectWithTasks[];
    onCreateTask: (subjectId: number, data: TaskRequest) => Promise<void>;
    onUpdateTask: (subjectId: number, taskId: number, data: TaskRequest) => Promise<void>;
    onDeleteTask: (subjectId: number, taskId: number) => Promise<void>;
    onToggleTask: (subjectId: number, taskId: number) => Promise<void>;
    // Settings-modal opt-out (defaults true) — hides task chips/cards from
    // every view (Day/Week/Month) without touching navigation, creating
    // tasks, or the separate heatmap-coloring toggle. See
    // getMergedTasksForDate, the single choke point this gates.
    showTasks?: boolean;
    // Whether Month/Week day cells get colored by completion ratio (see
    // getSquareColor below) — defaults true. Lifted to DashboardPage/
    // SettingsModal (2026-09-10, was local state here) to sit next to the
    // other calendar-display toggles in Settings rather than a separate
    // icon button in the calendar's own header, for consistency with how
    // every other app-wide preference is now surfaced in one place.
    heatmapEnabled?: boolean;
}

// --- Translation dictionary for AgendaView ---
const translations = {
    es: {
        btnToday: "Hoy",
        btnDay: "Día",
        btnWeek: "Semana",
        btnMonth: "Mes",
        lblViewTasks: "Ver tareas",
        lblAllDay: "Todo el día",
        moreTasks: "más",
        moreEvents: "más",
        noCategory: "Sin categoría",
        chooserTask: "Tarea",
        chooserEvent: "Evento",
        jumpToDate: "Ir a una fecha",
        prevPeriod: "Periodo anterior",
        nextPeriod: "Periodo siguiente",
        prevMonth: "Mes anterior",
        nextMonth: "Mes siguiente",
        addTaskTitle: "Añadir",
        btnAddTask: "Añadir tarea",
        btnAddEvent: "Añadir evento",
        dayOffTitle: "¡Día libre!",
        dayOffDesc: "No hay tareas programadas para este día.",
        ttToggleComplete: "Marcar como completada",
        taskRescheduled: "Tarea reprogramada",
        errReschedule: "No se pudo reprogramar la tarea.",
        priorityLow: "Baja",
        priorityMedium: "Media",
        priorityHigh: "Alta",
        weekDays: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"],
        months: ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"]
    },
    en: {
        btnToday: "Today",
        btnDay: "Day",
        btnWeek: "Week",
        btnMonth: "Month",
        lblViewTasks: "View tasks",
        lblAllDay: "All day",
        moreTasks: "more",
        moreEvents: "more",
        noCategory: "No category",
        chooserTask: "Task",
        chooserEvent: "Event",
        jumpToDate: "Jump to a date",
        prevPeriod: "Previous period",
        nextPeriod: "Next period",
        prevMonth: "Previous month",
        nextMonth: "Next month",
        addTaskTitle: "Add",
        btnAddTask: "Add task",
        btnAddEvent: "Add event",
        dayOffTitle: "Day off!",
        dayOffDesc: "No tasks scheduled for this day.",
        ttToggleComplete: "Mark as complete",
        taskRescheduled: "Task rescheduled",
        errReschedule: "Couldn't reschedule the task.",
        priorityLow: "Low",
        priorityMedium: "Medium",
        priorityHigh: "High",
        weekDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
    }
};

const priorityLabel = (priority: TaskPriority, t: typeof translations["es"]) =>
    priority === "HIGH" ? t.priorityHigh : priority === "LOW" ? t.priorityLow : t.priorityMedium;

export const AgendaView = memo(({ subjects = [], onCreateTask, onUpdateTask, onDeleteTask, onToggleTask, showTasks = true, heatmapEnabled = true }: AgendaViewProps) => {
    const { language } = useLanguage();
    const t = translations[language as keyof typeof translations];

    const calendar = useCalendar({
        subjects, onCreateTask, onUpdateTask, onDeleteTask, onToggleTask, showTasks,
        messages: { taskRescheduled: t.taskRescheduled, errReschedule: t.errReschedule },
    });
    const {
        view, currentDate, currentYear, currentMonth, todayObj, transitionVariant,
        handlePrev, handleNext, handleToday, changeView, jumpToDay, handleJumpToDate,
        datePickerOpen, setDatePickerOpen,
        handleGridTouchStart, handleGridTouchEnd, handleGridTouchCancel, handleGridKeyDown,
        records, loadingRecords, events, categoryById, getMergedTasksForDate,
        calendarCells, rowsNeeded, monthEventSegments, monthRowLaneCounts,
        currentWeekDays, tasksByWeekDay, eventsByWeekDay,
        isCurrentDayEmpty, allDayTasks, timedTasksByHour, allDayEvents, timedEventBlocks,
        addChooser, setAddChooser, openAddChooser, morePopover, setMorePopover,
        openCreateModal, openEditModal, openCreateEventModal, openEditEventModal, handleToggleTask,
        draggedTask, dragOverKey, handleChipDragStart, handleChipDragEnd,
        handleDropZoneDragOver, handleDropZoneDragLeave, handleDayCellDrop, handleHourRowDrop, handleAllDayDrop,
        handleMonthCellTouchStart, handleMonthCellTouchMove, clearMonthLongPress,
        dayScrollRef, dayTimelineRef, dayDragCreate,
        handleTimelineMouseDown, handleTimelineTouchStart, handleTimelineTouchEnd, handleTimelineTouchCancel,
    } = calendar;
    const datePickerButtonRef = useRef<HTMLButtonElement | null>(null);

    // The Day/Week/Month sliding pill (below) is measured directly off the
    // real button DOM nodes rather than assumed to be an even 1/3 split —
    // a `calc()`-based guess drifted out of sync with flexbox's own
    // fractional-pixel rounding (see the JSX comment at the pill itself).
    const viewSelectorRef = useRef<HTMLDivElement>(null);
    const viewButtonRefs = useRef<Partial<Record<ViewMode, HTMLButtonElement | null>>>({});
    const [pillRect, setPillRect] = useState<{ left: number; width: number } | null>(null);

    const measurePill = useCallback(() => {
        const button = viewButtonRefs.current[view];
        if (!button) return;
        setPillRect({ left: button.offsetLeft, width: button.offsetWidth });
    }, [view]);

    // Runs before paint (not useEffect) so switching views never flashes the
    // pill at its previous size/position for a frame.
    useLayoutEffect(() => {
        measurePill();
    }, [measurePill]);

    // Button widths depend on layout (breakpoint, font-size accessibility
    // setting, window resize) that can change without `view` changing, so a
    // ResizeObserver on the row keeps the pill accurate even then.
    useEffect(() => {
        const el = viewSelectorRef.current;
        if (!el || typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(() => measurePill());
        observer.observe(el);
        return () => observer.disconnect();
    }, [measurePill]);

    // Monday of today's week, for Month view's "current week" row tint —
    // same Monday-start math as currentWeekDays below, just anchored on
    // today instead of currentDate so it doesn't shift as the user navigates.
    const todayWeekStart = (() => {
        const d = new Date(todayObj);
        const day = d.getDay();
        d.setDate(d.getDate() - day + (day === 0 ? -6 : 1));
        d.setHours(0, 0, 0, 0);
        return d;
    })();
    const todayWeekEnd = new Date(todayWeekStart);
    todayWeekEnd.setDate(todayWeekEnd.getDate() + 6);
    todayWeekEnd.setHours(23, 59, 59, 999);

    const { title: headerTitle, shortTitle: headerTitleShort } = calendarTitles(view, currentDate, t.months);

    const getSquareColor = (dateString: string) => {
        // Single choke point for the heatmap toggle: every call site (Month
        // and Week views) goes through this, so disabling it here is enough
        // — the "today"/"this week" tint overrides downstream still apply
        // on top of the neutral background this returns, since those read
        // as navigational cues rather than the completion-ratio heatmap
        // itself.
        if (!heatmapEnabled) return "bg-white dark:bg-gray-900";
        const record = records[dateString];
        if (!record || record.totalTasks === 0) return "bg-white dark:bg-gray-900"; 
        const ratio = record.completionRate;
        if (ratio === 0) return "bg-red-50 dark:bg-red-950/30";            
        if (ratio < 0.5) return "bg-[#eaf6ed] dark:bg-green-900/20";         
        if (ratio < 0.8) return "bg-[#4ade80] dark:bg-green-600";         
        return "bg-[#16a34a] dark:bg-green-500";                          
    };

    // Shared between the "all day" strip and the hourly grid — one card
    // style, just placed in different containers.
    // Day view has the room for a real complete-toggle affordance, unlike
    // Month/Week's much smaller chips — scoped to Day view only for that
    // reason, matching TaskItem's own checkbox (red fill + white check)
    // rather than the calendar's own subject-color language, since it's
    // literally the same action just reached from a different screen.
    const renderCompleteToggle = (task: CalendarTask, size: "sm" | "xs") => {
        const dims = size === "sm" ? "w-4 h-4" : "w-3.5 h-3.5";
        const subjectColor = getSubjectColor(task.subjectId);
        return (
            <button
                type="button"
                onClick={(e) => { e.stopPropagation(); handleToggleTask(task); }}
                title={t.ttToggleComplete}
                aria-label={t.ttToggleComplete}
                className={`${dims} rounded-full border-2 shrink-0 flex items-center justify-center transition-all hover:scale-125 active:scale-90 ${
                    task.completed ? "bg-red-500 border-red-500" : `border-transparent ${subjectColor.dot} hover:brightness-90`
                }`}
            >
                {task.completed && <Check size={size === "sm" ? 10 : 8} className="text-white" strokeWidth={3} />}
            </button>
        );
    };

    const renderDayTaskCard = (task: CalendarTask, taskIdx = 0) => {
        const tDate = new Date(task.deadline!);
        const hasTime = tDate.getHours() !== 0 || tDate.getMinutes() !== 0;
        const timeString = hasTime
            ? tDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : t.lblAllDay;
        const subjectColor = getSubjectColor(task.subjectId);

        return (
            <div
                key={task.id}
                draggable
                onDragStart={(e) => handleChipDragStart(e, task)}
                onDragEnd={handleChipDragEnd}
                title={task.title}
                onClick={() => openEditModal(task)}
                role="button"
                tabIndex={0}
                aria-label={`${task.subjectName}: ${task.title}`}
                onKeyDown={(e) => handleActivateKeyDown(e, () => openEditModal(task))}
                style={{ animationDelay: `${taskIdx * 40}ms` }}
                className={`animate-chip-in bg-white dark:bg-gray-800 border p-2 sm:p-3 rounded-xl shadow-sm flex items-start gap-2 sm:gap-3 transition-all hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] cursor-grab active:cursor-grabbing outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:focus-visible:ring-red-500 ${
                    draggedTask?.id === task.id ? "opacity-30" : ""
                } ${task.completed ? 'opacity-60 bg-gray-50 dark:bg-gray-900/50 dark:border-gray-800' : subjectColor.border}`}
            >
                <div className="mt-1">{renderCompleteToggle(task, "sm")}</div>
                <div className="flex flex-col flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="flex items-center gap-1 min-w-0 text-[10px] font-bold text-gray-500 dark:text-gray-500 uppercase tracking-wider truncate transition-colors duration-300">
                            {/* Priority dot — separate color dimension from
                                this card's subject-colored border, see
                                priorityColors.ts. MEDIUM (the default) shows
                                nothing, same "opt-in, not on every task" rule
                                as TaskItem.tsx's badge. */}
                            {task.priority !== "MEDIUM" && (
                                <span title={priorityLabel(task.priority, t)} className={`shrink-0 w-1.5 h-1.5 rounded-full ${getPriorityColor(task.priority).dot}`} />
                            )}
                            <span className="truncate">{task.subjectName}</span>
                        </span>
                        <div className="flex items-center gap-1 text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 px-1.5 sm:px-2 py-0.5 rounded-md shrink-0 transition-colors duration-300">
                            <Clock size={11} />
                            {timeString}
                        </div>
                    </div>
                    <h4 className={`text-sm font-bold truncate transition-colors duration-300 ${task.completed ? 'line-through text-gray-500 dark:text-gray-500' : 'text-gray-800 dark:text-gray-200'}`}>
                        {task.title}
                    </h4>
                </div>
            </div>
        );
    };

    // A genuinely single-line variant for the hourly grid specifically —
    // each hour row is a fixed 80px (matching the ruled-line background
    // and the "now" indicator's math), and the full renderDayTaskCard
    // above doesn't fit two of itself in that space even with an overflow
    // fallback. This one comfortably fits 2-3 per row instead.
    const renderCompactHourTask = (task: CalendarTask, taskIdx = 0) => {
        const timeString = new Date(task.deadline!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const subjectColor = getSubjectColor(task.subjectId);
        return (
            <div
                key={task.id}
                data-drag-ignore
                draggable
                onDragStart={(e) => handleChipDragStart(e, task)}
                onDragEnd={handleChipDragEnd}
                title={`${task.subjectName}: ${task.title}`}
                onClick={() => openEditModal(task)}
                role="button"
                tabIndex={0}
                aria-label={`${task.subjectName}: ${task.title}`}
                onKeyDown={(e) => handleActivateKeyDown(e, () => openEditModal(task))}
                style={{ animationDelay: `${taskIdx * 40}ms` }}
                className={`animate-chip-in flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs shrink-0 cursor-grab active:cursor-grabbing transition-all hover:shadow-sm hover:-translate-y-px active:translate-y-0 active:scale-95 outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:focus-visible:ring-red-500 ${
                    draggedTask?.id === task.id ? "opacity-30" : ""
                } ${
                    task.completed
                        ? 'bg-gray-50 dark:bg-gray-900/50 border-gray-100 dark:border-gray-800 text-gray-500 dark:text-gray-500 line-through'
                        : `${subjectColor.bg} ${subjectColor.border} text-gray-700 dark:text-gray-200`
                }`}
            >
                {renderCompleteToggle(task, "xs")}
                {task.priority !== "MEDIUM" && (
                    <span title={priorityLabel(task.priority, t)} className={`shrink-0 w-1.5 h-1.5 rounded-full ${getPriorityColor(task.priority).dot}`} />
                )}
                <span className="shrink-0 font-semibold text-gray-500 dark:text-gray-500">{timeString}</span>
                <span className="truncate font-medium">{task.title}</span>
            </div>
        );
    };

    // --- Calendar event renderers -------------------------------------
    // Deliberately *not* the same "tint bg + tint text" treatment
    // subjectColor gives tasks (which gets away with it because it only
    // ever draws from 8 hand-picked, contrast-checked shades) — a
    // category's color is arbitrary user-picked hex with no guaranteed
    // light/dark-mode-safe text variant, and text set in a raw, fully-
    // saturated hue reads as loud/unrefined next to this app's otherwise
    // muted, restrained palette. So every event surface below keeps text
    // neutral (the same gray scale task cards use) and spends the
    // category color only on accents: a left border, a small dot, and a
    // very soft tinted background (`${color}0d`/`${color}14`, ~5-8% alpha
    // — noticeably quieter than a task chip's own ~15% tint, since an
    // event's color-coding is a secondary cue here, not its primary
    // identity the way a subject's color is for a task).
    const renderMonthEventChip = (event: CalendarEventResponse, evIdx = 0) => {
        const color = (event.categoryId && categoryById.get(event.categoryId)?.color) || DEFAULT_EVENT_COLOR;
        return (
            <div
                key={`ev-${event.id}`}
                title={event.title}
                onClick={(e) => { e.stopPropagation(); openEditEventModal(event); }}
                role="button"
                tabIndex={0}
                aria-label={event.title}
                onKeyDown={(e) => { e.stopPropagation(); handleActivateKeyDown(e, () => openEditEventModal(event)); }}
                style={{ animationDelay: `${evIdx * 40}ms`, backgroundColor: `${color}0d`, borderColor: color }}
                className="animate-chip-in text-[8px] sm:text-[10px] font-medium px-1 sm:px-1.5 py-0.5 rounded truncate text-gray-600 dark:text-gray-300 transition-all hover:brightness-95 active:scale-95 outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:focus-visible:ring-red-500 border-l-2"
            >
                {event.title}
            </div>
        );
    };

    // Continuous Month-view banner for an all-day (or multi-day) event —
    // an explicit CSS Grid placement (gridColumn/gridRow) rather than a
    // per-cell chip, so a multi-day span reads as one unbroken bar across
    // the columns it covers. Rendered as an *additional* child of the same
    // `grid-cols-7` container the day cells themselves live in (CSS Grid
    // happily lets multiple items share/overlap grid areas), positioned
    // via `self-start` + a fixed `marginTop` that clears the day-number
    // badge, stacked per `lane` when more than one event shares a row —
    // the day cells reserve matching empty space for this via their own
    // lane-count spacer (see monthRowLaneCounts).
    const renderMonthEventBanner = (seg: MonthEventSegment) => {
        const { event, row, colStart, colEnd, lane, isStart, isEnd } = seg;
        const color = (event.categoryId && categoryById.get(event.categoryId)?.color) || DEFAULT_EVENT_COLOR;
        return (
            <div
                key={`banner-${event.id}-${row}`}
                title={event.title}
                onClick={(e) => { e.stopPropagation(); openEditEventModal(event); }}
                role="button"
                tabIndex={0}
                aria-label={event.title}
                onKeyDown={(e) => { e.stopPropagation(); handleActivateKeyDown(e, () => openEditEventModal(event)); }}
                style={{
                    gridColumn: `${colStart + 1} / ${colEnd + 2}`,
                    gridRow: `${row + 1} / ${row + 2}`,
                    marginTop: `calc(1.9rem + ${lane} * 1.15rem)`,
                    backgroundColor: `${color}14`,
                    borderColor: color,
                }}
                className={`self-start z-10 mx-0.5 h-4 sm:h-[1.1rem] flex items-center px-1 text-[8px] sm:text-[9px] font-medium text-gray-600 dark:text-gray-300 truncate border-l-2 cursor-pointer transition-all hover:brightness-95 outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:focus-visible:ring-red-500 ${isStart ? "rounded-l" : ""} ${isEnd ? "rounded-r" : ""}`}
            >
                {isStart && <span className="truncate">{event.title}</span>}
            </div>
        );
    };

    const renderWeekEventCard = (event: CalendarEventResponse, evIdx = 0) => {
        const color = (event.categoryId && categoryById.get(event.categoryId)?.color) || DEFAULT_EVENT_COLOR;
        const timeString = event.allDay ? t.lblAllDay : new Date(event.startDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return (
            <div
                key={`ev-${event.id}`}
                title={event.title}
                onClick={(e) => { e.stopPropagation(); openEditEventModal(event); }}
                role="button"
                tabIndex={0}
                aria-label={event.title}
                onKeyDown={(e) => { e.stopPropagation(); handleActivateKeyDown(e, () => openEditEventModal(event)); }}
                style={{ animationDelay: `${evIdx * 40}ms`, backgroundColor: `${color}0d`, borderColor: color }}
                className="animate-chip-in flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-lg border-l-2 text-[9px] sm:text-[10px] font-medium text-gray-600 dark:text-gray-300 shrink-0 shadow-sm transition-all hover:shadow-md hover:-translate-y-px active:translate-y-0 active:scale-[0.97] outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:focus-visible:ring-red-500"
            >
                <span className="shrink-0 opacity-60 tabular-nums">{timeString}</span>
                <span className="truncate">{event.title}</span>
            </div>
        );
    };

    const renderDayEventCard = (event: CalendarEventResponse, evIdx = 0) => {
        const category = event.categoryId ? categoryById.get(event.categoryId) : undefined;
        const color = category?.color ?? DEFAULT_EVENT_COLOR;
        const timeString = event.allDay
            ? t.lblAllDay
            : `${new Date(event.startDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}-${new Date(event.endDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        return (
            <div
                key={`ev-${event.id}`}
                title={event.title}
                onClick={() => openEditEventModal(event)}
                role="button"
                tabIndex={0}
                aria-label={event.title}
                onKeyDown={(e) => handleActivateKeyDown(e, () => openEditEventModal(event))}
                style={{ animationDelay: `${evIdx * 40}ms`, borderColor: color }}
                className="animate-chip-in bg-white dark:bg-gray-800 border p-2 sm:p-3 rounded-xl shadow-sm flex items-start gap-2 sm:gap-3 transition-all hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:focus-visible:ring-red-500"
            >
                <span className="mt-1.5 w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <div className="flex flex-col flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="truncate text-[10px] font-bold text-gray-500 dark:text-gray-500 uppercase tracking-wider">
                            {category?.name ?? t.noCategory}
                        </span>
                        <div className="flex items-center gap-1 text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 px-1.5 sm:px-2 py-0.5 rounded-md shrink-0">
                            <Clock size={11} />
                            {timeString}
                        </div>
                    </div>
                    <h4 className="text-sm font-bold truncate text-gray-800 dark:text-gray-200">{event.title}</h4>
                </div>
            </div>
        );
    };

    // Google-Calendar-style spanning block for a timed event: absolutely
    // positioned by real start/duration (layoutTimedEventsForDay already
    // did the minute-math and overlap/column assignment) directly inside
    // the SAME column the hour rows/task chips live in — not a separate
    // lane — so it visually occupies its actual time slot on the shared
    // timeline. That parent column (`relative z-20`, spanning the full
    // width of the day's own ruled-line column — see the JSX just above)
    // has no padding of its own, so unlike the "now"
    // line elsewhere in this file, `top` needs no padding-box offset added
    // back in — plain rem values line up with the hour rows directly.
    //
    // No explicit z-index here on purpose: every hour row below is given
    // `relative` (z-index:auto), and — per CSS stacking rules — among
    // sibling positioned elements with equal/auto z-index, the one later in
    // DOM order paints on top. These blocks are rendered *before* the hour
    // rows in the JSX, so every row (and the task chip/"+"-button inside
    // it) naturally paints above an event block behind it; a row's own
    // background is transparent everywhere except where a chip/button
    // actually sits, so the event's color still shows through the rest of
    // that hour. This is the deliberate "task overlaps the event" layering
    // the user asked for, mirroring Google Calendar's own Day view.
    const renderDayEventBlock = (block: DayEventBlock) => {
        const { event, start, end, startMinutes, endMinutes, col, totalCols } = block;
        const category = event.categoryId ? categoryById.get(event.categoryId) : undefined;
        const color = category?.color ?? DEFAULT_EVENT_COLOR;
        const topRem = (startMinutes / 60) * DAY_VIEW_ROW_HEIGHT_REM;
        const heightRem = Math.max(MIN_EVENT_BLOCK_HEIGHT_REM, ((endMinutes - startMinutes) / 60) * DAY_VIEW_ROW_HEIGHT_REM);
        const timeString = `${start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}-${end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        // A small px gutter between side-by-side columns (when events
        // overlap each other) — subtracted from width/added to left so
        // blocks never visually touch. Irrelevant (totalCols === 1) for the
        // common case of a lone event, which then spans the full column.
        const gapPx = 3;

        return (
            <div
                key={`ev-block-${event.id}`}
                data-drag-ignore
                title={`${event.title} (${timeString})`}
                onClick={() => openEditEventModal(event)}
                role="button"
                tabIndex={0}
                aria-label={`${event.title}, ${timeString}`}
                onKeyDown={(e) => handleActivateKeyDown(e, () => openEditEventModal(event))}
                style={{
                    top: `${topRem}rem`,
                    height: `${heightRem}rem`,
                    left: `calc(${(col / totalCols) * 100}% + ${col === 0 ? 0 : gapPx}px)`,
                    width: `calc(${100 / totalCols}% - ${gapPx}px)`,
                    backgroundColor: `${color}14`,
                    borderColor: color,
                }}
                className="animate-chip-in absolute rounded-lg border-l-4 px-1.5 py-1 shadow-sm overflow-hidden cursor-pointer text-gray-800 dark:text-gray-100 transition-all hover:shadow-md hover:brightness-[0.98] outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:focus-visible:ring-red-500"
            >
                <div className="text-[10px] sm:text-xs font-semibold truncate leading-tight">{event.title}</div>
                {heightRem > 2 && (
                    <div className="text-[9px] sm:text-[11px] text-gray-500 dark:text-gray-400 truncate leading-tight">{timeString}</div>
                )}
            </div>
        );
    };

    return (
        <div className="flex-1 flex flex-col h-full bg-[#e3e7e2] dark:bg-gray-950 transition-colors duration-500 p-3 sm:p-8 overflow-hidden">

            {/* --- HEADER --- */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 sm:gap-y-2 mb-4 sm:mb-8 shrink-0">
                <div className="flex items-center gap-2 sm:gap-4">
                    <h1 className="text-xl sm:text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight capitalize whitespace-nowrap sm:min-w-[280px] transition-colors duration-300">
                        <span className="sm:hidden">{headerTitleShort}</span>
                        <span className="hidden sm:inline">{headerTitle}</span>
                    </h1>

                    <div className="flex items-center gap-1 bg-white dark:bg-gray-900 p-1 rounded-lg shadow-sm border border-gray-100 dark:border-gray-800 transition-colors duration-300">
                        <button onClick={handlePrev} aria-label={t.prevPeriod} title={t.prevPeriod} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-90 rounded-md text-gray-500 dark:text-gray-400 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:focus-visible:ring-red-500">
                            <ChevronLeft size={20} />
                        </button>
                        <button onClick={handleToday} className="px-2 sm:px-3 py-1.5 text-xs font-bold text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-95 rounded-md transition-all">
                            {t.btnToday}
                        </button>
                        <button onClick={handleNext} aria-label={t.nextPeriod} title={t.nextPeriod} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-90 rounded-md text-gray-500 dark:text-gray-400 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:focus-visible:ring-red-500">
                            <ChevronRight size={20} />
                        </button>
                        <div className="relative w-px self-stretch bg-gray-100 dark:bg-gray-800 mx-0.5" />
                        <div className="relative">
                            <button
                                ref={datePickerButtonRef}
                                onClick={() => setDatePickerOpen(o => !o)}
                                title={t.jumpToDate}
                                aria-label={t.jumpToDate}
                                aria-haspopup="dialog"
                                aria-expanded={datePickerOpen}
                                className={`p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-90 rounded-md transition-all ${datePickerOpen ? "bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100" : "text-gray-500 dark:text-gray-400"}`}
                            >
                                <CalendarDays size={18} />
                            </button>
                            {/* The same picker as the day history's (DayPicker),
                                with no limits: any past or future day. */}
                            {datePickerOpen && (
                                <DayPicker
                                    selected={toIsoDate(currentDate)}
                                    today={todayIso()}
                                    onPick={(day) => {
                                        const date = parseIsoDate(day);
                                        if (date) handleJumpToDate(date);
                                    }}
                                    onClose={(reason) => {
                                        setDatePickerOpen(false);
                                        if (reason !== "outside") datePickerButtonRef.current?.focus();
                                    }}
                                    anchorRef={datePickerButtonRef}
                                />
                            )}
                        </div>
                    </div>
                </div>

                {/* Sliding pill: one animated background layer that glides between
                    the three buttons instead of each button getting its own
                    background flipped on/off — reads as a single continuous
                    selection rather than a state swap. Its `left`/`width` are
                    measured off the real button DOM node (`measurePill`
                    above), never assumed from a `calc()`-based "each button is
                    exactly 1/3" guess — that approach (tried first,
                    2026-09-10) still drifted a pixel or two out of sync with
                    flexbox's own fractional-width rounding, which reads as
                    the pill's edges landing asymmetrically around the label
                    even with all three buttons genuinely equal-width. Kept
                    the buttons `flex-1` regardless (equal width still looks
                    cleaner and keeps the three measured widths close), but
                    the pill no longer trusts that assumption for its own
                    geometry. `opacity-0` until the first real measurement
                    lands (`pillRect` starts `null`) avoids a flash at (0,0)
                    on mount. */}
                <div ref={viewSelectorRef} className="relative flex w-full sm:w-auto bg-white dark:bg-gray-900 p-1 rounded-xl shadow-sm border border-gray-100 dark:border-gray-800 transition-colors duration-300">
                    <div
                        aria-hidden="true"
                        className={`absolute top-1 bottom-1 rounded-lg bg-red-50 dark:bg-red-900/30 shadow-sm transition-all duration-300 ease-out ${pillRect ? "opacity-100" : "opacity-0"}`}
                        style={{
                            left: pillRect?.left ?? 0,
                            width: pillRect?.width ?? 0,
                        }}
                    />
                    {VIEW_ORDER.map((v) => (
                        <button
                            key={v}
                            ref={(el) => { viewButtonRefs.current[v] = el; }}
                            onClick={() => changeView(v)}
                            className={`relative z-10 flex-1 px-2 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold rounded-lg transition-colors ${view === v ? "text-red-700 dark:text-red-400" : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"}`}
                        >
                            {v === "day" ? t.btnDay : v === "week" ? t.btnWeek : t.btnMonth}
                        </button>
                    ))}
                </div>
            </div>

            {/* --- GRID AREA --- */}
            <div
                tabIndex={0}
                onTouchStart={handleGridTouchStart}
                onTouchEnd={handleGridTouchEnd}
                onTouchCancel={handleGridTouchCancel}
                onKeyDown={handleGridKeyDown}
                className="flex-1 bg-white dark:bg-gray-900 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 overflow-hidden flex flex-col relative transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-red-400/60 dark:focus-visible:ring-red-500/50"
            >

                {/* Remounted (via `key`) on every view switch, prev/next, jump,
                    or drill-down click — the CSS keyframe on the matching
                    animate-* class auto-plays on mount, same trick as
                    animate-soft-fade elsewhere, no isVisible toggle needed. */}
                <div
                    key={`${view}-${currentDate.getTime()}`}
                    className={`flex-1 flex flex-col overflow-hidden ${
                        transitionVariant === "next" ? "animate-slide-in-right" : transitionVariant === "prev" ? "animate-slide-in-left" : "animate-soft-fade"
                    }`}
                >

                {/* --- VIEW: MONTH --- */}
                {view === "month" && (
                    <>
                        {/* gap-1.5 + px-1.5 mirror the body grid below (gap-1.5 p-1.5) so
                            both grids compute identical column widths — see the same note
                            on Week view's header for why this matters. */}
                        <div className="grid grid-cols-7 gap-1.5 px-1.5 border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 shrink-0 transition-colors duration-300">
                            {t.weekDays.map(day => (
                                <div key={day} className="py-3 text-center text-xs font-bold text-gray-500 dark:text-gray-500 uppercase tracking-wider">{day.substring(0,3)}</div>
                            ))}
                        </div>
                        {/* A soft gutter + rounded tiles instead of hairline grid rules —
                            the gap background is just the page's own resting tone showing
                            through, not a drawn border, so cells read as separated cards
                            rather than a ruled spreadsheet grid. */}
                        <div className="flex-1 grid grid-cols-7 bg-gray-100/60 dark:bg-gray-950/40 gap-1.5 p-1.5 transition-colors duration-300" style={{ gridTemplateRows: `repeat(${rowsNeeded}, minmax(0, 1fr))` }}>
                            {calendarCells.map((dayNum, i) => {
                                // Every cell gets an explicit grid position, not just the
                                // event banners (see monthEventSegments/renderMonthEventBanner):
                                // CSS Grid's auto-placement algorithm places explicitly-positioned
                                // items first and then has auto-placed items *skip* any cell an
                                // explicit item already occupies — since the banners share this
                                // same grid-cols-7 container and use explicit gridColumn/gridRow,
                                // leaving day cells on auto-placement caused them to visibly shift
                                // out of their real weekday column whenever a banner sat on that
                                // day (discovered from a report of events appearing 1-2 days off).
                                const cellGridStyle = { gridColumn: (i % 7) + 1, gridRow: Math.floor(i / 7) + 1 };
                                if (!dayNum) return <div key={i} style={cellGridStyle} className="bg-gray-50/30 dark:bg-gray-800/30 rounded-lg p-3 transition-colors duration-300" />;

                                const cellDateObj = new Date(currentYear, currentMonth, dayNum);
                                const isToday = cellDateObj.toDateString() === todayObj.toDateString();
                                const isPast = cellDateObj < todayObj && !isToday;
                                
                                const cellDateString = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                                
                                // While the heatmap is still loading, past/today cells (the
                                // only ones that depend on it) get a pulsing skeleton tile
                                // instead of silently rendering as "no data" — a skeleton
                                // shaped like the real content, per this app's own loading-
                                // state convention (DashboardSkeleton.tsx), rather than a
                                // blur+spinner overlay on top of an otherwise-ready grid.
                                let bgColorClass: string;
                                if ((isPast || isToday) && loadingRecords) {
                                    bgColorClass = "bg-gray-100 dark:bg-gray-800/60 animate-pulse";
                                } else {
                                    bgColorClass = isPast || isToday ? getSquareColor(cellDateString) : "bg-white dark:bg-gray-900";
                                    if (isToday && bgColorClass === "bg-white dark:bg-gray-900") {
                                        bgColorClass = "bg-red-50/50 dark:bg-red-900/20";
                                    }
                                    // A faint "this week" tint for cells that would otherwise
                                    // render as the plain blank/no-data background — only
                                    // overrides that default, never a heatmap-driven color, so
                                    // it groups the current week visually without competing
                                    // with the completion-rate colors.
                                    if (bgColorClass === "bg-white dark:bg-gray-900" && cellDateObj >= todayWeekStart && cellDateObj <= todayWeekEnd) {
                                        bgColorClass = "bg-gray-50/70 dark:bg-gray-800/40";
                                    }
                                }

                                // getMergedTasksForDate covers both today/future (from
                                // `subjects`, live-synced) and past days (from the fetched
                                // calendar-history data, which — unlike `subjects` — includes
                                // completed tasks).
                                const dayTasks = getMergedTasksForDate(cellDateObj);
                                // All-day events render as continuous banners (see
                                // monthEventSegments/renderMonthEventBanner) instead of a
                                // per-cell chip — only non-all-day events still use the
                                // plain chip list below.
                                const dayEvents = getEventsForDate(events, cellDateObj).filter(ev => !ev.allDay);
                                const monthRow = Math.floor(i / 7);
                                const monthRowLanes = monthRowLaneCounts[monthRow] ?? 0;

                                const monthCellKey = `month-${cellDateString}`;
                                return (
                                    <div
                                        key={i}
                                        style={cellGridStyle}
                                        onClick={() => jumpToDay(cellDateObj)}
                                        onDragOver={(e) => handleDropZoneDragOver(e, monthCellKey)}
                                        onDragLeave={() => handleDropZoneDragLeave(monthCellKey)}
                                        onDrop={(e) => handleDayCellDrop(e, cellDateObj)}
                                        onTouchStart={(e) => handleMonthCellTouchStart(e, cellDateObj)}
                                        onTouchMove={handleMonthCellTouchMove}
                                        onTouchEnd={clearMonthLongPress}
                                        onTouchCancel={clearMonthLongPress}
                                        role="button"
                                        tabIndex={0}
                                        aria-label={cellDateObj.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
                                        onKeyDown={(e) => handleActivateKeyDown(e, () => jumpToDay(cellDateObj))}
                                        className={`${bgColorClass} rounded-lg p-1 sm:p-2 flex flex-col transition-all hover:brightness-95 dark:hover:brightness-110 hover:shadow-md hover:z-20 cursor-pointer relative group outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:focus-visible:ring-red-500 no-hover:select-none no-hover:[-webkit-touch-callout:none] ${isToday ? "z-10" : ""} ${
                                            dragOverKey === monthCellKey ? "z-20 ring-2 ring-inset ring-red-400 dark:ring-red-500" : ""
                                        }`}
                                    >
                                        <div className="flex justify-between items-start mb-1">
                                            <span className={`text-xs sm:text-sm font-bold w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-full transition-colors duration-300 ${isToday ? "bg-red-600 text-white shadow-sm" : bgColorClass.includes("bg-[#4ade80]") || bgColorClass.includes("bg-[#16a34a]") ? "text-white drop-shadow-md" : "text-gray-500 dark:text-gray-400"}`}>
                                                {dayNum}
                                            </span>
                                            {/* Desktop only — on touch, a plain tap opens the day
                                                (jumpToDay), so the "+" chooser is only reachable via
                                                the long-press handlers on the cell itself. */}
                                            <button
                                                onClick={(e) => openAddChooser(e, cellDateObj)}
                                                title={t.addTaskTitle}
                                                aria-label={t.addTaskTitle}
                                                className="hidden can-hover:opacity-0 can-hover:group-hover:opacity-100 can-hover:block focus:opacity-100 focus:block p-0.5 sm:p-1 rounded-md bg-white/80 dark:bg-gray-900/80 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-100 hover:scale-110 active:scale-90 shadow-sm transition-all"
                                            >
                                                <Plus size={12} />
                                            </button>
                                        </div>
                                        {/* Reserves the exact vertical space renderMonthEventBanner's
                                            lanes occupy in this row (a fixed-height spacer, not the
                                            banners themselves — those are separate grid-overlay
                                            elements, see monthEventSegments) so today's own tasks/
                                            event chips never render underneath a banner. */}
                                        {monthRowLanes > 0 && <div style={{ height: `${monthRowLanes * 1.15}rem` }} className="shrink-0" />}
                                        {dayTasks.length > 0 ? (
                                            <div className="flex-1 flex flex-col gap-0.5 sm:gap-1 overflow-y-auto no-scrollbar">
                                                {dayTasks.slice(0, 2).map((task, taskIdx) => {
                                                    const subjectColor = getSubjectColor(task.subjectId);
                                                    return (
                                                        <div
                                                            key={task.id}
                                                            draggable
                                                            onDragStart={(e) => handleChipDragStart(e, task)}
                                                            onDragEnd={handleChipDragEnd}
                                                            title={`${task.subjectName}: ${task.title} (${priorityLabel(task.priority, t)})`}
                                                            onClick={(e) => { e.stopPropagation(); openEditModal(task); }}
                                                            role="button"
                                                            tabIndex={0}
                                                            aria-label={`${task.subjectName}: ${task.title}`}
                                                            onKeyDown={(e) => { e.stopPropagation(); handleActivateKeyDown(e, () => openEditModal(task)); }}
                                                            style={{ animationDelay: `${taskIdx * 40}ms` }}
                                                            // Priority reads here as a left border accent (border-l-2)
                                                            // rather than a separate dot element — these chips are too
                                                            // small (text-[8px]) to spare the width for one.
                                                            className={`animate-chip-in text-[8px] sm:text-[10px] font-semibold px-1 sm:px-1.5 py-0.5 rounded truncate cursor-grab active:cursor-grabbing transition-all hover:brightness-95 active:scale-95 outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:focus-visible:ring-red-500 border-l-2 ${
                                                                draggedTask?.id === task.id ? "opacity-30" : ""
                                                            } ${
                                                                task.completed
                                                                    ? "bg-white/60 dark:bg-gray-900/60 text-gray-500 dark:text-gray-500 line-through border-transparent"
                                                                    : `${subjectColor.bg} ${subjectColor.text} ${task.priority === "MEDIUM" ? "border-transparent" : getPriorityColor(task.priority).border}`
                                                            }`}
                                                        >
                                                            {task.title}
                                                        </div>
                                                    );
                                                })}
                                                {dayTasks.length > 2 && (
                                                    <span
                                                        onMouseEnter={(e) => { e.stopPropagation(); setMorePopover({ tasks: dayTasks, rect: e.currentTarget.getBoundingClientRect() }); }}
                                                        onMouseLeave={() => setMorePopover(null)}
                                                        className="hidden sm:inline text-[9px] text-gray-500 dark:text-gray-500 font-bold px-1 hover:text-gray-600 dark:hover:text-gray-300 cursor-default"
                                                    >
                                                        +{dayTasks.length - 2} {t.moreTasks}
                                                    </span>
                                                )}
                                            </div>
                                        ) : null}
                                        {dayEvents.length > 0 && (
                                            <div className="flex flex-col gap-0.5 sm:gap-1 mt-0.5">
                                                {dayEvents.slice(0, 2).map((ev, evIdx) => renderMonthEventChip(ev, evIdx))}
                                                {dayEvents.length > 2 && (
                                                    <span className="hidden sm:inline text-[9px] text-gray-500 dark:text-gray-500 font-bold px-1">
                                                        +{dayEvents.length - 2} {t.moreEvents}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                            {/* Continuous all-day/multi-day banners — additional children
                                of this same grid-cols-7 container, placed via explicit
                                gridColumn/gridRow so a span reads as one unbroken bar
                                across the day cells above/below it (CSS Grid allows
                                multiple items to share a grid area; see
                                renderMonthEventBanner for the stacking/z-index reasoning). */}
                            {monthEventSegments.map(seg => renderMonthEventBanner(seg))}
                        </div>
                    </>
                )}

                {/* --- VIEW: WEEK --- */}
                {view === "week" && (
                    <div className="flex-1 flex flex-col">
                        {/* gap-1.5 + px-1.5 here deliberately mirror the body grid below
                            (same gap-1.5 p-1.5) so both grids compute identical column
                            widths — without this, the header's 7 columns (full width,
                            no gap) and the body's 7 columns (narrowed by the gap+padding)
                            drift out of alignment further at each column to the right. */}
                        <div className="grid grid-cols-7 gap-1.5 px-1.5 border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 shrink-0 transition-colors duration-300">
                            {currentWeekDays.map((date, i) => {
                                const isToday = date.toDateString() === todayObj.toDateString();
                                return (
                                    <div key={i} className={`py-2 sm:py-4 flex flex-col items-center justify-center gap-1 transition-colors duration-300 ${isToday ? "bg-red-50/50 dark:bg-red-900/20" : ""}`}>
                                        <span className={`text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-colors duration-300 ${isToday ? "text-red-500 dark:text-red-400" : "text-gray-500 dark:text-gray-500"}`}>
                                            {t.weekDays[i].substring(0,3)}
                                        </span>
                                        <span className={`w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-full text-base sm:text-xl font-black transition-colors duration-300 ${isToday ? "bg-red-600 text-white shadow-sm mt-0.5" : "text-gray-800 dark:text-gray-200"}`}>
                                            {date.getDate()}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="flex-1 grid grid-cols-7 bg-gray-100/60 dark:bg-gray-950/40 gap-1.5 p-1.5 transition-colors duration-300">
                            {currentWeekDays.map((date, i) => {
                                const isToday = date.toDateString() === todayObj.toDateString();
                                const cellDateString = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
                                
                                let bgColorClass: string;
                                if ((date < todayObj || isToday) && loadingRecords) {
                                    bgColorClass = "bg-gray-100 dark:bg-gray-800/60 animate-pulse";
                                } else {
                                    bgColorClass = (date < todayObj || isToday) ? getSquareColor(cellDateString) : "bg-white dark:bg-gray-900";
                                    if (isToday && bgColorClass === "bg-white dark:bg-gray-900") {
                                        bgColorClass = "bg-red-50/50 dark:bg-red-900/20";
                                    }
                                }
                                
                                const dayTasks = tasksByWeekDay[i];
                                const dayEvents = eventsByWeekDay[i];
                                const weekCellKey = `week-${cellDateString}`;

                                return (
                                    <div
                                        key={i}
                                        onClick={() => jumpToDay(date)}
                                        onDragOver={(e) => handleDropZoneDragOver(e, weekCellKey)}
                                        onDragLeave={() => handleDropZoneDragLeave(weekCellKey)}
                                        onDrop={(e) => handleDayCellDrop(e, date)}
                                        role="button"
                                        tabIndex={0}
                                        aria-label={date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
                                        onKeyDown={(e) => handleActivateKeyDown(e, () => jumpToDay(date))}
                                        className={`${bgColorClass} rounded-xl p-1.5 sm:p-2.5 flex flex-col gap-1 sm:gap-1.5 overflow-y-auto no-scrollbar cursor-pointer transition-all hover:brightness-95 dark:hover:brightness-110 hover:shadow-md hover:z-20 outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:focus-visible:ring-red-500 relative group ${
                                            dragOverKey === weekCellKey ? "z-20 ring-2 ring-inset ring-red-400 dark:ring-red-500" : ""
                                        }`}
                                    >
                                        <button
                                            onClick={(e) => openAddChooser(e, date)}
                                            title={t.addTaskTitle}
                                            aria-label={t.addTaskTitle}
                                            className="absolute top-1 right-1 can-hover:opacity-0 can-hover:group-hover:opacity-100 focus:opacity-100 no-hover:opacity-100 p-0.5 sm:p-1 rounded-md bg-white/80 dark:bg-gray-900/80 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-100 hover:scale-110 active:scale-90 shadow-sm transition-all z-10"
                                        >
                                            <Plus size={12} />
                                        </button>
                                        {dayTasks.length === 0 ? (
                                            <div className="flex-1 flex items-center justify-center">
                                                <span className="hidden sm:inline text-[10px] text-gray-300 dark:text-gray-600 font-medium">{t.dayOffTitle}</span>
                                            </div>
                                        ) : (
                                            <>
                                                {/* Week's cells are far taller than Month's (one row instead of
                                                    up to six), so each task gets a real card instead of Month's
                                                    plain truncated-text chip: the same soft subject-tinted
                                                    bg/text identity as before, plus a priority-colored left
                                                    border *and* a matching dot (redundant on purpose — a quick
                                                    color glance and an explicit marker), plus the time. */}
                                                {dayTasks.slice(0, WEEK_CELL_TASK_LIMIT).map((task, taskIdx) => {
                                                    const subjectColor = getSubjectColor(task.subjectId);
                                                    const tDate = new Date(task.deadline!);
                                                    const hasTime = tDate.getHours() !== 0 || tDate.getMinutes() !== 0;
                                                    const timeString = hasTime ? tDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
                                                    return (
                                                        <div
                                                            key={task.id}
                                                            draggable
                                                            onDragStart={(e) => handleChipDragStart(e, task)}
                                                            onDragEnd={handleChipDragEnd}
                                                            title={`${task.subjectName}: ${task.title} (${priorityLabel(task.priority, t)})`}
                                                            onClick={(e) => { e.stopPropagation(); openEditModal(task); }}
                                                            role="button"
                                                            tabIndex={0}
                                                            aria-label={`${task.subjectName}: ${task.title}`}
                                                            onKeyDown={(e) => { e.stopPropagation(); handleActivateKeyDown(e, () => openEditModal(task)); }}
                                                            style={{ animationDelay: `${taskIdx * 40}ms` }}
                                                            className={`animate-chip-in flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-lg border-l-2 text-[9px] sm:text-[10px] font-semibold shrink-0 cursor-grab active:cursor-grabbing shadow-sm transition-all hover:shadow-md hover:-translate-y-px active:translate-y-0 active:scale-[0.97] outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:focus-visible:ring-red-500 ${
                                                                draggedTask?.id === task.id ? "opacity-30" : ""
                                                            } ${
                                                                task.completed
                                                                    ? "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-500 line-through border-transparent shadow-none"
                                                                    : `${subjectColor.bg} ${subjectColor.text} ${task.priority === "MEDIUM" ? "border-transparent" : getPriorityColor(task.priority).border}`
                                                            }`}
                                                        >
                                                            {task.priority !== "MEDIUM" && !task.completed && (
                                                                <span title={priorityLabel(task.priority, t)} className={`shrink-0 w-1.5 h-1.5 rounded-full ${getPriorityColor(task.priority).dot}`} />
                                                            )}
                                                            {timeString && (
                                                                <span className="shrink-0 opacity-70 tabular-nums">{timeString}</span>
                                                            )}
                                                            <span className="truncate">{task.title}</span>
                                                        </div>
                                                    );
                                                })}
                                                {dayTasks.length > WEEK_CELL_TASK_LIMIT && (
                                                    <span className="text-[9px] sm:text-[10px] text-gray-500 dark:text-gray-500 font-bold px-1">
                                                        +{dayTasks.length - WEEK_CELL_TASK_LIMIT} {t.moreTasks}
                                                    </span>
                                                )}
                                            </>
                                        )}
                                        {dayEvents.length > 0 && (
                                            <>
                                                {dayEvents.slice(0, WEEK_CELL_TASK_LIMIT).map((ev, evIdx) => renderWeekEventCard(ev, evIdx))}
                                                {dayEvents.length > WEEK_CELL_TASK_LIMIT && (
                                                    <span className="text-[9px] sm:text-[10px] text-gray-500 dark:text-gray-500 font-bold px-1">
                                                        +{dayEvents.length - WEEK_CELL_TASK_LIMIT} {t.moreEvents}
                                                    </span>
                                                )}
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* --- VIEW: DAY --- */}
                {view === "day" && (
                    <div className="flex-1 flex flex-col overflow-hidden">

                        {/* All-day tasks (no specific time) sit above the hourly
                            grid, calendar-convention style, instead of being
                            squeezed into a midnight row. */}
                        {(allDayTasks.length > 0 || allDayEvents.length > 0) && (
                            <div
                                onDragOver={(e) => handleDropZoneDragOver(e, "allday")}
                                onDragLeave={() => handleDropZoneDragLeave("allday")}
                                onDrop={handleAllDayDrop}
                                className={`shrink-0 border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 p-2 sm:p-3 flex flex-col gap-1.5 transition-colors duration-300 ${
                                    dragOverKey === "allday" ? "ring-2 ring-inset ring-red-400 dark:ring-red-500" : ""
                                }`}
                            >
                                <span className="text-[10px] font-bold text-gray-500 dark:text-gray-500 uppercase tracking-wider px-1">{t.lblAllDay}</span>
                                {allDayTasks.map((task, taskIdx) => renderDayTaskCard(task, taskIdx))}
                                {allDayEvents.map((ev, evIdx) => renderDayEventCard(ev, evIdx))}
                            </div>
                        )}

                        {/* Both columns below share this ONE scroll container rather
                            than each scrolling independently — two separate
                            overflow-y-auto elements that are supposed to stay
                            row-aligned can drift out of sync (they did, visibly,
                            once tasks were actually placed per-hour-row). */}
                        <div ref={dayScrollRef} className="flex-1 flex overflow-y-auto">
                            {/* self-start on both columns below: without it, flexbox's default
                                align-items:stretch caps each column's own box at the scroll
                                container's *visible* height (the only definite height available
                                here), not its full 24-row content height — the row divs still
                                render past that point (block children overflow a visible-overflow
                                box just fine), but the column's own background paints only up to
                                that capped box, so the grey label backdrop and the ruled-line
                                gradient both stop partway down while the hour numbers keep
                                appearing past them. self-start sizes each column to its natural
                                content height instead, so the backgrounds cover every row. */}
                            <div className="w-12 sm:w-20 self-start border-r border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 pt-3 sm:pt-6 pb-3 sm:pb-6 flex flex-col shrink-0 transition-colors duration-300">
                                {hours.map(hour => (
                                    <div key={hour} className="h-20 shrink-0 flex justify-end pr-1.5 sm:pr-4 text-[10px] sm:text-xs font-bold text-gray-500 dark:text-gray-500 relative transition-colors duration-300">
                                        <span className="-mt-2">{hour.toString().padStart(2, '0')}:00</span>
                                    </div>
                                ))}
                            </div>

                            {/* Notebook-style ruled lines, adapted to #1f2937 (gray-800) in dark mode.
                                bg-origin-content anchors the tiled pattern to the content box (i.e.
                                right after the p-3/sm:p-6 padding) instead of the default padding-box
                                origin (the box's outer edge) — otherwise the ruled lines start above
                                where the hour rows actually begin and drift out of sync with them. */}
                            <div className="flex-1 self-start relative bg-[linear-gradient(to_bottom,#f9fafb_1px,transparent_1px)] dark:bg-[linear-gradient(to_bottom,#1f2937_1px,transparent_1px)] bg-[size:100%_5rem] bg-origin-content p-3 sm:p-6 transition-colors duration-300">

                                {currentDate.toDateString() === todayObj.toDateString() && (
                                    <div
                                        // z-40, above the z-20 tasks/events column right below —
                                        // the current-time line is a navigational cue that should
                                        // always read as on top of everything else in Day view,
                                        // including a timed event's own colored block spanning
                                        // across it.
                                        className="absolute left-0 right-0 top-[calc(0.75rem+var(--now-offset))] sm:top-[calc(1.5rem+var(--now-offset))] border-t-2 border-red-500 z-40 pointer-events-none"
                                        style={{ "--now-offset": `${((todayObj.getHours() - DAY_VIEW_HOUR_START) * 5) + (todayObj.getMinutes() / 12)}rem` } as CSSProperties}
                                    >
                                        {/* Centered exactly ON the line's own (0,0) corner via
                                            translate, not `flex items-center` — centering within
                                            a flex container only lines the dot up with the border
                                            line when the container's own box height happens to
                                            equal the dot's height; here it didn't, so the dot sat
                                            visibly below the line instead of on it (fixed
                                            2026-09-09). translate(-50%,-50%) centers on the exact
                                            point regardless of any box-height coincidence. */}
                                        <div className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 w-3 h-3">
                                            <span className="absolute inset-0 rounded-full bg-red-400 opacity-75 animate-ping" />
                                            <div className="absolute inset-0 bg-red-500 rounded-full border-2 border-white dark:border-gray-900 transition-colors duration-300" />
                                        </div>
                                    </div>
                                )}

                                {/* Always render the full 24-row grid — including on an empty
                                    day — rather than swapping it out for a small placeholder
                                    box. Swapping it out used to make this column's own natural
                                    content height collapse to just that placeholder's height on
                                    empty days (self-start sizes each column to its *own*
                                    content, see the note above), so only days with at least one
                                    task got a full-height ruled-line/grey-column background —
                                    empty days, cut short, alternated with task-filled ones as
                                    the user paged through the week (fixed 2026-09-09). Keeping
                                    the grid also means an empty day still gets working
                                    hour-row drop zones and "+" buttons instead of only the one
                                    generic "add task" affordance the placeholder had. */}
                                <div
                                    ref={dayTimelineRef}
                                    onMouseDown={handleTimelineMouseDown}
                                    onTouchStart={handleTimelineTouchStart}
                                    onTouchEnd={handleTimelineTouchEnd}
                                    onTouchCancel={handleTimelineTouchCancel}
                                    className="relative z-20 cursor-crosshair no-hover:select-none no-hover:[-webkit-touch-callout:none]"
                                >
                                    {/* Timed-event blocks share this exact column with the hour
                                        rows below (not a separate lane) — rendered first in DOM,
                                        each hour row after it. Neither has an explicit z-index, so
                                        painting falls back to DOM order among positioned siblings:
                                        every hour row below is `relative` (see its className), so
                                        it — and whatever task chip/button it contains — paints
                                        *after*, i.e. on top of, any event block behind it. A row's
                                        own background is transparent except where a task chip or
                                        the "+" button actually sits, so the event's color still
                                        shows through everywhere else in that hour — exactly the
                                        "task overlaps the event" layering Google Calendar itself
                                        uses. */}
                                    {timedEventBlocks.map(block => renderDayEventBlock(block))}
                                    {hours.map(hour => {
                                        const hourDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate(), hour, 0);
                                        const hourKey = `hour-${hour}`;
                                        return (
                                            <div
                                                key={hour}
                                                onDragOver={(e) => handleDropZoneDragOver(e, hourKey)}
                                                onDragLeave={() => handleDropZoneDragLeave(hourKey)}
                                                onDrop={(e) => handleHourRowDrop(e, hour)}
                                                className={`relative h-20 shrink-0 flex items-center gap-1 overflow-y-auto no-scrollbar py-0.5 group rounded-lg transition-all ${
                                                    dragOverKey === hourKey ? "ring-2 ring-inset ring-red-400 dark:ring-red-500 bg-red-50/40 dark:bg-red-900/10" : ""
                                                }`}
                                            >
                                                <div className="flex flex-col justify-center gap-1 flex-1 min-w-0">
                                                    {(timedTasksByHour[hour] ?? []).map((task, taskIdx) => renderCompactHourTask(task, taskIdx))}
                                                </div>
                                                {/* Desktop only — on touch, this hour's slot is
                                                    reached via a tap (opens the chooser) or a
                                                    press-and-drag (creates the event directly), both
                                                    handled by the timeline's own touch handlers, not
                                                    a per-row button. */}
                                                <button
                                                    data-drag-ignore
                                                    onClick={(e) => openAddChooser(e, hourDate)}
                                                    title={t.addTaskTitle}
                                                    aria-label={t.addTaskTitle}
                                                    className="hidden can-hover:opacity-0 can-hover:group-hover:opacity-100 can-hover:block focus:opacity-100 focus:block p-1 rounded-md text-gray-500 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 hover:scale-110 active:scale-90 shrink-0 transition-all"
                                                >
                                                    <Plus size={14} />
                                                </button>
                                            </div>
                                        );
                                    })}
                                    {dayDragCreate && (() => {
                                        const lo = Math.min(dayDragCreate.startMinutes, dayDragCreate.currentMinutes);
                                        const hi = Math.max(dayDragCreate.startMinutes, dayDragCreate.currentMinutes);
                                        return (
                                            <div
                                                className="absolute inset-x-0 z-30 rounded-lg border-2 border-dashed border-red-400 dark:border-red-500 bg-red-50/70 dark:bg-red-900/25 pointer-events-none flex items-start justify-center overflow-hidden"
                                                style={{ top: `${(lo / 60) * DAY_VIEW_ROW_HEIGHT_REM}rem`, height: `${Math.max(0.25, ((hi - lo) / 60) * DAY_VIEW_ROW_HEIGHT_REM)}rem` }}
                                            >
                                                <span className="mt-1 text-[10px] sm:text-xs font-bold text-red-600 dark:text-red-400 bg-white/95 dark:bg-gray-900/95 px-1.5 py-0.5 rounded-md shadow-sm whitespace-nowrap">
                                                    {formatMinutesOfDay(lo)} - {formatMinutesOfDay(hi)}
                                                </span>
                                            </div>
                                        );
                                    })()}
                                </div>

                                {/* Empty-day message: absolutely positioned (like the "now"
                                    line above, in this same `relative` column) instead of
                                    sticky. `position: sticky` was tried first, but a sticky
                                    element only overrides its position once its own natural
                                    in-flow position would scroll past the threshold — and
                                    this element's natural position, placed after the 24-row
                                    grid in the DOM, is at the very *bottom* of the column, so
                                    it just sat there unstuck instead of pinning to the top
                                    (fixed 2026-09-09). `absolute` takes it out of flow
                                    entirely, so — unlike the sticky attempt — it can't affect
                                    the column's own content height/ruled-lines either. The
                                    scroll-to-hour effect above scrolls an empty day to the
                                    very top so this is actually visible without the user
                                    having to scroll up first. */}
                                {isCurrentDayEmpty && (
                                    // left-1/2 -translate-x-1/2 centers this reliably regardless
                                    // of width — inset-x-0 (left-0 right-0) plus a capped
                                    // max-width doesn't auto-center an absolutely positioned box
                                    // (the browser resolves width to fill the gap first, then
                                    // just clips it down to max-width from the left edge), which
                                    // is why this used to hug the left instead (fixed 2026-09-09).
                                    <div className="absolute left-1/2 -translate-x-1/2 top-0 z-30 mt-10 p-6 w-full sm:max-w-xl border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-2xl flex flex-col items-center justify-center text-center bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm shadow-sm transition-colors duration-300">
                                        <DayOffIllustration className="w-20 h-20 mb-2" />
                                        <h3 className="text-gray-500 dark:text-gray-400 font-bold transition-colors duration-300">{t.dayOffTitle}</h3>
                                        <p className="text-sm text-gray-500 dark:text-gray-500 mb-3 transition-colors duration-300">{t.dayOffDesc}</p>
                                        <div className="flex items-center gap-2">
                                            {subjects.length > 0 && (
                                                <button
                                                    onClick={() => openCreateModal(currentDate)}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 rounded-lg transition-all"
                                                >
                                                    <ListTodo size={14} /> {t.btnAddTask}
                                                </button>
                                            )}
                                            <button
                                                onClick={() => openCreateEventModal(currentDate)}
                                                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 rounded-lg transition-all"
                                            >
                                                <CalendarRange size={14} /> {t.btnAddEvent}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
                </div>
            </div>

            {/* Month view's "+N more" hover preview — non-interactive (a
                plain preview, not a menu), positioned via a portal so it
                escapes the GRID AREA's overflow-hidden instead of getting
                clipped at the cell/row edge, same reasoning as ModalOverlay's
                use of createPortal for floating elements. */}
            {morePopover && createPortal(
                <div
                    className="fixed z-[90] w-56 max-h-64 overflow-y-auto bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-xl shadow-xl p-2 flex flex-col gap-1 pointer-events-none animate-soft-fade"
                    style={{
                        left: Math.min(Math.max(morePopover.rect.left, 8), window.innerWidth - 224 - 8),
                        ...(morePopover.rect.bottom + 260 > window.innerHeight
                            ? { bottom: window.innerHeight - morePopover.rect.top + 6 }
                            : { top: morePopover.rect.bottom + 6 }),
                    }}
                >
                    {morePopover.tasks.map(task => {
                        const subjectColor = getSubjectColor(task.subjectId);
                        return (
                            <div
                                key={task.id}
                                className={`text-xs font-semibold px-2 py-1.5 rounded-lg truncate border-l-2 ${
                                    task.completed
                                        ? "bg-gray-50 dark:bg-gray-800/60 text-gray-500 dark:text-gray-500 line-through border-transparent"
                                        : `${subjectColor.bg} ${subjectColor.text} ${task.priority === "MEDIUM" ? "border-transparent" : getPriorityColor(task.priority).border}`
                                }`}
                            >
                                {task.title}
                            </div>
                        );
                    })}
                </div>,
                document.body
            )}

            {/* Add-chooser popover (Tarea/Evento) — same portal + anchored-
                rect positioning approach as morePopover above, but
                interactive (two buttons) and dismissed via a full-screen
                click-catcher instead of onMouseLeave, since it opens on
                click rather than hover. */}
            {addChooser && createPortal(
                <>
                    <div className="fixed inset-0 z-[89]" onClick={() => setAddChooser(null)} />
                    <div
                        className="fixed z-[90] w-40 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-xl shadow-xl p-1.5 flex flex-col gap-1 animate-soft-fade"
                        style={{
                            left: Math.min(Math.max(addChooser.rect.left, 8), window.innerWidth - 160 - 8),
                            ...(addChooser.rect.bottom + 100 > window.innerHeight
                                ? { bottom: window.innerHeight - addChooser.rect.top + 6 }
                                : { top: addChooser.rect.bottom + 6 }),
                        }}
                    >
                        {subjects.length > 0 && (
                            <button
                                type="button"
                                onClick={() => { const d = addChooser.date; setAddChooser(null); openCreateModal(d); }}
                                className="flex items-center gap-2 px-2.5 py-2 text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-all"
                            >
                                <ListTodo size={14} className="text-red-500" /> {t.chooserTask}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => { const d = addChooser.date; setAddChooser(null); openCreateEventModal(d); }}
                            className="flex items-center gap-2 px-2.5 py-2 text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-all"
                        >
                            <CalendarRange size={14} className="text-indigo-500" /> {t.chooserEvent}
                        </button>
                    </div>
                </>,
                document.body
            )}

            <CalendarDialogs calendar={calendar} />
        </div>
    );
});