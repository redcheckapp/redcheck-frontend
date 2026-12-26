import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { CalendarDays, ChartNoAxesColumn, ListChecks, Menu, RefreshCw } from "lucide-react";
import { DashboardDialogs } from "../components/DashboardDialogs";
import { DayHistoryView } from "../components/DayHistoryView";
import { DayNavigator } from "../components/DayNavigator";
import type { Dashboard, MobileView } from "../hooks/useDashboard";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useNewUiClass } from "../hooks/useNewUiClass";
import { DayDone } from "./DayDone";
import { Margin } from "./Margin";
import { NotebookCalendar } from "./NotebookCalendar";
import { NotebookIndex } from "./NotebookIndex";
import { SkeletonPage } from "./NotebookSkeleton";
import { OrderTabs, type ListOrder } from "./OrderTabs";
import { iconButton, NO_SCROLLBAR, outlineButton, QUIET, RULE, strongButton } from "./styles";
import { TaskList } from "./TaskList";
import { useText } from "./text";
import { useSteadyList } from "./useSteadyList";

const TrashView = lazy(() => import("../components/TrashView").then(m => ({ default: m.TrashView })));
const RoutinesView = lazy(() => import("../components/RoutinesView").then(m => ({ default: m.RoutinesView })));

const TABS: { view: MobileView; label: "tasks" | "calendar" | "progress"; icon: typeof ListChecks }[] = [
    { view: "tasks", label: "tasks", icon: ListChecks },
    { view: "agenda", label: "calendar", icon: CalendarDays },
    { view: "performance", label: "progress", icon: ChartNoAxesColumn },
];

