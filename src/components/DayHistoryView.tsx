import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AlertCircle, BookOpen, History, Lock, Repeat } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { useCheckboxStyle } from "../context/CheckboxStyleContext";
import { checkboxShapeClass } from "../utils/checkboxShapes";
import { CHECKBOX_ICON_COMPONENTS } from "../utils/checkboxIcons";
import { getPriorityColor } from "../utils/priorityColors";
import { getSubjectColor } from "../utils/subjectColors";
import { addDays, summarize, visibleSubjects } from "../utils/dayHistory";
// Read-only API only: this view must never import anything that changes data.
import { getDayHistory } from "../api/historyApi";
import type { DayHistory, SnapshotTask } from "../types";

// A past day is a final photo: how the task list ended that day. This view
// and SnapshotTaskRow render no control that changes anything (no inputs,
// no checkbox buttons, no edit/delete, no gestures); the only interactive
// element is "Back to today". Kept separate from TaskItem/SubjectSection on
// purpose, so read-only holds by construction instead of by passing no-op
// handlers into editable components.

const translations = {
    es: {
        liveBanner: "Así acabó tu día",
        reconstructedBanner: "Día reconstruido",
        readOnly: "Solo lectura",
        reconstructedNote: "Lo hemos rehecho a partir de tus datos porque entonces todavía no se guardaba el historial, así que puede no coincidir exactamente con cómo acabó el día.",
        backToToday: "Volver a hoy",
        summary: (completed: number, total: number) => `${completed} de ${total} completadas`,
        summaryOverdue: (n: number) => `${n} fuera de plazo`,
        overdueTitle: "Fuera de plazo",
        emptyDay: "Este día no tenías tareas",
        noSnapshot: "No hay historial de este día",
        emptySubject: "Sin tareas",
        loadError: "No se pudo cargar este día.",
        retry: "Reintentar",
        completed: "Completada",
        pending: "Pendiente",
        overdue: "Fuera de plazo",
        completedAt: "Completada a las",
        expiredOn: "Caducó el",
        noDeadline: "Sin fecha límite",
        routine: "Rutina",
        priorityLow: "Baja",
        priorityHigh: "Alta",
    },
    en: {
        liveBanner: "This is how your day ended",
        reconstructedBanner: "Reconstructed day",
        readOnly: "Read only",
        reconstructedNote: "We rebuilt it from your data because history wasn't being saved yet back then, so it may not match exactly how the day ended.",
        backToToday: "Back to today",
        summary: (completed: number, total: number) => `${completed} of ${total} completed`,
        summaryOverdue: (n: number) => `${n} overdue`,
        overdueTitle: "Overdue",
        emptyDay: "You had no tasks this day",
        noSnapshot: "There's no history for this day",
        emptySubject: "No tasks",
        loadError: "Couldn't load this day.",
        retry: "Retry",
        completed: "Completed",
        pending: "Pending",
        overdue: "Overdue",
        completedAt: "Completed at",
        expiredOn: "Expired on",
        noDeadline: "No deadline",
        routine: "Routine",
        priorityLow: "Low",
        priorityHigh: "High",
    },
};

type Translations = typeof translations["es"];

