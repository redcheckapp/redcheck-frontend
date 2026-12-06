import { useEffect, useRef, type RefObject } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import type { DayHistoryBounds } from "../types";
import { isHistoryShortcutTarget, nextDay, openDatePicker, parseIsoDate, previousDay } from "../utils/dayHistory";

interface DayNavigatorProps {
    // The day shown: null = today, otherwise a past "YYYY-MM-DD".
    currentDay: string | null;
    today: string;
    // undefined while loading; null or empty bounds = no history yet.
    bounds: DayHistoryBounds | null | undefined;
    onNavigate: (day: string | null) => void;
    // ←/→ and T, only while nothing else (a modal, the palette) has the
    // keyboard. Escape is handled by the dashboard's own Escape cascade.
    keyboardEnabled?: boolean;
    // Lets the command palette's "Go to date…" open the same picker.
    dateInputRef?: RefObject<HTMLInputElement | null>;
    className?: string;
}

const translations = {
    es: {
        today: "Hoy",
        previousDay: "Día anterior",
        nextDay: "Día siguiente",
        goToDate: "Ir a una fecha",
    },
    en: {
        today: "Today",
        previousDay: "Previous day",
        nextDay: "Next day",
        goToDate: "Go to a date",
    },
};

// The date header on top of the Tasks panel: ‹ date ›, like the top of a
// paper planner's page. Shown on today too, so going back is discoverable.
export const DayNavigator = ({
    currentDay, today, bounds, onNavigate, keyboardEnabled = false, dateInputRef, className = "",
}: DayNavigatorProps) => {
    const { language } = useLanguage();
    const t = translations[language as keyof typeof translations];
    const locale = language === "es" ? "es-ES" : "en-US";
    const ownInputRef = useRef<HTMLInputElement | null>(null);
    const inputRef = dateInputRef ?? ownInputRef;

    const prev = previousDay(currentDay, bounds);
    const next = nextDay(currentDay, bounds);
    const hasHistory = Boolean(bounds?.firstDate);

    // Kept in a ref so the keydown listener below always calls the latest
    // values without re-subscribing on every render.
    const latest = useRef({ prev, next, currentDay, onNavigate });
    useEffect(() => {
        latest.current = { prev, next, currentDay, onNavigate };
    });

    useEffect(() => {
        if (!keyboardEnabled) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (!isHistoryShortcutTarget(e)) return;
            const { prev: p, next: n, currentDay: day, onNavigate: go } = latest.current;
            if (e.key === "ArrowLeft" && p !== undefined) {
                e.preventDefault();
                go(p);
            } else if (e.key === "ArrowRight" && n !== undefined) {
                e.preventDefault();
                go(n);
            } else if ((e.key === "t" || e.key === "T") && day !== null) {
                e.preventDefault();
                go(null);
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [keyboardEnabled]);

    const shownDate = parseIsoDate(currentDay ?? today) ?? new Date();
    const sameYear = shownDate.getFullYear() === new Date().getFullYear();
    const dateLabel = shownDate.toLocaleDateString(locale, {
        weekday: "long", day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }),
    });

    const handlePick = (value: string) => {
        if (!value || !parseIsoDate(value)) return;
        if (value >= today) {
            onNavigate(null);
            return;
        }
        if (!bounds?.firstDate || !bounds.lastDate) return;
        // Clamped into the range with history rather than ignored.
        const clamped = value < bounds.firstDate ? bounds.firstDate : value > bounds.lastDate ? bounds.lastDate : value;
        onNavigate(clamped);
    };

    const arrowClass = "flex items-center justify-center w-9 h-9 rounded-xl text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-95 transition-all duration-200 disabled:opacity-30 disabled:pointer-events-none";

    return (
        <div className={`flex items-center gap-1 ${className}`}>
            <button
                type="button"
                onClick={() => prev !== undefined && onNavigate(prev)}
                disabled={prev === undefined}
                aria-label={t.previousDay}
                title={`${t.previousDay} (←)`}
                className={arrowClass}
            >
                <ChevronLeft size={20} strokeWidth={2.5} />
            </button>

            <div className="flex-1 min-w-0 text-center">
                <p className="text-sm font-bold text-gray-800 dark:text-gray-100 truncate capitalize" aria-live="polite">
                    {currentDay === null ? (
                        <>
                            {t.today}
                            <span className="font-medium text-gray-500 dark:text-gray-400"> · {dateLabel}</span>
                        </>
                    ) : dateLabel}
                </p>
            </div>

            <button
                type="button"
                onClick={() => next !== undefined && onNavigate(next)}
                disabled={next === undefined}
                aria-label={t.nextDay}
                title={`${t.nextDay} (→)`}
                className={arrowClass}
            >
                <ChevronRight size={20} strokeWidth={2.5} />
            </button>

            <div className="relative">
                <button
                    type="button"
                    onClick={() => openDatePicker(inputRef.current)}
                    disabled={!hasHistory}
                    aria-label={t.goToDate}
                    title={t.goToDate}
                    className={arrowClass}
                >
                    <CalendarDays size={18} strokeWidth={2.25} />
                </button>
                {/* Visually hidden; only its native picker is used. */}
                <input
                    ref={inputRef}
                    type="date"
                    tabIndex={-1}
                    aria-hidden="true"
                    min={bounds?.firstDate ?? undefined}
                    max={today}
                    value={currentDay ?? today}
                    onChange={(e) => handlePick(e.target.value)}
                    className="absolute inset-0 w-full h-full opacity-0 pointer-events-none"
                />
            </div>
        </div>
    );
};
