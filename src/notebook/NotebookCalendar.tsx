import { memo, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Flag, ListTodo, Plus } from "lucide-react";
import { CalendarDialogs } from "../components/CalendarDialogs";
import { DayPicker } from "../components/DayPicker";
import { activateOnKey, useCalendar, type CalendarOptions } from "../hooks/useCalendar";
import type { CalendarEventResponse } from "../types";
import {
    CALENDAR_VIEWS, DAY_VIEW_HOURS, DAY_VIEW_ROW_HEIGHT_REM, MIN_EVENT_BLOCK_HEIGHT_REM, WEEK_CELL_TASK_LIMIT,
    calendarTitles, formatDateKey, formatMinutesOfDay, getEventsForDate, type CalendarTask,
} from "../utils/calendarDays";
import { parseIsoDate, toIsoDate, todayIso } from "../utils/dayHistory";
import { DEFAULT_EVENT_COLOR } from "../utils/eventCategoryColors";
import { getSubjectColor } from "../utils/subjectColors";
import { CheckMark } from "./CheckMark";
import { floating, iconButton, outlineButton, QUIET, RULE } from "./styles";
import { useText } from "./text";

type NotebookCalendarProps = Omit<CalendarOptions, "messages" | "emptyDayToTop"> & { heatmapEnabled: boolean };

// What fits in a month cell before "+N more".
const MONTH_CELL_LIMIT = 3;

const chip = "flex items-center gap-1 min-w-0 shrink-0 rounded-[2px] text-xs leading-4";

// Today's number, circled with the pen.
const DayNumber = ({ day, isToday }: { day: number; isToday: boolean }) => (
    <span className={`relative inline-flex items-center justify-center w-7 h-7 text-sm tabular-nums ${isToday ? "font-bold" : ""}`}>
        {day}
        {isToday && (
            <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className="absolute -inset-0.5 text-boli">
                <path d="M21 3.6C12 1.4 3.4 7 3 15.6C2.6 24 9.4 29.4 17 28.8C25 28.2 30 22 29 14.4C28.2 8 22 3.6 14.6 4.4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
        )}
    </span>
);