const SnapshotTaskRow = ({ task, t, locale }: { task: SnapshotTask; t: Translations; locale: string }) => {
    const { checkboxStyle, checkboxIcon } = useCheckboxStyle();
    const Glyph = CHECKBOX_ICON_COMPONENTS[checkboxIcon];
    const done = task.status === "COMPLETED";
    const overdue = task.status === "OVERDUE";
    const stateLabel = done ? t.completed : overdue ? t.overdue : t.pending;

    let detail: string;
    if (done && task.completedDate) {
        detail = `${t.completedAt} ${new Date(task.completedDate).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}`;
    } else if (task.deadline) {
        const formatted = new Date(task.deadline).toLocaleString(locale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
        detail = overdue ? `${t.expiredOn} ${formatted}` : formatted;
    } else {
        detail = t.noDeadline;
    }

    return (
        <li
            className={`flex items-center gap-3 p-3 rounded-xl border ${
                done
                    ? "bg-gray-50 dark:bg-gray-900/50 border-gray-100 dark:border-gray-800"
                    : overdue
                        ? "bg-red-50 dark:bg-red-950/30 border-red-100 dark:border-red-900/30"
                        : "bg-white dark:bg-gray-900 border-gray-100 dark:border-gray-800"
            }`}
        >
            {/* A picture of a checkbox, not a control. */}
            <span
                role="img"
                aria-label={stateLabel}
                className={`shrink-0 w-6 h-6 border-2 flex items-center justify-center ${checkboxShapeClass(checkboxStyle)} ${
                    done
                        ? "bg-red-500 border-red-500"
                        : overdue
                            ? "border-red-300 dark:border-red-500/50"
                            : "border-gray-300 dark:border-gray-600"
                }`}
            >
                {done && <Glyph size={12} color="white" aria-hidden="true" />}
            </span>

            <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium break-words ${
                    done ? "line-through text-gray-500 dark:text-gray-500" : overdue ? "text-red-900 dark:text-red-200" : "text-gray-800 dark:text-gray-100"
                }`}>
                    {task.title}
                    {task.description && (
                        <span className={`ml-2 font-normal ${done ? "text-gray-400 dark:text-gray-600" : overdue ? "text-red-700 dark:text-red-300" : "text-gray-500 dark:text-gray-400"}`}>
                            — {task.description}
                        </span>
                    )}
                </p>
                <p className={`text-xs mt-0.5 font-medium flex items-center gap-1.5 ${
                    done ? "text-gray-500 dark:text-gray-600" : overdue ? "text-red-500 dark:text-red-400" : "text-gray-500 dark:text-gray-400"
                }`}>
                    {task.recurring && (
                        <Repeat size={12} aria-label={t.routine} className="shrink-0" />
                    )}
                    <span>{detail}</span>
                </p>
            </div>

            {/* Same rule as today's list: MEDIUM is "no priority set". */}
            {!done && task.priority !== "MEDIUM" && (() => {
                const pc = getPriorityColor(task.priority);
                const label = task.priority === "HIGH" ? t.priorityHigh : t.priorityLow;
                return (
                    <span className={`shrink-0 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${pc.bg} ${pc.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${pc.dot}`} />
                        {label}
                    </span>
                );
            })()}
        </li>
    );
};

interface DayHistoryContentProps {
    day: DayHistory;
    onBackToToday: () => void;
}

// The photo itself, from an already-loaded snapshot.
export const DayHistoryContent = ({ day, onBackToToday }: DayHistoryContentProps) => {
    const { language } = useLanguage();
    const t = translations[language as keyof typeof translations];
    const locale = language === "es" ? "es-ES" : "en-US";

    const subjects = visibleSubjects(day);
    const summary = summarize(subjects);
    const reconstructed = day.source === "RECONSTRUCTED";

    const overdueBySubject = subjects
        .map(subject => ({ subject, tasks: subject.tasks.filter(task => task.status === "OVERDUE") }))
        .filter(group => group.tasks.length > 0);

    return (
        <div className="flex flex-col gap-6">
            {/* What this page is, and the way back. */}
            <div
                role="note"
                className={`flex flex-col gap-3 p-4 rounded-2xl border ${
                    reconstructed
                        ? "bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/70 dark:border-amber-900/40"
                        : "bg-gray-50 dark:bg-gray-800/40 border-gray-200 dark:border-gray-800"
                }`}
            >
                <div className="flex items-center justify-between gap-3">
                    <p className={`flex items-center gap-2 text-sm font-semibold min-w-0 ${reconstructed ? "text-amber-800 dark:text-amber-300" : "text-gray-700 dark:text-gray-200"}`}>
                        {reconstructed ? <History size={16} className="shrink-0" /> : <BookOpen size={16} className="shrink-0" />}
                        <span className="truncate min-w-0">{reconstructed ? t.reconstructedBanner : t.liveBanner}</span>
                        <span className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-gray-500 dark:text-gray-400">
                            · <Lock size={12} /> {t.readOnly}
                        </span>
                    </p>
                    <button
                        type="button"
                        onClick={onBackToToday}
                        className="shrink-0 px-3 py-1.5 text-sm font-semibold text-red-600 dark:text-red-400 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl active:scale-95 transition-all duration-200"
                    >
                        {t.backToToday}
                    </button>
                </div>
                {reconstructed && (
                    <p className="text-xs text-amber-800/80 dark:text-amber-300/80 leading-relaxed">{t.reconstructedNote}</p>
                )}
            </div>

            {summary.total === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-10">{t.emptyDay}</p>
            ) : (
                <>
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                        {t.summary(summary.completed, summary.total)}
                        {summary.overdue > 0 && (
                            <span className="text-red-600 dark:text-red-400"> · {t.summaryOverdue(summary.overdue)}</span>
                        )}
                    </p>

                    {overdueBySubject.length > 0 && (
                        <section aria-label={t.overdueTitle}>
                            <h2 className="flex items-center gap-2 text-lg font-bold text-gray-800 dark:text-gray-100 mb-4">
                                <AlertCircle size={20} className="text-red-500 dark:text-red-400" />
                                {t.overdueTitle}
                                <span className="bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-bold px-2.5 py-0.5 rounded-full">
                                    {summary.overdue}
                                </span>
                            </h2>
                            <div className="flex flex-col gap-5">
                                {overdueBySubject.map(({ subject, tasks }) => (
                                    <div key={`overdue-${subject.id}`}>
                                        <h3 className="text-md font-semibold text-red-600 dark:text-red-400 mb-3 border-b border-red-100 dark:border-red-900/30 pb-2">
                                            {subject.name}
                                        </h3>
                                        <ul className="flex flex-col gap-2">
                                            {tasks.map(task => <SnapshotTaskRow key={task.id} task={task} t={t} locale={locale} />)}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    <div className="flex flex-col gap-8">
                        {subjects.map(subject => {
                            const tasks = subject.tasks.filter(task => task.status !== "OVERDUE");
                            // A subject whose only tasks were overdue is already
                            // shown in the section above.
                            if (tasks.length === 0 && subject.tasks.length > 0) return null;
                            return (
                                <section key={subject.id} aria-label={subject.name}>
                                    <h2 className="flex items-center gap-2 text-lg font-bold text-gray-800 dark:text-gray-100 mb-3 pb-2 border-b border-gray-100 dark:border-gray-800">
                                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${getSubjectColor(subject.id).dot}`} aria-hidden="true" />
                                        <span className="truncate min-w-0">{subject.name}</span>
                                    </h2>
                                    {tasks.length === 0 ? (
                                        <p className="text-sm text-gray-400 dark:text-gray-600">{t.emptySubject}</p>
                                    ) : (
                                        <ul className="flex flex-col gap-2">
                                            {tasks.map(task => <SnapshotTaskRow key={task.id} task={task} t={t} locale={locale} />)}
                                        </ul>
                                    )}
                                </section>
                            );
                        })}
                    </div>
                </>
            )}
        </div>
    );
};