// Cuaderno. Planning has the calendar and every task side by side, on purpose,
// because seeing both is what makes planning possible; Focus Mode takes the
// calendar away and leaves the tasks. Don't split them on desktop.
export const NotebookDashboard = ({ dashboard: d }: { dashboard: Dashboard }) => {
    useNewUiClass();
    const { t } = useText();
    const isPhone = useMediaQuery("(max-width: 767px)");
    const isWide = useMediaQuery("(min-width: 1280px)");
    const [order, setOrder] = useState<ListOrder>("subject");
    // The person's choice for each moment, or the default of each.
    const [indexChoice, setIndexChoice] = useState<{ planning?: boolean; focus?: boolean }>({});

    const moment = d.showCalendar ? "planning" : "focus";
    const roomy = isPhone || !d.showCalendar;
    const indexExpanded = indexChoice[moment] ?? (d.showCalendar && isWide);
    const hasPage = d.showTrash || d.showRoutines;
    const isCalendarVisible = isPhone ? d.mobileView === "agenda" : d.showCalendar;
    const isListVisible = !isPhone || d.mobileView === "tasks";

    const { loadTodaysPlan, tasksScrollRef } = d;
    useEffect(() => { loadTodaysPlan(); }, [loadTodaysPlan]);

    const sectionRef = useRef<HTMLElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const rememberPlace = useSteadyList(sectionRef, tasksScrollRef, contentRef, roomy);

    // Seen as soon as it is on screen, also when it arrives with it open.
    const planUnread = d.aiNotificationReady && order !== "plan";
    const changeOrder = (next: ListOrder) => {
        if (next === "plan" || order === "plan") d.setAiNotificationReady(false);
        if (next === "plan") d.exitSubjectSelectionMode();
        setOrder(next);
    };
    const showList = (next: ListOrder) => {
        d.setShowTrash(false);
        d.setShowRoutines(false);
        if (d.historyDate !== null) d.navigateToDay(null);
        d.setMobileView("tasks");
        changeOrder(next);
    };

    // The plan is an order of the list here and not a dialog.
    const paletteActions = d.paletteActions.map(action => {
        switch (action.id) {
            case "view-plan": return { ...action, onSelect: () => showList("plan") };
            case "add-subject": return { ...action, onSelect: () => { showList("subject"); action.onSelect(); } };
            case "toggle-focus-mode": return { ...action, label: d.showCalendar ? t.focusMode : t.backToPlanning };
            default: return action;
        }
    });

    if (d.loading) return <SkeletonPage />;
    if (d.error && !d.username) {
        return <div role="alert" className="h-dvh flex items-center justify-center p-6 text-lg font-semibold bg-papel text-mesa dark:bg-mesa dark:text-papel">{d.error}</div>;
    }

    const closePage = () => {
        d.setShowTrash(false);
        d.setShowRoutines(false);
        d.refreshData();
    };
    const dialogOpen = d.isSettingsOpen || d.paletteOpen || d.showFeedbackModal || d.showChangePasswordModal || d.showEditAliasModal
        || d.showNotesModal || d.showOnboarding || d.isConnectAiOpen;

    const navigator = (
        <DayNavigator
            currentDay={d.historyDate}
            today={d.todayDate}
            bounds={d.historyBounds}
            onNavigate={d.navigateToDay}
            keyboardEnabled={!dialogOpen && !hasPage}
            pickerOpen={d.historyPickerOpen}
            onPickerOpenChange={d.setHistoryPickerOpen}
            className="flex-1 min-w-0"
        />
    );

    return (
        <div className="rc-notebook h-dvh flex max-md:flex-col overflow-hidden bg-papel text-mesa dark:bg-mesa dark:text-papel">
            <DayDone trigger={d.celebrationTrigger} />
            <NotebookIndex
                dashboard={d}
                isPhone={isPhone}
                expanded={indexExpanded}
                onToggleExpanded={() => setIndexChoice(choice => ({ ...choice, [moment]: !indexExpanded }))}
                planUnread={planUnread}
                onShowPlan={() => showList("plan")}
            />

            {isPhone && (
                <header className={`shrink-0 flex items-center gap-1 px-2 pb-1 pt-[calc(0.25rem+env(safe-area-inset-top))] border-b ${RULE}`}>
                    <button type="button" onClick={() => d.setMobileSidebarOpen(true)} title={d.t.openMenu} aria-label={d.t.openMenu} className={`relative ${iconButton}`}>
                        <Menu size={20} />
                        {(d.feedbackReplies.length > 0 || planUnread) && <span aria-hidden="true" className="absolute top-2 right-2 w-2 h-2 rounded-full bg-boli" />}
                    </button>
                    {!hasPage && isListVisible
                        ? navigator
                        : <p className="text-base font-bold">{d.showTrash ? t.trash : d.showRoutines ? t.routines : d.mobileView === "agenda" ? t.calendar : t.progress}</p>}
                </header>
            )}

            {hasPage && (
                <main className="flex-1 min-w-0 min-h-0 p-2 md:p-4">
                    <Suspense fallback={null}>
                        {d.showTrash ? <TrashView onClose={closePage} /> : <RoutinesView subjects={d.subjects} onClose={closePage} />}
                    </Suspense>
                </main>
            )}

            {/* Hidden and not removed behind Trash, Routines, Focus Mode and the
                tabs, so the calendar keeps its view and the list its place. */}
            <main hidden={hasPage} className="relative flex-1 min-w-0 min-h-0 flex overflow-hidden">
                <section hidden={!isCalendarVisible} aria-label={t.calendar} className="flex-1 min-w-0 flex rc-appear">
                    <NotebookCalendar
                        subjects={d.subjects}
                        onCreateTask={d.handleCalendarCreateTask}
                        onUpdateTask={d.handleCalendarUpdateTask}
                        onDeleteTask={d.handleCalendarDeleteTask}
                        onToggleTask={d.handleToggleTask}
                        showTasks={d.showTasksInCalendar}
                        heatmapEnabled={d.heatmapEnabled}
                    />
                </section>

                <section
                    ref={sectionRef}
                    hidden={!isListVisible}
                    aria-label={t.tasks}
                    className={`relative z-10 min-w-0 flex flex-col bg-papel dark:bg-mesa ${
                        roomy ? "flex-1" : `shrink-0 w-80 lg:w-[360px] xl:w-[420px] border-l ${RULE}`
                    }`}
                >
                    {!isPhone && (
                        <div className={`shrink-0 w-full mx-auto flex items-center gap-2 py-3 ${roomy ? "max-w-[808px] px-6" : "px-4 max-lg:flex-col-reverse max-lg:items-stretch"}`}>
                            {navigator}
                            <button type="button" onClick={() => d.setShowCalendar(!d.showCalendar)} className={d.showCalendar ? strongButton : outlineButton}>
                                {d.showCalendar ? t.focusMode : t.backToPlanning}
                            </button>
                        </div>
                    )}

                    <div
                        ref={tasksScrollRef}
                        onScroll={rememberPlace}
                        onTouchStart={d.handleTasksPanelTouchStart}
                        onTouchMove={d.handleTasksPanelTouchMove}
                        onTouchEnd={d.handleTasksPanelTouchEnd}
                        onTouchCancel={d.handleTasksPanelTouchEnd}
                        className={`relative flex-1 min-h-0 overflow-y-auto overscroll-y-contain ${NO_SCROLLBAR}`}
                    >
                        <div
                            aria-hidden="true"
                            style={d.isPulling ? { height: d.pullDistance, transitionDuration: "0ms" } : undefined}
                            className={`md:hidden flex items-center justify-center overflow-hidden transition-[height] duration-300 ${d.isPulling ? "" : d.isRefreshingTasks ? "h-14" : "h-0"}`}
                        >
                            <RefreshCw
                                size={20}
                                className={d.isRefreshingTasks ? "animate-spin" : ""}
                                style={d.isRefreshingTasks ? undefined : { transform: `rotate(${Math.min(1, d.pullDistance / d.pullCommitPx) * 360}deg)` }}
                            />
                        </div>

                        <div ref={contentRef} className={`mx-auto pb-24 ${roomy ? "max-w-[808px] px-4 md:px-6" : "px-4"}`}>
                            {roomy && (
                                <h1 className="pt-4 pb-3 font-display font-semibold break-words leading-[1.15] text-[calc(2rem*var(--rc-font-scale,1))] md:text-[calc(2.5rem*var(--rc-font-scale,1))]">
                                    {d.getGreeting(d.alias)}
                                </h1>
                            )}
                            {d.historyDate !== null ? (
                                <DayHistoryView date={d.historyDate} firstDate={d.historyBounds?.firstDate} onBackToToday={() => d.navigateToDay(null)} />
                            ) : (
                                <>
                                    <div className="pb-3">
                                        <OrderTabs order={order} onChange={changeOrder} planUnread={planUnread} />
                                    </div>
                                    <TaskList dashboard={d} order={order} roomy={roomy} />
                                </>
                            )}
                        </div>
                    </div>
                </section>

                {isPhone
                    ? d.mobileView === "performance" && <section aria-label={t.progress} className={`flex-1 min-w-0 overflow-y-auto ${NO_SCROLLBAR} p-4`}><Margin dashboard={d} /></section>
                    : !d.showCalendar && isWide && <aside aria-label={t.progress} className={`w-[280px] shrink-0 overflow-y-auto ${NO_SCROLLBAR} px-6 py-16 border-l ${RULE}`}><Margin dashboard={d} /></aside>}
            </main>

            {isPhone && (
                <div role="group" aria-label={t.index} className={`shrink-0 grid grid-cols-3 border-t ${RULE} pb-[env(safe-area-inset-bottom)]`}>
                    {TABS.map(({ view, label, icon: Icon }) => {
                        const isCurrent = !hasPage && d.mobileView === view;
                        return (
                            <button
                                key={view}
                                type="button"
                                aria-pressed={isCurrent}
                                onClick={() => { if (hasPage) closePage(); d.setMobileView(view); }}
                                className={`h-14 flex flex-col items-center justify-center gap-0.5 text-xs border-t-2 ${isCurrent ? "font-bold border-current" : `border-transparent ${QUIET}`}`}
                            >
                                <Icon size={20} /> {t[label]}
                            </button>
                        );
                    })}
                </div>
            )}

            <DashboardDialogs dashboard={d} paletteActions={paletteActions} />
        </div>
    );
};