// Cuaderno's calendar; only the markup. Its state, data and gestures are in
// useCalendar, shared with Legacy's. CLAUDE.md lists its layout traps.
export const NotebookCalendar = memo(({ heatmapEnabled, ...options }: NotebookCalendarProps) => {
    const { t, locale } = useText();
    const calendar = useCalendar({
        ...options,
        messages: { taskRescheduled: t.taskRescheduled, errReschedule: t.errReschedule },
        emptyDayToTop: false,
    });
    const {
        subjects, view, currentDate, currentYear, currentMonth, todayObj, transitionVariant,
        handlePrev, handleNext, handleToday, changeView, jumpToDay, handleJumpToDate, datePickerOpen, setDatePickerOpen,
        handleGridTouchStart, handleGridTouchEnd, handleGridTouchCancel, handleGridKeyDown,
        records, events, categoryById, getMergedTasksForDate,
        calendarCells, rowsNeeded, monthEventSegments, monthRowLaneCounts, currentWeekDays, tasksByWeekDay, eventsByWeekDay,
        allDayTasks, timedTasksByHour, allDayEvents, timedEventBlocks,
        addChooser, setAddChooser, openAddChooser, morePopover, setMorePopover,
        openCreateModal, openEditModal, openCreateEventModal, openEditEventModal, handleToggleTask,
        draggedTask, dragOverKey, handleChipDragStart, handleChipDragEnd,
        handleDropZoneDragOver, handleDropZoneDragLeave, handleDayCellDrop, handleHourRowDrop, handleAllDayDrop,
        handleMonthCellTouchStart, handleMonthCellTouchMove, clearMonthLongPress,
        dayScrollRef, dayTimelineRef, dayDragCreate,
        handleTimelineMouseDown, handleTimelineTouchStart, handleTimelineTouchEnd, handleTimelineTouchCancel,
    } = calendar;
    const pickerButtonRef = useRef<HTMLButtonElement | null>(null);

    const { title, shortTitle } = calendarTitles(view, currentDate, t.months);
    const isToday = (date: Date) => date.toDateString() === todayObj.toDateString();
    const time = (date: Date | string) => new Date(date).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
    const hasTime = (task: CalendarTask) => {
        const date = new Date(task.deadline!);
        return date.getHours() !== 0 || date.getMinutes() !== 0;
    };
    const eventColor = (event: CalendarEventResponse) => (event.categoryId && categoryById.get(event.categoryId)?.color) || DEFAULT_EVENT_COLOR;

    // Past days and today, by how much of the day got done.
    const heat = (date: Date) => {
        const record = records[formatDateKey(date)];
        if (!heatmapEnabled || date > todayObj || !record || record.totalTasks === 0) return "";
        if (record.completionRate === 0) return "bg-boli/6 dark:bg-boli/16";
        if (record.completionRate < 0.5) return "bg-hecho/10";
        if (record.completionRate < 0.8) return "bg-hecho/20";
        return "bg-hecho/32";
    };

    // Chips live inside cells that are buttons too, so neither a click nor a
    // key may reach the cell.
    const chipActions = (label: string, open: () => void) => ({
        role: "button",
        tabIndex: 0,
        title: label,
        "aria-label": label,
        onClick: (e: React.MouseEvent) => { e.stopPropagation(); open(); },
        onKeyDown: (e: KeyboardEvent<HTMLElement>) => { e.stopPropagation(); activateOnKey(e, open); },
    });

    const taskChip = (task: CalendarTask, options: { showTime?: boolean; check?: boolean; bar?: boolean } = {}) => {
        const color = getSubjectColor(task.subjectId);
        return (
            <div
                key={`task-${task.id}`}
                {...chipActions(`${task.subjectName}, ${task.title}`, () => openEditModal(task))}
                data-drag-ignore
                draggable
                onDragStart={(e) => handleChipDragStart(e, task)}
                onDragEnd={handleChipDragEnd}
                className={`${chip} px-1 py-0.5 cursor-grab active:cursor-grabbing ${draggedTask?.id === task.id ? "opacity-32" : ""} ${
                    task.completed ? `${QUIET} line-through` : `${color.bg} ${color.text} font-semibold`
                } ${options.bar ? "@max-lg:p-0" : ""}`}
            >
                {options.bar && <span aria-hidden="true" className={`hidden @max-lg:block h-1.5 w-full ${task.completed ? "bg-hecho" : color.dot}`} />}
                {options.check && (
                    <button
                        type="button"
                        role="checkbox"
                        aria-checked={task.completed}
                        aria-label={`${task.completed ? t.markPending : t.markDone}, ${task.title}`}
                        onClick={(e) => { e.stopPropagation(); handleToggleTask(task); }}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="shrink-0 p-1 -m-0.5"
                    >
                        <CheckMark checked={task.completed} tone="done" small />
                    </button>
                )}
                {task.priority === "HIGH" && !task.completed && (
                    <Flag size={11} fill="currentColor" aria-label={t.highPriority} className={`shrink-0 text-boli ${options.bar ? "@max-lg:hidden" : ""}`} />
                )}
                {options.showTime && hasTime(task) && <span className="shrink-0 font-normal tabular-nums @max-2xl:hidden">{time(task.deadline!)}</span>}
                <span className={`truncate min-w-0 ${options.bar ? "@max-lg:hidden" : ""}`}>{task.title}</span>
            </div>
        );
    };

    // An event keeps the text color and only its edge has the category's,
    // which can be any color the person picked.
    const eventChip = (event: CalendarEventResponse, options: { showTime?: boolean; bar?: boolean } = {}) => {
        const color = eventColor(event);
        return (
            <div
                key={`event-${event.id}`}
                {...chipActions(event.title, () => openEditEventModal(event))}
                data-drag-ignore
                style={{ borderColor: color, backgroundColor: `${color}14` }}
                className={`${chip} px-1 py-0.5 border-l-[3px] cursor-pointer ${options.bar ? "@max-lg:h-1.5 @max-lg:p-0" : ""}`}
            >
                {options.showTime && <span className={`shrink-0 tabular-nums @max-2xl:hidden ${QUIET}`}>{event.allDay ? t.allDay : time(event.startDateTime)}</span>}
                <span className={`truncate min-w-0 ${options.bar ? "@max-lg:hidden" : ""}`}>{event.title}</span>
            </div>
        );
    };

    const addButton = (date: Date, className: string) => (
        <button
            type="button"
            data-drag-ignore
            onClick={(e) => openAddChooser(e, date)}
            onKeyDown={(e) => e.stopPropagation()}
            title={t.add}
            aria-label={t.add}
            className={`items-center justify-center w-6 h-6 shrink-0 rounded-[2px] bg-papel dark:bg-carpeta ${QUIET} hover:text-mesa dark:hover:text-papel ${className}`}
        >
            <Plus size={14} />
        </button>
    );
    const onHover = "hidden can-hover:flex opacity-0 group-hover:opacity-100 focus-visible:opacity-100";

    const dayCell = (date: Date, key: string) => ({
        role: "button",
        tabIndex: 0,
        "aria-label": date.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric" }),
        onClick: () => jumpToDay(date),
        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => activateOnKey(e, () => jumpToDay(date)),
        onDragOver: (e: React.DragEvent<HTMLDivElement>) => handleDropZoneDragOver(e, key),
        onDragLeave: () => handleDropZoneDragLeave(key),
        onDrop: (e: React.DragEvent<HTMLDivElement>) => handleDayCellDrop(e, date),
    });
    const dropTarget = "ring-2 ring-inset ring-mesa/48 dark:ring-papel/48";
    const hiddenScroll = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

    const month = () => (
        <>
            <div className={`grid grid-cols-7 shrink-0 border-b ${RULE}`}>
                {t.weekDays.map(day => <div key={day} className={`py-1.5 px-2 text-xs font-semibold ${QUIET} truncate`}>{day}</div>)}
            </div>
            <div className="flex-1 min-h-0 grid grid-cols-7" style={{ gridTemplateRows: `repeat(${rowsNeeded}, minmax(0, 1fr))` }}>
                {calendarCells.map((day, i) => {
                    // Placed by hand, or the grid would move them out of their
                    // weekday to make room for the banners below.
                    const place = { gridColumn: (i % 7) + 1, gridRow: Math.floor(i / 7) + 1 };
                    const edges = `${RULE} ${i % 7 < 6 ? "border-r" : ""} ${i < calendarCells.length - 7 ? "border-b" : ""}`;
                    if (!day) return <div key={i} style={place} className={`${edges} bg-tinte dark:bg-carpeta`} />;

                    const date = new Date(currentYear, currentMonth, day);
                    const key = `month-${formatDateKey(date)}`;
                    const tasks = getMergedTasksForDate(date);
                    // All-day events are the banners.
                    const timedEvents = getEventsForDate(events, date).filter(event => !event.allDay);
                    const lanes = monthRowLaneCounts[Math.floor(i / 7)] ?? 0;
                    // When both compete, an event always gets a place.
                    const shownTasks = tasks.slice(0, MONTH_CELL_LIMIT - Math.min(1, timedEvents.length));
                    const shownEvents = timedEvents.slice(0, MONTH_CELL_LIMIT - shownTasks.length);
                    const rest = tasks.length + timedEvents.length - shownTasks.length - shownEvents.length;

                    return (
                        <div
                            key={i}
                            {...dayCell(date, key)}
                            style={place}
                            onTouchStart={(e) => handleMonthCellTouchStart(e, date)}
                            onTouchMove={handleMonthCellTouchMove}
                            onTouchEnd={clearMonthLongPress}
                            onTouchCancel={clearMonthLongPress}
                            className={`group min-w-0 flex flex-col p-1 cursor-pointer no-hover:select-none no-hover:[-webkit-touch-callout:none] hover:bg-mesa/4 dark:hover:bg-papel/6 ${edges} ${heat(date)} ${dragOverKey === key ? dropTarget : ""}`}
                        >
                            <div className="flex justify-between shrink-0">
                                <DayNumber day={day} isToday={isToday(date)} />
                                {addButton(date, onHover)}
                            </div>
                            {lanes > 0 && <div style={{ height: `${lanes * 1.4}rem` }} className="shrink-0" />}
                            <div className={`flex-1 min-h-0 flex flex-col gap-0.5 pt-0.5 overflow-y-auto ${hiddenScroll}`}>
                                {shownTasks.map(task => taskChip(task, { bar: true }))}
                                {shownEvents.map(event => eventChip(event, { bar: true }))}
                                {rest > 0 && (
                                    <span
                                        onMouseEnter={(e) => { if (tasks.length > 0) setMorePopover({ tasks, rect: e.currentTarget.getBoundingClientRect() }); }}
                                        onMouseLeave={() => setMorePopover(null)}
                                        className={`px-1 text-xs truncate shrink-0 ${QUIET}`}
                                    >
                                        +{rest}<span className="@max-lg:hidden"> {t.more}</span>
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
                {monthEventSegments.map(({ event, row, colStart, colEnd, lane, isStart }) => {
                    const color = eventColor(event);
                    return (
                        <div
                            key={`banner-${event.id}-${row}`}
                            {...chipActions(event.title, () => openEditEventModal(event))}
                            style={{
                                gridColumn: `${colStart + 1} / ${colEnd + 2}`,
                                gridRow: `${row + 1} / ${row + 2}`,
                                marginTop: `calc(2.1rem + ${lane} * 1.4rem)`,
                                borderColor: color,
                                backgroundColor: `${color}29`,
                            }}
                            className={`self-start z-10 mx-1 h-5 px-1 cursor-pointer ${chip} ${isStart ? "border-l-[3px]" : ""}`}
                        >
                            <span className="truncate min-w-0">{event.title}</span>
                        </div>
                    );
                })}
            </div>
        </>
    );

    const week = () => (
        <>
            <div className={`grid grid-cols-7 shrink-0 border-b ${RULE}`}>
                {currentWeekDays.map((date, i) => (
                    <div key={i} className="py-1.5 px-2 flex flex-wrap items-center gap-x-1.5 text-xs font-semibold">
                        <span className={QUIET}>{t.weekDays[i]}</span>
                        <DayNumber day={date.getDate()} isToday={isToday(date)} />
                    </div>
                ))}
            </div>
            <div className="flex-1 min-h-0 grid grid-cols-7">
                {currentWeekDays.map((date, i) => {
                    const key = `week-${formatDateKey(date)}`;
                    const tasks = tasksByWeekDay[i];
                    const dayEvents = eventsByWeekDay[i];
                    const rest = Math.max(0, tasks.length - WEEK_CELL_TASK_LIMIT) + Math.max(0, dayEvents.length - WEEK_CELL_TASK_LIMIT);
                    return (
                        <div
                            key={i}
                            {...dayCell(date, key)}
                            className={`group min-w-0 flex flex-col gap-1 p-1 cursor-pointer overflow-y-auto ${hiddenScroll} hover:bg-mesa/4 dark:hover:bg-papel/6 ${RULE} ${i < 6 ? "border-r" : ""} ${heat(date)} ${dragOverKey === key ? dropTarget : ""}`}
                        >
                            {dayEvents.slice(0, WEEK_CELL_TASK_LIMIT).map(event => eventChip(event, { showTime: true }))}
                            {tasks.slice(0, WEEK_CELL_TASK_LIMIT).map(task => taskChip(task, { showTime: true }))}
                            {rest > 0 && <span className={`px-1 text-xs ${QUIET}`}>+{rest} {t.more}</span>}
                            {/* Always there on touch, where a tap on the day opens it. */}
                            {addButton(date, "flex self-end max-md:w-full max-md:h-11 can-hover:opacity-0 group-hover:opacity-100 focus-visible:opacity-100")}
                        </div>
                    );
                })}
            </div>
        </>
    );

    const day = () => (
        <>
            {(allDayTasks.length > 0 || allDayEvents.length > 0) && (
                <div
                    onDragOver={(e) => handleDropZoneDragOver(e, "allday")}
                    onDragLeave={() => handleDropZoneDragLeave("allday")}
                    onDrop={handleAllDayDrop}
                    className={`shrink-0 max-h-[30%] overflow-y-auto flex gap-3 px-3 py-2 border-b ${RULE} ${dragOverKey === "allday" ? dropTarget : ""}`}
                >
                    <span className={`shrink-0 text-xs leading-6 ${QUIET}`}>{t.allDay}</span>
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                        {allDayEvents.map(event => eventChip(event))}
                        {allDayTasks.map(task => taskChip(task, { check: true }))}
                    </div>
                </div>
            )}
            {/* One scroller for both columns, so hours and tasks can't drift. */}
            <div ref={dayScrollRef} className="flex-1 min-h-0 flex overflow-y-auto">
                <div className={`w-14 shrink-0 self-start py-3 border-r ${RULE}`}>
                    {DAY_VIEW_HOURS.map(hour => (
                        <div key={hour} className={`h-20 flex justify-end pr-2 text-xs tabular-nums ${QUIET}`}>
                            <span className="-mt-2">{String(hour).padStart(2, "0")}:00</span>
                        </div>
                    ))}
                </div>
                <div className="rc-hours relative flex-1 min-w-0 self-start py-3 px-3">
                    {isToday(currentDate) && (
                        <div
                            aria-hidden="true"
                            style={{ top: `calc(0.75rem + ${todayObj.getHours() * DAY_VIEW_ROW_HEIGHT_REM + todayObj.getMinutes() / 12}rem)` }}
                            className="absolute inset-x-0 z-30 border-t-2 border-boli pointer-events-none"
                        >
                            <span className="absolute left-0 top-0 -translate-x-1/2 -translate-y-[calc(50%+1px)] w-2.5 h-2.5 rounded-full bg-boli" />
                        </div>
                    )}
                    <div
                        ref={dayTimelineRef}
                        onMouseDown={handleTimelineMouseDown}
                        onTouchStart={handleTimelineTouchStart}
                        onTouchEnd={handleTimelineTouchEnd}
                        onTouchCancel={handleTimelineTouchCancel}
                        className="relative z-20 cursor-crosshair no-hover:select-none no-hover:[-webkit-touch-callout:none]"
                    >
                        {/* Before the hours, so tasks paint over the events. */}
                        {timedEventBlocks.map(({ event, start, end, startMinutes, endMinutes, col, totalCols }) => {
                            const color = eventColor(event);
                            const height = Math.max(MIN_EVENT_BLOCK_HEIGHT_REM, ((endMinutes - startMinutes) / 60) * DAY_VIEW_ROW_HEIGHT_REM);
                            const range = `${time(start)} - ${time(end)}`;
                            return (
                                <div
                                    key={event.id}
                                    {...chipActions(`${event.title}, ${range}`, () => openEditEventModal(event))}
                                    data-drag-ignore
                                    style={{
                                        top: `${(startMinutes / 60) * DAY_VIEW_ROW_HEIGHT_REM}rem`,
                                        height: `${height}rem`,
                                        left: `${(col / totalCols) * 100}%`,
                                        width: `calc(${100 / totalCols}% - 3px)`,
                                        borderColor: color,
                                        backgroundColor: `${color}1f`,
                                    }}
                                    className="absolute overflow-hidden rounded-[2px] border-l-4 px-2 py-0.5 cursor-pointer text-sm leading-5"
                                >
                                    <p className="font-semibold truncate">{event.title}</p>
                                    {height > 2.5 && <p className={`text-xs truncate ${QUIET}`}>{range}</p>}
                                </div>
                            );
                        })}
                        {DAY_VIEW_HOURS.map(hour => {
                            const key = `hour-${hour}`;
                            const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate(), hour);
                            return (
                                <div
                                    key={hour}
                                    onDragOver={(e) => handleDropZoneDragOver(e, key)}
                                    onDragLeave={() => handleDropZoneDragLeave(key)}
                                    onDrop={(e) => handleHourRowDrop(e, hour)}
                                    className={`group relative h-20 flex items-center gap-1 overflow-y-auto ${hiddenScroll} ${dragOverKey === key ? dropTarget : ""}`}
                                >
                                    <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                                        {(timedTasksByHour[hour] ?? []).map(task => taskChip(task, { check: true, showTime: true }))}
                                    </div>
                                    {addButton(date, onHover)}
                                </div>
                            );
                        })}
                        {dayDragCreate && (() => {
                            const from = Math.min(dayDragCreate.startMinutes, dayDragCreate.currentMinutes);
                            const to = Math.max(dayDragCreate.startMinutes, dayDragCreate.currentMinutes);
                            return (
                                <div
                                    style={{ top: `${(from / 60) * DAY_VIEW_ROW_HEIGHT_REM}rem`, height: `${Math.max(0.25, ((to - from) / 60) * DAY_VIEW_ROW_HEIGHT_REM)}rem` }}
                                    className="absolute inset-x-0 z-30 rounded-[2px] border-2 border-dashed border-current bg-mesa/8 dark:bg-papel/8 pointer-events-none flex justify-center"
                                >
                                    <span className="self-start px-1.5 text-xs font-semibold bg-papel dark:bg-mesa whitespace-nowrap">{formatMinutesOfDay(from)} - {formatMinutesOfDay(to)}</span>
                                </div>
                            );
                        })()}
                    </div>
                </div>
            </div>
        </>
    );

    const views: Record<typeof view, () => ReactNode> = { month, week, day };
    const labels = { day: t.day, week: t.week, month: t.month };
    // Next to what opened it, always inside the screen.
    const beside = (rect: DOMRect, width: number, height: number) => ({
        width,
        left: Math.min(Math.max(rect.left, 8), window.innerWidth - width - 8),
        ...(rect.bottom + height > window.innerHeight ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
    });

    return (
        <div className="flex-1 min-w-0 min-h-0 flex flex-col">
            <div className="shrink-0 flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-3">
                <h2 className="text-xl font-bold leading-8 mr-auto whitespace-nowrap">
                    <span className="sm:hidden">{shortTitle}</span>
                    <span className="hidden sm:inline">{title}</span>
                </h2>
                <div className="flex items-center">
                    <button type="button" onClick={handlePrev} title={t.prevPeriod} aria-label={t.prevPeriod} className={iconButton}><ChevronLeft size={20} /></button>
                    <button type="button" onClick={handleToday} className={outlineButton}>{t.today}</button>
                    <button type="button" onClick={handleNext} title={t.nextPeriod} aria-label={t.nextPeriod} className={iconButton}><ChevronRight size={20} /></button>
                    <button
                        ref={pickerButtonRef}
                        type="button"
                        onClick={() => setDatePickerOpen(open => !open)}
                        title={t.jumpToDate}
                        aria-label={t.jumpToDate}
                        aria-haspopup="dialog"
                        aria-expanded={datePickerOpen}
                        className={iconButton}
                    >
                        <CalendarDays size={18} />
                    </button>
                    {datePickerOpen && (
                        <DayPicker
                            selected={toIsoDate(currentDate)}
                            today={todayIso()}
                            onPick={(picked) => {
                                const date = parseIsoDate(picked);
                                if (date) handleJumpToDate(date);
                            }}
                            onClose={(reason) => {
                                setDatePickerOpen(false);
                                if (reason !== "outside") pickerButtonRef.current?.focus();
                            }}
                            anchorRef={pickerButtonRef}
                        />
                    )}
                </div>
                <div role="group" aria-label={t.calendarView} className="flex gap-3 pl-2">
                    {CALENDAR_VIEWS.map(value => (
                        <button
                            key={value}
                            type="button"
                            onClick={() => changeView(value)}
                            aria-pressed={view === value}
                            className={`min-h-11 md:min-h-9 px-0.5 text-sm font-semibold border-b-2 transition-colors ${
                                view === value ? "border-current" : `border-transparent ${QUIET} hover:text-mesa dark:hover:text-papel`
                            }`}
                        >
                            {labels[value]}
                        </button>
                    ))}
                </div>
            </div>

            <div
                tabIndex={0}
                role="group"
                aria-label={title}
                onTouchStart={handleGridTouchStart}
                onTouchEnd={handleGridTouchEnd}
                onTouchCancel={handleGridTouchCancel}
                onKeyDown={handleGridKeyDown}
                className={`rc-row @container flex-1 min-h-0 flex flex-col overflow-hidden border-t ${RULE}`}
            >
                <div
                    key={`${view}-${currentDate.getTime()}`}
                    className={`flex-1 min-h-0 flex flex-col ${
                        transitionVariant === "next" ? "animate-slide-in-right" : transitionVariant === "prev" ? "animate-slide-in-left" : "rc-appear"
                    }`}
                >
                    {views[view]()}
                </div>
            </div>

            {morePopover && createPortal(
                <div style={beside(morePopover.rect, 240, 260)} className={`fixed z-[90] p-2 flex flex-col gap-1 pointer-events-none ${floating}`}>
                    {morePopover.tasks.map(task => (
                        <p key={task.id} className={`${chip} px-1.5 py-1 ${task.completed ? `${QUIET} line-through` : `${getSubjectColor(task.subjectId).bg} ${getSubjectColor(task.subjectId).text} font-semibold`}`}>
                            <span className="truncate min-w-0">{task.title}</span>
                        </p>
                    ))}
                </div>,
                document.body
            )}

            {addChooser && createPortal(
                <>
                    <div className="fixed inset-0 z-[89]" onClick={() => setAddChooser(null)} />
                    <div
                        role="menu"
                        aria-label={t.add}
                        onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setAddChooser(null); } }}
                        style={beside(addChooser.rect, 160, 110)}
                        className={`fixed z-[90] p-1 flex flex-col ${floating}`}
                    >
                        {([
                            [t.addTaskOption, ListTodo, openCreateModal],
                            [t.addEventOption, CalendarRange, openCreateEventModal],
                        ] as const).filter((_, i) => i === 1 || subjects.length > 0).map(([label, Icon, open], i) => (
                            <button
                                key={label}
                                type="button"
                                role="menuitem"
                                autoFocus={i === 0}
                                onClick={() => { setAddChooser(null); open(addChooser.date); }}
                                className="flex items-center gap-2 min-h-11 md:min-h-9 px-2 rounded-[2px] text-sm font-semibold hover:bg-mesa/6 dark:hover:bg-papel/8"
                            >
                                <Icon size={16} /> {label}
                            </button>
                        ))}
                    </div>
                </>,
                document.body
            )}

            <CalendarDialogs calendar={calendar} />
        </div>
    );
});