type LoadResult =
    | { date: string; status: "ready"; day: DayHistory }
    | { date: string; status: "missing" }
    | { date: string; status: "error" };

interface DayHistoryViewProps {
    date: string; // "YYYY-MM-DD", a past day
    // Oldest day with history: the previous day is prefetched while it's
    // still in range, so flipping back feels instant.
    firstDate?: string | null;
    onBackToToday: () => void;
}

const prefersReducedMotion = () =>
    typeof window !== "undefined" && typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const DayHistoryView = ({ date, firstDate, onBackToToday }: DayHistoryViewProps) => {
    const { language } = useLanguage();
    const t = translations[language as keyof typeof translations];
    const [result, setResult] = useState<LoadResult | null>(null);
    const [retryTick, setRetryTick] = useState(0);

    useEffect(() => {
        let cancelled = false;
        // State is only set once the request settles (react-hooks lint rules).
        getDayHistory(date)
            .then(day => {
                if (cancelled) return;
                setResult(day ? { date, status: "ready", day } : { date, status: "missing" });
            })
            .catch(() => {
                if (!cancelled) setResult({ date, status: "error" });
            });

        const previous = addDays(date, -1);
        if (firstDate && previous >= firstDate) {
            getDayHistory(previous).catch(() => {});
        }
        return () => { cancelled = true; };
    }, [date, firstDate, retryTick]);

    // Page-turn: older days slide in from the left, newer ones from the
    // right, like turning a planner's pages. Web Animations API, so no state
    // and no extra CSS; skipped under prefers-reduced-motion.
    const pageRef = useRef<HTMLDivElement | null>(null);
    const lastDateRef = useRef<string | null>(null);
    useLayoutEffect(() => {
        const previous = lastDateRef.current;
        lastDateRef.current = date;
        const element = pageRef.current;
        if (!element || typeof element.animate !== "function" || prefersReducedMotion()) return;
        // First mount comes from today, so it's a step back too.
        const fromLeft = previous === null || date < previous;
        element.animate(
            [
                { transform: `translateX(${fromLeft ? -24 : 24}px)`, opacity: 0 },
                { transform: "translateX(0)", opacity: 1 },
            ],
            { duration: 220, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
        );
    }, [date]);

    const current = result?.date === date ? result : null;

    return (
        <div ref={pageRef}>
            {current === null ? (
                // Skeleton shaped like the list.
                <div className="flex flex-col gap-4 animate-pulse" aria-busy="true">
                    <div className="h-14 rounded-2xl bg-gray-100 dark:bg-gray-800" />
                    <div className="h-4 w-40 rounded bg-gray-100 dark:bg-gray-800" />
                    {[0, 1].map(i => (
                        <div key={i} className="flex flex-col gap-2 mt-2">
                            <div className="h-5 w-32 rounded bg-gray-100 dark:bg-gray-800" />
                            <div className="h-12 rounded-xl bg-gray-100 dark:bg-gray-800" />
                            <div className="h-12 rounded-xl bg-gray-100 dark:bg-gray-800" />
                        </div>
                    ))}
                </div>
            ) : current.status === "ready" ? (
                <DayHistoryContent day={current.day} onBackToToday={onBackToToday} />
            ) : (
                <div className="flex flex-col items-center gap-3 text-center py-12">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        {current.status === "missing" ? t.noSnapshot : t.loadError}
                    </p>
                    <div className="flex items-center gap-2">
                        {current.status === "error" && (
                            <button
                                type="button"
                                onClick={() => { setResult(null); setRetryTick(n => n + 1); }}
                                className="px-3 py-1.5 text-sm font-semibold text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-xl active:scale-95 transition-all"
                            >
                                {t.retry}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onBackToToday}
                            className="px-3 py-1.5 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl active:scale-95 transition-all"
                        >
                            {t.backToToday}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
