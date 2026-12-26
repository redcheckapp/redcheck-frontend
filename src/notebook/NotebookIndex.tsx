import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Check, ChevronsLeft, ChevronsRight, ListChecks, LogOut, NotebookPen, Plug, Repeat, Settings, Trash2, X, type LucideIcon } from "lucide-react";
import { markNotificationRead } from "../api/notificationApi";
import type { Dashboard } from "../hooks/useDashboard";
import { floating, iconButton, QUIET, RULE } from "./styles";
import { useText } from "./text";
import { DRAWER_WIDTH, useDrawerSwipe } from "./useDrawerSwipe";

interface NotebookIndexProps {
    dashboard: Dashboard;
    isPhone: boolean;
    expanded: boolean;
    onToggleExpanded: () => void;
    // A plan nobody has opened yet.
    planUnread: boolean;
    onShowPlan: () => void;
}

const Notifications = ({ dashboard: d, planUnread, onShowPlan }: Pick<NotebookIndexProps, "dashboard" | "planUnread" | "onShowPlan">) => {
    const { t, locale } = useText();
    const [isOpen, setIsOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const hasUnread = planUnread || d.feedbackReplies.length > 0;

    useEffect(() => {
        if (!isOpen) return;
        const onMouseDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setIsOpen(false); };
        const onKeyDown = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") setIsOpen(false); };
        document.addEventListener("mousedown", onMouseDown);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("mousedown", onMouseDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [isOpen]);

    const markRead = (ids: number[]) => {
        ids.forEach(id => markNotificationRead(id).catch(() => {}));
        d.setFeedbackReplies(replies => replies.filter(reply => !ids.includes(reply.id)));
    };
    const item = `w-full text-left px-3 py-2 min-h-11 text-sm border-t ${RULE} hover:bg-mesa/6 dark:hover:bg-papel/8`;

    return (
        <div ref={ref} className="relative">
            <button type="button" onClick={() => setIsOpen(open => !open)} aria-expanded={isOpen} title={t.notifications} aria-label={t.notifications} className={`relative ${iconButton}`}>
                <Bell size={18} />
                {hasUnread && <span aria-hidden="true" className="absolute top-1 right-1 w-2 h-2 rounded-full bg-boli" />}
            </button>
            {isOpen && (
                <div className={`absolute top-full mt-1 z-50 w-64 max-h-80 overflow-y-auto max-md:right-0 md:left-0 ${floating}`}>
                    <p className="px-3 py-2 text-sm font-bold">{t.notifications}</p>
                    {planUnread && (
                        <button type="button" onClick={() => { onShowPlan(); setIsOpen(false); }} className={`${item} font-semibold`}>{t.planReady}</button>
                    )}
                    {d.feedbackReplies.map(reply => (
                        <button key={reply.id} type="button" onClick={() => markRead([reply.id])} className={item}>
                            <span className="block font-semibold">{t.feedbackReply}</span>
                            <span className="block break-words">{reply.message}</span>
                            <span className={`block text-xs ${QUIET}`}>{new Date(reply.creationDate).toLocaleDateString(locale, { day: "numeric", month: "short" })}</span>
                        </button>
                    ))}
                    {hasUnread
                        ? (
                            <button
                                type="button"
                                onClick={() => { d.setAiNotificationReady(false); markRead(d.feedbackReplies.map(reply => reply.id)); setIsOpen(false); }}
                                className={`${item} ${QUIET}`}
                            >
                                {t.markRead}
                            </button>
                        )
                        : <p className={`px-3 py-3 text-sm border-t ${RULE} ${QUIET}`}>{t.noNotifications}</p>}
                </div>
            )}
        </div>
    );
};

// Only navigation. A column on desktop and a drawer on phones.
export const NotebookIndex = ({ dashboard: d, isPhone, expanded, onToggleExpanded, planUnread, onShowPlan }: NotebookIndexProps) => {
    const { t } = useText();
    const navigate = useNavigate();
    const isOpen = d.mobileSidebarOpen;
    const close = () => d.setMobileSidebarOpen(false);
    const { offset, handlers } = useDrawerSwipe(isOpen, () => d.setMobileSidebarOpen(true), close);
    const showLabels = isPhone || expanded;

    const goToday = () => {
        if (d.showTrash || d.showRoutines) d.refreshData();
        d.setShowTrash(false);
        d.setShowRoutines(false);
        if (d.historyDate !== null) d.navigateToDay(null);
        d.setMobileView("tasks");
    };
    const togglePage = (page: "trash" | "routines") => {
        const wasOpen = page === "trash" ? d.showTrash : d.showRoutines;
        d.setShowTrash(page === "trash" && !wasOpen);
        d.setShowRoutines(page === "routines" && !wasOpen);
        // Something may have been restored or changed there.
        if (wasOpen) d.refreshData();
    };
    const logout = () => {
        localStorage.removeItem("token");
        sessionStorage.removeItem("focusTipDismissed");
        navigate("/login");
    };

    const entry = (Icon: LucideIcon, label: string, onClick: () => void, isCurrent = false) => (
        <li key={label}>
            <button
                type="button"
                onClick={() => { onClick(); close(); }}
                title={showLabels ? undefined : label}
                aria-label={label}
                aria-current={isCurrent ? "page" : undefined}
                className={`w-full flex items-center gap-3 h-11 md:h-9 px-2.5 rounded-[3px] text-sm whitespace-nowrap transition-colors ${
                    isCurrent ? "font-bold bg-mesa/8 dark:bg-papel/10" : `${QUIET} hover:text-mesa dark:hover:text-papel hover:bg-mesa/6 dark:hover:bg-papel/8`
                }`}
            >
                <Icon size={18} className="shrink-0" />
                {showLabels && <span className="truncate min-w-0">{label}</span>}
            </button>
        </li>
    );

    const content = (
        <>
            <div className={`flex items-center pb-4 ${showLabels ? "justify-between" : "flex-col gap-2"}`}>
                {/* The logo keeps its size whatever the font size, or it wouldn't fit beside the bell. */}
                <button
                    type="button"
                    onClick={() => { goToday(); close(); }}
                    title={t.goToday}
                    aria-label={`RedCheck, ${t.goToday}`}
                    className={`flex items-center gap-2 rounded-[3px] ${isPhone ? "h-11 mr-auto" : "h-9"}`}
                >
                    <span className="shrink-0 w-8 h-8 rounded-[9px] flex items-center justify-center bg-boli text-papel">
                        <Check size={20} strokeWidth={4} aria-hidden="true" />
                    </span>
                    {showLabels && <span className={`font-extrabold tracking-tight leading-none ${isPhone ? "text-[22px]" : "text-[17px]"}`}>REDCHECK</span>}
                </button>
                <Notifications dashboard={d} planUnread={planUnread} onShowPlan={() => { onShowPlan(); close(); }} />
                {isPhone && <button type="button" onClick={close} title={t.closeMenu} aria-label={t.closeMenu} className={iconButton}><X size={20} /></button>}
            </div>
            <ul className="flex flex-col gap-0.5">
                {entry(ListChecks, t.today, goToday, !d.showTrash && !d.showRoutines && d.historyDate === null)}
                {entry(Repeat, t.routines, () => togglePage("routines"), d.showRoutines)}
                {entry(NotebookPen, t.notes, () => d.setShowNotesModal(true))}
                {entry(Trash2, t.trash, () => togglePage("trash"), d.showTrash)}
            </ul>
            <ul className={`flex flex-col gap-0.5 mt-auto pt-3 border-t ${RULE}`}>
                {d.hasMcp && entry(Plug, t.connectAi, () => d.setIsConnectAiOpen(true))}
                {entry(Settings, t.settings, () => d.setIsSettingsOpen(true))}
                {entry(LogOut, t.logout, logout)}
                {!isPhone && entry(expanded ? ChevronsLeft : ChevronsRight, expanded ? t.hideLabels : t.showLabels, onToggleExpanded)}
            </ul>
        </>
    );

    if (!isPhone) {
        return (
            <nav aria-label={t.index} className={`relative z-30 shrink-0 flex flex-col px-3 py-4 border-r ${RULE} bg-tinte dark:bg-carpeta ${expanded ? "w-[200px]" : "w-16"}`}>
                {content}
            </nav>
        );
    }

    const openness = offset === null ? (isOpen ? 1 : 0) : 1 + offset / DRAWER_WIDTH;
    return (
        <>
            {openness > 0 && <div onClick={close} style={{ opacity: openness }} className="fixed inset-0 z-40 bg-mesa/48" />}
            {!isOpen && <div {...handlers} aria-hidden="true" className="fixed inset-y-0 left-0 z-40 w-5" />}
            <nav
                {...handlers}
                aria-label={t.index}
                inert={!isOpen}
                style={{ width: DRAWER_WIDTH, transform: `translateX(${(openness - 1) * 100}%)`, transitionDuration: offset === null ? undefined : "0ms" }}
                className="fixed inset-y-0 left-0 z-50 flex flex-col overflow-y-auto px-3 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] bg-papel dark:bg-carpeta transition-transform duration-300 ease-out"
            >
                {content}
            </nav>
        </>
    );
};
