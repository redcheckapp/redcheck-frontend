import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { addDays, addMonths, monthGrid, parseIsoDate } from "../utils/dayHistory";

// Monday first in both languages, like AgendaView.
const WEEK_STARTS_ON = 1;
const WIDTH_PX = 288;
const GAP_PX = 8;
const MARGIN_PX = 8;

export type DayPickerCloseReason = "escape" | "outside" | "pick";

interface DayPickerProps {
    // The day shown when it opens, "YYYY-MM-DD".
    selected: string;
    // Marked in the grid, and where the "Today" button goes.
    today: string;
    // Oldest and newest days that can be picked. Left out, there's no
    // limit that way (the agenda); the day history passes both.
    min?: string;
    max?: string;
    onPick: (day: string) => void;
    onClose: (reason: DayPickerCloseReason) => void;
    // The button it hangs from: placed against it, and clicks on it don't
    // count as "outside" (the button toggles it itself).
    anchorRef: RefObject<HTMLElement | null>;
}

const translations = {
    es: { label: "Ir a una fecha", previousMonth: "Mes anterior", nextMonth: "Mes siguiente", today: "Hoy" },
    en: { label: "Go to a date", previousMonth: "Previous month", nextMonth: "Next month", today: "Today" },
};

const clamp = (day: string, min?: string, max?: string) =>
    min !== undefined && day < min ? min : max !== undefined && day > max ? max : day;
const inRange = (day: string, min?: string, max?: string) =>
    (min === undefined || day >= min) && (max === undefined || day <= max);
const monthKey = (day: string) => day.slice(0, 7);

// A month calendar in a popover, drawn by the app instead of the browser's
// native picker, which can't be styled and is sometimes placed off screen.
// Rendered in a portal with fixed positioning so the tasks panel's scroll
// never clips it, and always placed inside the viewport: under the button,
// right-aligned so it grows toward the panel, or above when there's no room.
export const DayPicker = ({ selected, today, min, max, onPick, onClose, anchorRef }: DayPickerProps) => {
    const { language } = useLanguage();
    const t = translations[language as keyof typeof translations];
    const locale = language === "es" ? "es-ES" : "en-US";

    const [focusDay, setFocusDay] = useState(() => clamp(selected, min, max));
    const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
    const popoverRef = useRef<HTMLDivElement | null>(null);
    const gridRef = useRef<HTMLDivElement | null>(null);

    // Placement, again on resize and on any scroll (the panel scrolls).
    useLayoutEffect(() => {
        const place = () => {
            const anchor = anchorRef.current?.getBoundingClientRect();
            const popover = popoverRef.current;
            if (!anchor || !popover) return;
            const width = Math.min(WIDTH_PX, window.innerWidth - 2 * MARGIN_PX);
            const height = popover.offsetHeight;
            const left = Math.max(MARGIN_PX, Math.min(anchor.right - width, window.innerWidth - width - MARGIN_PX));
            const below = anchor.bottom + GAP_PX;
            const fitsBelow = below + height <= window.innerHeight - MARGIN_PX;
            const above = anchor.top - GAP_PX - height;
            const top = fitsBelow || above < MARGIN_PX ? Math.max(MARGIN_PX, Math.min(below, window.innerHeight - height - MARGIN_PX)) : above;
            setPosition({ top, left });
        };
        place();
        window.addEventListener("resize", place);
        window.addEventListener("scroll", place, true);
        return () => {
            window.removeEventListener("resize", place);
            window.removeEventListener("scroll", place, true);
        };
    }, [anchorRef]);

    // Click outside closes it; the anchor button handles its own clicks.
    useEffect(() => {
        const handlePointerDown = (e: PointerEvent | MouseEvent) => {
            const target = e.target as Node | null;
            if (!target) return;
            if (popoverRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
            onClose("outside");
        };
        document.addEventListener("mousedown", handlePointerDown);
        return () => document.removeEventListener("mousedown", handlePointerDown);
    }, [anchorRef, onClose]);

    // Roving focus: the focused day's button always holds the keyboard
    // while the grid has it (and on open).
    const gridHasFocus = useRef(true);
    useEffect(() => {
        if (!gridHasFocus.current) return;
        gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)?.focus();
    }, [focusDay]);

    const pick = (day: string) => {
        if (!inRange(day, min, max)) return;
        onPick(day);
        onClose("pick");
    };

    const moveFocus = (day: string) => {
        gridHasFocus.current = true;
        setFocusDay(clamp(day, min, max));
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onClose("escape");
            return;
        }
        const target = e.target as HTMLElement;
        if (!target.dataset.day) return;
        const steps: Record<string, () => string> = {
            ArrowLeft: () => addDays(focusDay, -1),
            ArrowRight: () => addDays(focusDay, 1),
            ArrowUp: () => addDays(focusDay, -7),
            ArrowDown: () => addDays(focusDay, 7),
            PageUp: () => addMonths(focusDay, -1),
            PageDown: () => addMonths(focusDay, 1),
            Home: () => today,
        };
        const step = steps[e.key];
        if (!step) return;
        e.preventDefault();
        e.stopPropagation();
        moveFocus(step());
    };

    const shown = parseIsoDate(focusDay) ?? new Date();
    const weeks = monthGrid(shown.getFullYear(), shown.getMonth(), WEEK_STARTS_ON);
    const monthTitle = shown.toLocaleDateString(locale, { month: "long", year: "numeric" });
    const canGoBack = min === undefined || monthKey(focusDay) > monthKey(min);
    const canGoForward = max === undefined || monthKey(focusDay) < monthKey(max);
    const weekdayNames = weeks[0].map(day => (parseIsoDate(day) ?? new Date()).toLocaleDateString(locale, { weekday: "narrow" }));

    const flipMonth = (months: number) => {
        // The header buttons keep their own focus; only the day changes.
        gridHasFocus.current = false;
        setFocusDay(clamp(addMonths(focusDay, months), min, max));
    };

    const navButton = "flex items-center justify-center w-8 h-8 rounded-xl text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-95 transition-all duration-200 disabled:opacity-30 disabled:pointer-events-none";

    return createPortal(
        <div
            ref={popoverRef}
            role="dialog"
            aria-label={t.label}
            onKeyDown={handleKeyDown}
            style={{ top: position?.top ?? 0, left: position?.left ?? 0, width: `min(${WIDTH_PX}px, calc(100vw - ${2 * MARGIN_PX}px))`, visibility: position ? "visible" : "hidden" }}
            className="fixed z-[60] p-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-xl animate-soft-fade"
        >
            <div className="flex items-center justify-between mb-2">
                <button type="button" onClick={() => flipMonth(-1)} disabled={!canGoBack} aria-label={t.previousMonth} title={t.previousMonth} className={navButton}>
                    <ChevronLeft size={18} strokeWidth={2.5} />
                </button>
                <p className="text-sm font-bold text-gray-800 dark:text-gray-100 capitalize" aria-live="polite">{monthTitle}</p>
                <button type="button" onClick={() => flipMonth(1)} disabled={!canGoForward} aria-label={t.nextMonth} title={t.nextMonth} className={navButton}>
                    <ChevronRight size={18} strokeWidth={2.5} />
                </button>
            </div>

            <div ref={gridRef} role="grid" aria-label={monthTitle}>
                <div role="row" className="grid grid-cols-7 mb-1">
                    {weekdayNames.map((name, i) => (
                        <span key={i} role="columnheader" className="text-center text-[11px] font-semibold uppercase text-gray-400 dark:text-gray-500 py-1">
                            {name}
                        </span>
                    ))}
                </div>
                {weeks.map(week => (
                    <div key={week[0]} role="row" className="grid grid-cols-7 gap-0.5">
                        {week.map(day => {
                            const date = parseIsoDate(day) ?? new Date();
                            // Padding days from the next or previous month: shown faded, not picked.
                            if (monthKey(day) !== monthKey(focusDay)) {
                                return (
                                    <span key={day} role="gridcell" aria-hidden="true" className="flex items-center justify-center h-9 text-xs text-gray-300 dark:text-gray-700">
                                        {date.getDate()}
                                    </span>
                                );
                            }
                            const disabled = !inRange(day, min, max);
                            const isSelected = day === selected;
                            const isToday = day === today;
                            return (
                                <span key={day} role="gridcell" aria-selected={isSelected}>
                                    <button
                                        type="button"
                                        data-day={day}
                                        tabIndex={day === focusDay ? 0 : -1}
                                        disabled={disabled}
                                        onClick={() => pick(day)}
                                        aria-label={date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                                        aria-current={isToday ? "date" : undefined}
                                        className={`w-full h-9 flex items-center justify-center rounded-xl text-sm transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400 ${
                                            isSelected
                                                ? "bg-red-500 text-white font-bold hover:bg-red-600"
                                                : isToday
                                                    ? "ring-1 ring-inset ring-red-400 dark:ring-red-500/70 text-red-600 dark:text-red-400 font-semibold hover:bg-red-50 dark:hover:bg-red-900/20"
                                                    : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
                                        } disabled:text-gray-300 dark:disabled:text-gray-700 disabled:hover:bg-transparent disabled:cursor-default`}
                                    >
                                        {date.getDate()}
                                    </button>
                                </span>
                            );
                        })}
                    </div>
                ))}
            </div>

            <div className="flex justify-end mt-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                <button
                    type="button"
                    onClick={() => pick(today)}
                    disabled={selected === today || !inRange(today, min, max)}
                    className="px-2.5 py-1 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg active:scale-95 transition-all duration-200 disabled:opacity-40 disabled:pointer-events-none"
                >
                    {t.today}
                </button>
            </div>
        </div>,
        document.body
    );
};
