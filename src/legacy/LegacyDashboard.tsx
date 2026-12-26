import { Suspense, lazy, useId } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Coffee, Plus, Focus, LayoutGrid, Menu, Calendar, ListChecks, BarChart3, Eye, X, Search, CheckSquare, Trash2, Archive, ArrowUpDown, Clock3, Pencil, RefreshCw, StickyNote } from "lucide-react";
import type { Dashboard, MobileView } from "../hooks/useDashboard";
import { markNotificationRead } from "../api/notificationApi";
import { ArchivedSubjectsPopover } from "../components/ArchivedSubjectsPopover";
import { Confetti } from "../components/Confetti";
import { ConnectAiCard } from "../components/ConnectAiCard";
import { DayHistoryView } from "../components/DayHistoryView";
import { DayNavigator } from "../components/DayNavigator";
import { PageTransition } from "../components/PageTransition";
import { ProgressHeatmap } from "../components/ProgressHeatmap";
import { WelcomeIllustration } from "../components/illustrations/WelcomeIllustration";
import { AgendaView } from "./AgendaView";
import { DashboardSkeleton } from "./DashboardSkeleton";
import { OverdueSection } from "./OverdueSection";
import { Sidebar } from "./Sidebar";
import { SubjectSection } from "./SubjectSection";

// These are only needed after a deliberate user action (open settings, run
// SmartCheck, open the trash), so they're split out of the main dashboard chunk.
const SettingsModal = lazy(() => import("../components/SettingsModal").then(m => ({ default: m.SettingsModal })));
const SmartCheckModal = lazy(() => import("../components/SmartCheckModal"));
const TrashView = lazy(() => import("../components/TrashView").then(m => ({ default: m.TrashView })));
const RoutinesView = lazy(() => import("../components/RoutinesView").then(m => ({ default: m.RoutinesView })));
const CommandPalette = lazy(() => import("../components/CommandPalette").then(m => ({ default: m.CommandPalette })));
const OnboardingTour = lazy(() => import("../components/OnboardingTour").then(m => ({ default: m.OnboardingTour })));
const FeedbackModal = lazy(() => import("../components/FeedbackModal").then(m => ({ default: m.FeedbackModal })));
const ChangePasswordModal = lazy(() => import("../components/ChangePasswordModal").then(m => ({ default: m.ChangePasswordModal })));
const EditAliasModal = lazy(() => import("../components/EditAliasModal").then(m => ({ default: m.EditAliasModal })));
const NotesModal = lazy(() => import("../components/NotesModal").then(m => ({ default: m.NotesModal })));
const ConnectAiModal = lazy(() => import("../components/ConnectAiModal").then(m => ({ default: m.ConnectAiModal })));

const MOBILE_TAB_ORDER: MobileView[] = ["tasks", "agenda", "performance"];

// Only used to label the Ctrl/Cmd+K search hint. It doesn't need to be
// reactive, so it's read once at module scope instead of in a component.
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform ?? navigator.userAgent);

// The "Legacy" interface; only the markup, everything else comes from
// useDashboard. Frozen: bug and security fixes only (see CLAUDE.md).
export const LegacyDashboard = ({ dashboard }: { dashboard: Dashboard }) => {
    const navigate = useNavigate();
    // Label/field ids for the new-subject form below.
    const fieldId = useId();
    const {
        t,
        loading,
        error,
        subjects,
        filteredSubjects,
        displaySubjects,
        archivedSubjects,
        subjectStats,
        totalPending,
        totalPendingOverdue,
        celebrationTrigger,
        refreshData,
        getGreeting,
        username,
        alias,
        setAlias,
        userEmail,
        hasPassword,
        isAdmin,
        sidebarOpen,
        setSidebarOpen,
        mobileSidebarOpen,
        setMobileSidebarOpen,
        mobileView,
        setMobileView,
        showCalendar,
        setShowCalendar,
        showTrash,
        setShowTrash,
        showRoutines,
        setShowRoutines,
        focusTipDismissed,
        handleDismissFocusTip,
        searchQuery,
        setSearchQuery,
        searchInputRef,
        sortByPriority,
        sortByDeadline,
        handleToggleSortByPriority,
        handleToggleSortByDeadline,
        historyBounds,
        historyDate,
        todayDate,
        navigateToDay,
        historyPickerOpen,
        setHistoryPickerOpen,
        tasksScrollRef,
        pullDistance,
        pullCommitPx,
        isPulling,
        isRefreshingTasks,
        handleTasksPanelTouchStart,
        handleTasksPanelTouchMove,
        handleTasksPanelTouchEnd,
        selectionMode,
        setSelectionMode,
        selectedTaskKeys,
        exitSelectionMode,
        handleToggleSelectTask,
        handleLongPressSelectTask,
        handleEditSelectedTask,
        handleBulkComplete,
        handleBulkDelete,
        subjectSelectionMode,
        selectedSubjectIds,
        exitSubjectSelectionMode,
        handleToggleSelectSubject,
        handleLongPressSelectSubject,
        handleEditSelectedSubject,
        handleBulkArchiveSubjects,
        handleBulkDeleteSubjects,
        archivedPopoverOpen,
        setArchivedPopoverOpen,
        addingSubjects,
        deletingSubjects,
        addingTasks,
        deletingTasks,
        openFormNewSubject,
        setOpenFormNewSubject,
        newSubject,
        handleChangeSubject,
        handleSubmitSubject,
        openFormUpdateSubject,
        setOpenFormUpdateSubject,
        updatedSubject,
        setUpdatedSubject,
        handleChangeUpdateSubject,
        handleUpdateSubject,
        handleArchiveSubject,
        handleDeleteSubject,
        openFormSubjectId,
        setOpenFormSubjectId,
        newTask,
        handleChangeTask,
        handleChangeNewTaskRecurrence,
        handleSubmitTask,
        openFormSubjectIdTaskId,
        setOpenFormSubjectIdTaskId,
        updatedTask,
        setUpdatedTask,
        handleChangeUpdateTask,
        handleUpdateTask,
        handleToggleTask,
        handleDeleteTask,
        handleCalendarCreateTask,
        handleCalendarUpdateTask,
        handleCalendarDeleteTask,
        isAiModalOpen,
        setIsAiModalOpen,
        aiPlanData,
        isAiLoading,
        aiNotificationReady,
        setAiNotificationReady,
        handleGenerateAiPlan,
        handleOpenAiModal,
        feedbackReplies,
        setFeedbackReplies,
        isSettingsOpen,
        setIsSettingsOpen,
        handleDeleteAccount,
        remindersEnabled,
        handleToggleReminders,
        taskFeedbackEnabled,
        handleToggleTaskFeedback,
        showTasksInCalendar,
        handleToggleShowTasksInCalendar,
        heatmapEnabled,
        handleToggleHeatmap,
        hasMcp,
        isConnectAiOpen,
        setIsConnectAiOpen,
        handleOpenConnectAi,
        handleOpenSettingsFromConnectAi,
        showFeedbackModal,
        setShowFeedbackModal,
        handleOpenFeedback,
        showChangePasswordModal,
        setShowChangePasswordModal,
        handleOpenChangePassword,
        showEditAliasModal,
        setShowEditAliasModal,
        handleOpenEditAlias,
        showNotesModal,
        setShowNotesModal,
        showOnboarding,
        handleCloseOnboarding,
        paletteOpen,
        setPaletteOpen,
        paletteActions,
        handleSelectTaskFromPalette,
        handleSelectSubjectFromPalette,
    } = dashboard;

    if (loading) {
        return <DashboardSkeleton />;
    }

    if (error) return <div className="flex min-h-screen items-center justify-center bg-[#e3e7e2] dark:bg-gray-950 transition-colors duration-500"><p className="text-red-500 font-semibold">{error}</p></div>;

    return (
        <PageTransition>
            <Confetti trigger={celebrationTrigger} />
            <div className="flex flex-col sm:flex-row h-dvh bg-[#e3e7e2] dark:bg-gray-950 transition-colors duration-500 p-2 sm:p-4 overflow-hidden">

                <Sidebar
                    sidebarOpen={sidebarOpen}
                    setSidebarOpen={setSidebarOpen}
                    mobileOpen={mobileSidebarOpen}
                    onCloseMobile={() => setMobileSidebarOpen(false)}
                    onOpenMobile={() => setMobileSidebarOpen(true)}
                    totalPending={totalPending}
                    subjects={subjects}
                    onOpenSettings={() => setIsSettingsOpen(true)}
                    onAiPlanClick={handleGenerateAiPlan}
                    isAiLoading={isAiLoading}
                    aiNotificationReady={aiNotificationReady}
                    hasAiPlan={aiPlanData !== null}
                    onOpenAiModal={handleOpenAiModal}
                    subjectStats={subjectStats}
                    showTrash={showTrash}
                    onOpenTrash={() => {
                        if (showTrash) {
                            setShowTrash(false);
                            refreshData();
                        } else {
                            setShowTrash(true);
                            setShowRoutines(false);
                        }
                    }}
                    showRoutines={showRoutines}
                    onOpenRoutines={() => {
                        if (showRoutines) {
                            setShowRoutines(false);
                            refreshData();
                        } else {
                            setShowRoutines(true);
                            setShowTrash(false);
                        }
                    }}
                    onGoHome={() => { setShowTrash(false); setShowRoutines(false); }}
                    onOpenConnectAi={hasMcp ? () => setIsConnectAiOpen(true) : undefined}
                    onMarkNotificationsRead={() => {
                        setAiNotificationReady(false);
                        feedbackReplies.forEach(reply => markNotificationRead(reply.id).catch(() => {}));
                        setFeedbackReplies([]);
                    }}
                    feedbackReplies={feedbackReplies}
                    onDismissFeedbackReply={(id) => {
                        setFeedbackReplies(prev => prev.filter(reply => reply.id !== id));
                        markNotificationRead(id).catch(() => {});
                    }}
                />

                {/* --- MOBILE TOP BAR (hamburger + logo) --- */}
                {/* mt-[env(safe-area-inset-top)] keeps this clear of the
                    notch/status bar on a full-screen (PWA) launch; see
                    index.html's viewport-fit=cover comment. Falls back to 0
                    on every browser without a notch, so this is a no-op
                    there. The two buttons' bg-white/80 + backdrop-blur-lg
                    (same treatment as the bottom tab bar below) is a frosted-
                    glass look; iOS/Android's own top/bottom chrome is
                    translucent over content, unlike this app's previous flat
                    solid-white buttons. */}
                <div className="sm:hidden flex items-center justify-between shrink-0 mt-[env(safe-area-inset-top)] mb-2 px-1 py-1">
                    <button
                        onClick={() => setMobileSidebarOpen(true)}
                        className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-white/80 dark:bg-gray-900/80 backdrop-blur-lg shadow-md text-gray-600 dark:text-gray-300"
                        title={t.openMenu}
                    >
                        <Menu size={20} />
                        {/* The bell lives inside the drawer on mobile, so an
                            unread feedback reply is hinted on the hamburger. */}
                        {feedbackReplies.length > 0 && (
                            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border border-white dark:border-gray-900"></span>
                        )}
                    </button>
                    <span className="text-lg font-black text-gray-900 dark:text-white tracking-tight">
                        REDCHECK
                    </span>
                    {aiPlanData ? (
                        <button
                            onClick={handleOpenAiModal}
                            className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-white/80 dark:bg-gray-900/80 backdrop-blur-lg shadow-md text-red-600 dark:text-red-400"
                            title={t.viewLastPlan}
                        >
                            <Eye size={20} />
                            {aiNotificationReady && (
                                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-purple-500 rounded-full border border-white dark:border-gray-900 animate-pulse"></span>
                            )}
                        </button>
                    ) : (
                        <div className="w-10 h-10" />
                    )}
                </div>

                {/* overflow-x-auto is the safety net for the same tablet-width
                    squeeze the lg:min-w change below addresses; the outer
                    app shell (h-dvh ... overflow-hidden) would otherwise
                    silently clip BLOCK 2/3 out of reach entirely (not just
                    visually crowd them) at any width where the row's
                    combined min-content width still exceeds the viewport,
                    since none of these three columns has a min-width low
                    enough to always avoid that. A scrollbar appearing on a
                    cramped tablet width is a far better failure mode than
                    silently losing access to the tasks panel. */}
                <div key={showTrash ? 'view-trash' : showRoutines ? 'view-routines' : 'view-dashboard'} className="flex-1 flex h-full min-h-0 overflow-x-auto animate-soft-fade">

                    {showTrash ? (
                        <div className="flex-1 min-w-0 sm:ml-4">
                            <Suspense fallback={null}>
                                <TrashView
                                    onClose={() => {
                                        setShowTrash(false);
                                        refreshData();
                                    }}
                                />
                            </Suspense>
                        </div>
                    ) : showRoutines ? (
                        <div className="flex-1 min-w-0 sm:ml-4">
                            <Suspense fallback={null}>
                                <RoutinesView
                                    subjects={subjects}
                                    onClose={() => {
                                        setShowRoutines(false);
                                        refreshData();
                                    }}
                                />
                            </Suspense>
                        </div>
                    ) : (
                        <>
                            {/* --- BLOCK 1: AGENDA (LEFT) --- */}
                            {/* lg:min-w-[600px] here matches the <main> below.
                                Without a matching min-width, this flex item's
                                own box stays pinned at exactly 55% even when
                                that's narrower than its min-width child needs,
                                and the child silently overflows past this
                                box's right edge (no overflow-hidden here) and
                                under BLOCK 2 (see the compact-root-font-size
                                overflow this exact pairing caused before).
                                Gated to `lg` (1024px) rather than `sm` (640px);
                                at tablet widths (~640-1024px) Sidebar(280px)
                                + a 700px-or-more floor left BLOCK 2 almost no
                                room at all, which the `sm` version still let
                                happen. Below `lg`, the column just uses its
                                55% share with no hard floor and the calendar
                                renders more compactly. Its own cells already
                                scale down at the `sm` breakpoint, so this
                                isn't a cliff, just less spacious. */}
                            <div className={`${mobileView === "agenda" ? "flex" : "hidden"} sm:flex
                                w-full h-full sm:h-auto sm:transition-all sm:duration-500 sm:ease-in-out flex-col overflow-hidden shrink-0 ${
                                showCalendar ? "sm:w-[55%] lg:min-w-[600px] sm:opacity-100 sm:ml-4" : "sm:w-0 sm:min-w-0 sm:opacity-0 sm:ml-0"
                            }`}>
                                {/* Scrollbars hidden in the whole calendar (this element
                                    and everything inside it); scrolling itself still
                                    works by wheel, trackpad, touch and keyboard. */}
                                <main className="w-full h-full relative flex flex-col min-w-0 lg:min-w-[600px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&_*]:[scrollbar-width:none] [&_*::-webkit-scrollbar]:hidden">
                                    <AgendaView
                                        subjects={subjects}
                                        onCreateTask={handleCalendarCreateTask}
                                        onUpdateTask={handleCalendarUpdateTask}
                                        onDeleteTask={handleCalendarDeleteTask}
                                        onToggleTask={handleToggleTask}
                                        showTasks={showTasksInCalendar}
                                        heatmapEnabled={heatmapEnabled}
                                    />
                                </main>
                            </div>

                            {/* --- BLOCK 2: TASKS (CENTER) --- */}
                            {/* Scrollbar hidden; the panel still scrolls by wheel,
                                trackpad, touch and keyboard. A past day keeps
                                today's background; the "Read only" line is what
                                says it's the past. */}
                        <div
                            ref={tasksScrollRef}
                            onTouchStart={handleTasksPanelTouchStart}
                            onTouchMove={handleTasksPanelTouchMove}
                            onTouchEnd={handleTasksPanelTouchEnd}
                            onTouchCancel={handleTasksPanelTouchEnd}
                            className={`${mobileView === "tasks" ? "flex" : "hidden"} sm:flex flex-1 rounded-2xl bg-white dark:bg-gray-900 shadow-md flex-col overflow-y-auto overscroll-y-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden transition-colors duration-500 ease-in-out sm:ml-4`}
                        >
                            {/* Pull-to-refresh indicator, a growing strip above
                                the real content, only ever tall while a touch
                                drag or the resulting refresh is in progress
                                (0px the rest of the time, so it's invisible and
                                inert on desktop/mouse). Height tracks the drag
                                1:1 while pulling (no transition, same pattern as
                                Sidebar.tsx's drawer drag) and animates back once
                                released, either to 0 (cancelled) or to a fixed
                                height while refreshData() is in flight. */}
                            <div
                                aria-hidden="true"
                                style={isPulling ? { height: `${pullDistance}px`, transitionDuration: "0ms" } : undefined}
                                className={`sm:hidden flex items-center justify-center shrink-0 overflow-hidden transition-[height] duration-300 ease-out ${
                                    isPulling ? "" : isRefreshingTasks ? "h-14" : "h-0"
                                }`}
                            >
                                <RefreshCw
                                    size={20}
                                    className={`text-red-500 dark:text-red-400 ${isRefreshingTasks ? "animate-spin" : ""}`}
                                    style={isRefreshingTasks ? undefined : { transform: `rotate(${Math.min(1, pullDistance / pullCommitPx) * 360}deg)` }}
                                />
                            </div>

                            <div className="p-4 sm:p-6 mx-auto w-full max-w-4xl transition-all duration-500 ease-in-out">

                                {/* Day navigator (previous, date, next), like a paper
                                    planner. Sticky only in history, where there's no
                                    selection toolbar competing for the top edge. */}
                                <DayNavigator
                                    currentDay={historyDate}
                                    today={todayDate}
                                    bounds={historyBounds}
                                    onNavigate={navigateToDay}
                                    keyboardEnabled={!(isSettingsOpen || isAiModalOpen || paletteOpen || showFeedbackModal || showChangePasswordModal || showEditAliasModal || showNotesModal || showOnboarding || isConnectAiOpen || showTrash || showRoutines)}
                                    pickerOpen={historyPickerOpen}
                                    onPickerOpenChange={setHistoryPickerOpen}
                                    className={`mb-4 -mx-1 ${historyDate !== null ? "sticky top-0 z-20 py-1 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-xl" : ""}`}
                                />

                                {/* TASKS HEADER + FOCUS MODE BUTTON */}
                                <div className="mb-6 flex justify-between items-start">
                                    <div>
                                        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 dark:text-gray-100">{ getGreeting(alias) }</h1>
                                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-1">
                                            {totalPending === 0 && historyDate === null ? (
                                                <>
                                                    {t.noPendingTasks} <Coffee size={16} />
                                                </>
                                            ) : (
                                                <span>&nbsp;</span>
                                            )}
                                        </p>
                                    </div>

                                    <div className="hidden sm:flex items-center gap-2 shrink-0 mt-1">
                                        {/* Always-visible access to the last SmartCheck plan. It lives
                                            here (not just inside the collapsible Sidebar section) so
                                            it stays reachable even when the sidebar is collapsed. */}
                                        {aiPlanData && (
                                            <button
                                                onClick={handleOpenAiModal}
                                                className="relative flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold transition-all border shrink-0 bg-white dark:bg-gray-800 text-red-600 dark:text-red-400 border-gray-200 dark:border-gray-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                                                title={t.viewLastPlan}
                                            >
                                                <Eye size={18} strokeWidth={2.5} />
                                                <span className="hidden xl:inline">{t.viewLastPlan}</span>
                                                {aiNotificationReady && (
                                                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-purple-500 rounded-full border-2 border-white dark:border-gray-800 animate-pulse"></span>
                                                )}
                                            </button>
                                        )}

                                        {/* Focus mode is a desktop-only concept; mobile switches
                                            between Agenda/Tasks/Progress via the bottom tab bar instead. */}
                                        <button
                                            onClick={() => setShowCalendar(!showCalendar)}
                                            className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold transition-all border shrink-0 ${
                                                showCalendar
                                                    ? "bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 border-gray-200 dark:border-gray-700"
                                                    : "bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 shadow-sm"
                                            }`}
                                            title={showCalendar ? t.hideAgendaTitle : t.showAgendaTitle}
                                        >
                                            {showCalendar ? <Focus size={18} strokeWidth={2.5} /> : <LayoutGrid size={18} strokeWidth={2.5} />}
                                            <span className="hidden xl:inline">
                                                {showCalendar ? t.focusMode : t.viewCalendar}
                                            </span>
                                        </button>
                                    </div>
                                </div>

                                {/* A past day replaces everything below (search, sort,
                                    selection, the editable list) with its read-only
                                    snapshot; see DayHistoryView. */}
                                {historyDate !== null ? (
                                    <DayHistoryView
                                        date={historyDate}
                                        firstDate={historyBounds?.firstDate}
                                        onBackToToday={() => navigateToDay(null)}
                                    />
                                ) : (
                                <>
                                {/* One-time nudge towards the AI guide; renders nothing
                                    once dismissed or once an app is connected. */}
                                {/* Waits for the profile, so a demo account is never
                                    asked for its tokens. Same demo check as SettingsModal. */}
                                {userEmail && (
                                    <div className="empty:hidden mb-4">
                                        <ConnectAiCard
                                            onShowGuide={() => setIsConnectAiOpen(true)}
                                            isDemoAccount={userEmail === "demo-es@redcheck.com" || userEmail === "demo-en@redcheck.com"}
                                        />
                                    </div>
                                )}
                                {/* Client-side search over subject names and task titles.
                                    Filters the list below and OverdueSection together via
                                    filteredSubjects, computed once in useDashboard. */}
                                <div className="relative mb-6">
                                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-500 pointer-events-none" />
                                    <input
                                        ref={searchInputRef}
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder={t.searchPlaceholder}
                                        className="w-full pl-10 pr-9 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-100 rounded-xl text-sm focus:bg-white dark:focus:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-red-100 dark:focus:ring-red-900/30 focus:border-red-400 dark:focus:border-red-500 transition-all duration-300"
                                    />
                                    {searchQuery ? (
                                        <button
                                            onClick={() => setSearchQuery("")}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-500 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
                                            title={t.searchClear}
                                            aria-label={t.searchClear}
                                        >
                                            <X size={14} />
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => setPaletteOpen(true)}
                                            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 items-center gap-0.5 px-1.5 py-0.5 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-[10px] font-semibold text-gray-500 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600 transition-colors"
                                            title={t.palettePlaceholder}
                                        >
                                            {isMac ? "⌘" : "Ctrl"}K
                                        </button>
                                    )}
                                </div>

                                {/* Bulk task/subject actions toggle / active selection toolbar.
                                    subjectSelectionMode and selectionMode are mutually exclusive
                                    (each entry point exits the other), so this 3-way branch never
                                    has to decide between two active toolbars at once. */}
                                {subjects.length > 0 && (
                                    <div className={`flex items-center justify-between mb-4 min-h-[36px] transition-colors duration-300 ${
                                        subjectSelectionMode || selectionMode
                                            ? "sticky top-0 z-10 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm px-4 py-2 animate-soft-fade"
                                            : ""
                                    }`}>
                                        {subjectSelectionMode ? (
                                            <>
                                                <span className="text-sm font-semibold text-gray-600 dark:text-gray-300 truncate min-w-0 mr-2">
                                                    {selectedSubjectIds.size === 1 ? t.subjectsSelectedOne : `${selectedSubjectIds.size} ${t.subjectsSelectedMany}`}
                                                </span>
                                                <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                                                    <button
                                                        onClick={exitSubjectSelectionMode}
                                                        title={t.cancelSelection}
                                                        aria-label={t.cancelSelection}
                                                        className="px-2.5 sm:px-3 py-1.5 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-all duration-200 active:scale-95"
                                                    >
                                                        <X size={14} className="sm:hidden" />
                                                        <span className="hidden sm:inline">{t.cancelSelection}</span>
                                                    </button>
                                                    {selectedSubjectIds.size === 1 && (
                                                        <button
                                                            onClick={handleEditSelectedSubject}
                                                            title={t.bulkEdit}
                                                            aria-label={t.bulkEdit}
                                                            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-sm font-medium text-yellow-700 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 hover:bg-yellow-100 dark:hover:bg-yellow-900/40 rounded-xl transition-all duration-200 active:scale-95"
                                                        >
                                                            <Pencil size={14} /> <span className="hidden sm:inline">{t.bulkEdit}</span>
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={handleBulkArchiveSubjects}
                                                        disabled={selectedSubjectIds.size === 0}
                                                        title={t.bulkArchive}
                                                        aria-label={t.bulkArchive}
                                                        className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-sm font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/40 rounded-xl transition-all duration-200 active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
                                                    >
                                                        <Archive size={14} /> <span className="hidden sm:inline">{t.bulkArchive}</span>
                                                    </button>
                                                    <button
                                                        onClick={handleBulkDeleteSubjects}
                                                        disabled={selectedSubjectIds.size === 0}
                                                        title={t.bulkDelete}
                                                        aria-label={t.bulkDelete}
                                                        className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-sm font-medium text-white bg-red-600 hover:bg-red-700 dark:hover:bg-red-500 hover:shadow-md hover:shadow-red-600/20 rounded-xl shadow-sm transition-all duration-200 active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
                                                    >
                                                        <Trash2 size={14} /> <span className="hidden sm:inline">{t.bulkDelete}</span>
                                                    </button>
                                                </div>
                                            </>
                                        ) : selectionMode ? (
                                            <>
                                                <span className="text-sm font-semibold text-gray-600 dark:text-gray-300 truncate min-w-0 mr-2">
                                                    {selectedTaskKeys.size === 1 ? t.tasksSelectedOne : `${selectedTaskKeys.size} ${t.tasksSelectedMany}`}
                                                </span>
                                                <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                                                    <button
                                                        onClick={exitSelectionMode}
                                                        title={t.cancelSelection}
                                                        aria-label={t.cancelSelection}
                                                        className="px-2.5 sm:px-3 py-1.5 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-all duration-200 active:scale-95"
                                                    >
                                                        <X size={14} className="sm:hidden" />
                                                        <span className="hidden sm:inline">{t.cancelSelection}</span>
                                                    </button>
                                                    {selectedTaskKeys.size === 1 && (
                                                        <button
                                                            onClick={handleEditSelectedTask}
                                                            title={t.bulkEdit}
                                                            aria-label={t.bulkEdit}
                                                            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-sm font-medium text-yellow-700 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 hover:bg-yellow-100 dark:hover:bg-yellow-900/40 rounded-xl transition-all duration-200 active:scale-95"
                                                        >
                                                            <Pencil size={14} /> <span className="hidden sm:inline">{t.bulkEdit}</span>
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={handleBulkComplete}
                                                        disabled={selectedTaskKeys.size === 0}
                                                        title={t.bulkComplete}
                                                        aria-label={t.bulkComplete}
                                                        className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-sm font-medium text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/40 rounded-xl transition-all duration-200 active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
                                                    >
                                                        <Check size={14} /> <span className="hidden sm:inline">{t.bulkComplete}</span>
                                                    </button>
                                                    <button
                                                        onClick={handleBulkDelete}
                                                        disabled={selectedTaskKeys.size === 0}
                                                        title={t.bulkDelete}
                                                        aria-label={t.bulkDelete}
                                                        className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-sm font-medium text-white bg-red-600 hover:bg-red-700 dark:hover:bg-red-500 hover:shadow-md hover:shadow-red-600/20 rounded-xl shadow-sm transition-all duration-200 active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
                                                    >
                                                        <Trash2 size={14} /> <span className="hidden sm:inline">{t.bulkDelete}</span>
                                                    </button>
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                {/* Only rendered at all when there's something to show;
                                                    zero footprint for the common case of no archived
                                                    subjects, per the user's "shouldn't get in the way"
                                                    request. Opens a popover (ArchivedSubjectsPopover)
                                                    rather than a dedicated screen or a permanent Settings
                                                    section, which is where this used to live. */}
                                                {archivedSubjects.length > 0 && (
                                                    <div className="relative">
                                                        <button
                                                            onClick={() => setArchivedPopoverOpen(o => !o)}
                                                            className="flex items-center gap-1.5 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
                                                        >
                                                            <Archive size={16} />
                                                            {archivedSubjects.length} {archivedSubjects.length === 1 ? t.archivedTrigger : t.archivedTriggerPlural}
                                                        </button>
                                                        {archivedPopoverOpen && (
                                                            <ArchivedSubjectsPopover
                                                                subjects={archivedSubjects}
                                                                onRestore={handleArchiveSubject}
                                                                onClose={() => setArchivedPopoverOpen(false)}
                                                            />
                                                        )}
                                                    </div>
                                                )}
                                                <button
                                                    onClick={handleToggleSortByDeadline}
                                                    aria-pressed={sortByDeadline}
                                                    title={t.ttSortByDeadline}
                                                    className={`ml-auto mr-4 flex items-center gap-1.5 text-sm font-medium transition-colors ${
                                                        sortByDeadline
                                                            ? "text-red-600 dark:text-red-400"
                                                            : "text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
                                                    }`}
                                                >
                                                    <Clock3 size={16} /> {t.sortByDeadline}
                                                </button>
                                                <button
                                                    onClick={handleToggleSortByPriority}
                                                    aria-pressed={sortByPriority}
                                                    title={t.ttSortByPriority}
                                                    className={`mr-4 flex items-center gap-1.5 text-sm font-medium transition-colors ${
                                                        sortByPriority
                                                            ? "text-red-600 dark:text-red-400"
                                                            : "text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
                                                    }`}
                                                >
                                                    <ArrowUpDown size={16} /> {t.sortByPriority}
                                                </button>
                                                {/* Desktop only. On mobile, selection mode is entered by
                                                    long-pressing a task (gallery-style), so this button
                                                    would just be redundant chrome cramped next to the
                                                    priority-sort button above. */}
                                                <button
                                                    onClick={() => { exitSubjectSelectionMode(); setSelectionMode(true); }}
                                                    className="hidden sm:flex items-center gap-1.5 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
                                                >
                                                    <CheckSquare size={16} /> {t.selectTasks}
                                                </button>
                                            </>
                                        )}
                                    </div>
                                )}

                                {searchQuery && filteredSubjects.filter(subject => !subject.archived).length === 0 && (
                                    <p className="text-sm text-gray-500 dark:text-gray-500 text-center py-8">
                                        {t.searchNoResults} "{searchQuery}"
                                    </p>
                                )}

                                {/* First-run welcome, only for a genuinely empty account (checked
                                    against the unfiltered `subjects`, not the search-filtered list),
                                    so it never fights with the "no search results" message above. */}
                                {!searchQuery && subjects.length === 0 && (
                                    <div className="flex flex-col items-center text-center gap-3 py-8 px-6">
                                        <WelcomeIllustration className="w-28 h-28 shrink-0" />
                                        <h2 className="text-lg font-bold text-gray-800 dark:text-gray-100">{t.welcomeTitle}</h2>
                                        <p className="text-sm text-gray-500 dark:text-gray-400 max-w-sm">{t.welcomeDesc}</p>
                                    </div>
                                )}

                                <div className="flex flex-col gap-8">
                                    {displaySubjects.filter(subject => !subject.archived).map(subject => {
                                        const isDeleting = deletingSubjects.includes(subject.id);
                                        const isAdding = addingSubjects.includes(subject.id);
                                        return (
                                            <div
                                                key={`subject-wrapper-${subject.id}`}
                                                className={`transition-all duration-500 ease-in-out origin-top overflow-hidden ${
                                                    isDeleting || isAdding
                                                        ? "opacity-0 scale-95 max-h-0 !mb-[-2rem]"
                                                        : "opacity-100 scale-100 max-h-[2000px]"
                                                }`}
                                            >
                                                <SubjectSection
                                                    key={subject.id}
                                                    subject={subject}
                                                    addingTasks={addingTasks}
                                                    setOpenFormUpdateSubject={setOpenFormUpdateSubject}
                                                    openFormUpdateSubject={openFormUpdateSubject}
                                                    handleUpdateSubject={handleUpdateSubject}
                                                    handleArchiveSubject={handleArchiveSubject}
                                                    handleDeleteSubject={handleDeleteSubject}
                                                    updatedSubject={updatedSubject}
                                                    handleChangeUpdateSubject={handleChangeUpdateSubject}
                                                    handleToggleTask={handleToggleTask}
                                                    handleDeleteTask={handleDeleteTask}
                                                    setOpenFormSubjectIdTaskId={setOpenFormSubjectIdTaskId}
                                                    openFormSubjectIdTaskId={openFormSubjectIdTaskId}
                                                    handleUpdateTask={handleUpdateTask}
                                                    updatedTask={updatedTask}
                                                    handleChangeUpdateTask={handleChangeUpdateTask}
                                                    setOpenFormSubjectId={setOpenFormSubjectId}
                                                    openFormSubjectId={openFormSubjectId}
                                                    handleSubmitTask={handleSubmitTask}
                                                    newTask={newTask}
                                                    handleChangeTask={handleChangeTask}
                                                    onChangeNewTaskRecurrence={handleChangeNewTaskRecurrence}
                                                    error={error}
                                                    loading={loading}
                                                    deletingTasks={deletingTasks}
                                                    setUpdatedTask={setUpdatedTask}
                                                    setUpdatedSubject={setUpdatedSubject}
                                                    selectionMode={selectionMode}
                                                    selectedTaskKeys={selectedTaskKeys}
                                                    onToggleSelectTask={handleToggleSelectTask}
                                                    onLongPressSelectTask={handleLongPressSelectTask}
                                                    subjectSelectionMode={subjectSelectionMode}
                                                    isSubjectSelected={selectedSubjectIds.has(subject.id)}
                                                    onToggleSelectSubject={handleToggleSelectSubject}
                                                    onLongPressSelectSubject={handleLongPressSelectSubject}
                                                />
                                            </div>
                                        );
                                    })}

                                    <button
                                        className="w-full mt-4 flex items-center justify-center gap-2 text-gray-500 dark:text-gray-400 bg-transparent border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-red-400 dark:hover:border-red-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50/50 dark:hover:bg-red-900/20 rounded-xl py-4 text-sm font-medium transition-all group"
                                        onClick={() => { setOpenFormNewSubject(true); }}
                                    >
                                        <Plus size={18} className="transition-transform group-hover:scale-110" />
                                        <span>{t.addNewSubject}</span>
                                    </button>

                                    {/* Animated container for the New Subject form */}
                                    <div
                                        className={`transition-all duration-500 ease-in-out origin-top overflow-hidden ${
                                            openFormNewSubject
                                                ? "opacity-100 scale-100 max-h-[500px] mt-4"
                                                : "opacity-0 scale-95 max-h-0 !mt-0 !mb-0"
                                        }`}
                                    >
                                        <form onSubmit={handleSubmitSubject} className="flex flex-col gap-4 p-6 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-[0_2px_10px_-3px_rgba(220,38,38,0.1)] dark:shadow-none transition-colors duration-300">
                                            <div>
                                                <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">{t.newSubjectTitle}</h3>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{t.newSubjectDesc}</p>
                                            </div>

                                            <div className="flex flex-col gap-3">
                                                <div className="flex flex-col">
                                                    <label htmlFor={`${fieldId}-new-subject-name`} className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">{t.formName}</label>
                                                    <input
                                                        id={`${fieldId}-new-subject-name`}
                                                        type="text"
                                                        name="name"
                                                        value={newSubject.name}
                                                        onChange={handleChangeSubject}
                                                        className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 transition-all duration-200 focus:bg-white dark:focus:bg-gray-900 focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none"
                                                        required
                                                    />
                                                </div>

                                                <div className="flex flex-col">
                                                    <label htmlFor={`${fieldId}-new-subject-description`} className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">{t.formDesc} <span className="text-gray-500 dark:text-gray-500 font-normal lowercase">{t.formOptional}</span></label>
                                                    <input
                                                        id={`${fieldId}-new-subject-description`}
                                                        type="text"
                                                        name="description"
                                                        value={newSubject.description}
                                                        onChange={handleChangeSubject}
                                                        className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 transition-all duration-200 focus:bg-white dark:focus:bg-gray-900 focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none"
                                                    />
                                                </div>
                                            </div>

                                            {error && <p className="text-red-600 dark:text-red-400 text-sm bg-red-50 dark:bg-red-900/30 p-2 rounded-lg text-center">{error}</p>}

                                            <div className="flex justify-end gap-3 mt-2 pt-4 border-t border-gray-50 dark:border-gray-800">
                                                <button
                                                    type="button"
                                                    onClick={() => { setOpenFormNewSubject(false) }}
                                                    className="px-4 py-2.5 text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-all duration-200"
                                                >
                                                    {t.btnCancel}
                                                </button>
                                                <button
                                                    type="submit"
                                                    disabled={loading}
                                                    className="px-5 py-2.5 text-sm font-medium text-white bg-red-600 hover:bg-red-700 dark:hover:bg-red-500 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0"
                                                >
                                                    {t.btnSaveSubject}
                                                </button>
                                            </div>
                                        </form>
                                    </div>
                                </div>

                                <OverdueSection
                                    subjects={displaySubjects}
                                    totalPendingOverdue={totalPendingOverdue}
                                    handleToggleTask={handleToggleTask}
                                    handleDeleteTask={handleDeleteTask}
                                    setOpenFormSubjectIdTaskId={setOpenFormSubjectIdTaskId}
                                    openFormSubjectIdTaskId={openFormSubjectIdTaskId}
                                    handleUpdateTask={handleUpdateTask}
                                    updatedTask={updatedTask}
                                    handleChangeUpdateTask={handleChangeUpdateTask}
                                    setUpdatedTask={setUpdatedTask}
                                    deletingTasks={deletingTasks}
                                    selectionMode={selectionMode}
                                    selectedTaskKeys={selectedTaskKeys}
                                    onToggleSelectTask={handleToggleSelectTask}
                                    onLongPressSelectTask={handleLongPressSelectTask}
                                />
                                </>
                                )}
                            </div>
                        </div>

                        {/* --- BLOCK 3: PERFORMANCE PANEL WITH HEATMAP (ONLY IN FOCUS MODE) --- */}
                        <div className={`${mobileView === "performance" ? "flex" : "hidden"} sm:flex
                            w-full h-full sm:h-auto sm:transition-all sm:duration-500 sm:ease-in-out flex-col overflow-hidden shrink-0 ${
                                showCalendar ? "sm:w-0 sm:opacity-0 sm:ml-0" : "sm:w-[350px] sm:opacity-100 sm:ml-4"
                            }`}>
                            <div className="w-full sm:w-[350px] h-full bg-white dark:bg-gray-900 rounded-2xl shadow-md p-4 sm:p-6 flex flex-col shrink-0 overflow-y-auto overflow-x-hidden transition-colors duration-500">

                                <div className="flex items-center gap-2 mb-6 border-b border-gray-50 dark:border-gray-800 pb-4 transition-colors">
                                    <div className="bg-blue-50 dark:bg-blue-900/30 p-2 rounded-lg text-blue-600 dark:text-blue-400">
                                        <LayoutGrid size={20} />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">{t.perfTitle}</h3>
                                        <p className="text-xs text-gray-500 dark:text-gray-500 font-medium">{t.perfSubtitle}</p>
                                    </div>
                                </div>

                                <div className="flex-1">
                                    <ProgressHeatmap />

                                    {/* Notes (2026-12-06, a user's suggestion): opens
                                        NotesModal on top of everything, same in
                                        desktop Focus Mode and the mobile
                                        Performance tab. */}
                                    <button
                                        onClick={() => setShowNotesModal(true)}
                                        className="mt-6 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800/60 hover:bg-amber-50 dark:hover:bg-amber-900/20 hover:text-amber-700 dark:hover:text-amber-400 active:scale-95 transition-all duration-200"
                                    >
                                        <StickyNote size={16} />
                                        {t.notes}
                                    </button>
                                </div>

                                {/* Motivational block, desktop only (never shown on
                                    mobile). Dismissible via the close button; stays
                                    dismissed (sessionStorage) until the next login. */}
                                <div className={`hidden sm:block overflow-hidden shrink-0 transition-all duration-500 ease-in-out ${
                                    focusTipDismissed
                                        ? "max-h-0 opacity-0 mt-0"
                                        : "max-h-[240px] opacity-100 mt-8"
                                }`}>
                                    <div className="relative p-5 pr-10 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 rounded-2xl border border-green-100/50 dark:border-green-900/50 shadow-sm transition-colors duration-500">
                                        <button
                                            onClick={handleDismissFocusTip}
                                            className="absolute top-3 right-3 p-1 rounded-lg text-green-700/60 dark:text-green-500/60 hover:text-green-900 dark:hover:text-green-300 hover:bg-green-100/60 dark:hover:bg-green-900/40 transition-colors"
                                            title={t.dismissFocusTip}
                                            aria-label={t.dismissFocusTip}
                                        >
                                            <X size={14} />
                                        </button>
                                        <h4 className="text-green-800 dark:text-green-400 font-bold text-sm mb-2 flex items-center gap-2">
                                            <Check size={16} />
                                            {t.focusActiveTitle}
                                        </h4>
                                        <p className="text-[13px] text-green-700/80 dark:text-green-500/80 font-medium leading-relaxed">
                                            {t.focusActiveDesc}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </>
                )}

                <Suspense fallback={null}>
                    <SettingsModal
                        isOpen={isSettingsOpen}
                        onClose={() => setIsSettingsOpen(false)}
                        handleDeleteAccount={handleDeleteAccount}
                        userEmail={userEmail}
                        alias={alias}
                        onOpenEditAlias={handleOpenEditAlias}
                        hasPassword={hasPassword}
                        onOpenChangePassword={handleOpenChangePassword}
                        remindersEnabled={remindersEnabled}
                        onToggleReminders={handleToggleReminders}
                        taskFeedbackEnabled={taskFeedbackEnabled}
                        onToggleTaskFeedback={handleToggleTaskFeedback}
                        showTasksInCalendar={showTasksInCalendar}
                        onToggleShowTasksInCalendar={handleToggleShowTasksInCalendar}
                        heatmapEnabled={heatmapEnabled}
                        onToggleHeatmap={handleToggleHeatmap}
                        onOpenFeedback={handleOpenFeedback}
                        onOpenConnectAi={hasMcp ? handleOpenConnectAi : undefined}
                        isAdmin={isAdmin}
                        onOpenDeveloperDashboard={() => navigate("/developer")}
                    />
                </Suspense>

                <Suspense fallback={null}>
                    <SmartCheckModal
                        isOpen={isAiModalOpen}
                        onClose={() => setIsAiModalOpen(false)}
                        aiData={aiPlanData}
                        subjects={subjects}
                    />
                </Suspense>

                <Suspense fallback={null}>
                    <CommandPalette
                        isOpen={paletteOpen}
                        onClose={() => setPaletteOpen(false)}
                        actions={paletteActions}
                        subjects={subjects}
                        onSelectTask={handleSelectTaskFromPalette}
                        onSelectSubject={handleSelectSubjectFromPalette}
                        placeholder={t.palettePlaceholder}
                        subjectsGroupLabel={t.paletteSubjectsGroup}
                        tasksGroupLabel={t.paletteTasksGroup}
                        actionsGroupLabel={t.paletteActionsGroup}
                        emptyLabel={t.paletteEmpty}
                        taskCountOneLabel={t.paletteTaskCountOne}
                        taskCountManyLabel={t.paletteTaskCountMany}
                        moreTasksLabel={t.paletteMoreTasks}
                    />
                </Suspense>

                <Suspense fallback={null}>
                    <OnboardingTour isOpen={showOnboarding} onClose={handleCloseOnboarding} />
                    <ConnectAiModal
                        isOpen={isConnectAiOpen}
                        onClose={() => setIsConnectAiOpen(false)}
                        onOpenSettings={handleOpenSettingsFromConnectAi}
                    />
                </Suspense>

                <Suspense fallback={null}>
                    <FeedbackModal isOpen={showFeedbackModal} onClose={() => setShowFeedbackModal(false)} />
                </Suspense>

                <Suspense fallback={null}>
                    <ChangePasswordModal isOpen={showChangePasswordModal} onClose={() => setShowChangePasswordModal(false)} hasPassword={hasPassword} />
                </Suspense>

                <Suspense fallback={null}>
                    <NotesModal isOpen={showNotesModal} onClose={() => setShowNotesModal(false)} />
                </Suspense>

                <Suspense fallback={null}>
                    <EditAliasModal
                        isOpen={showEditAliasModal}
                        onClose={() => setShowEditAliasModal(false)}
                        username={username}
                        currentAlias={alias === username ? "" : alias}
                        onAliasUpdated={setAlias}
                    />
                </Suspense>
            </div>

            {/* --- MOBILE BOTTOM TAB BAR --- */}
            {/* mb-[env(safe-area-inset-bottom)] clears the home-indicator/
                gesture-bar area the same way the top bar clears the notch
                above; see that comment. */}
            {!showTrash && !showRoutines && (
                <div className="sm:hidden relative shrink-0 mt-2 mb-[env(safe-area-inset-bottom)] grid grid-cols-3 gap-1 p-1.5 rounded-2xl bg-white/80 dark:bg-gray-900/80 backdrop-blur-lg shadow-md">
                    {/* Sliding pill background, same pattern as AgendaView's
                        Day/Week/Month selector; one animated layer that
                        glides in multiples of 1/3 instead of each button
                        toggling its own background. */}
                    <div
                        aria-hidden="true"
                        className="absolute top-1.5 bottom-1.5 left-1.5 rounded-xl bg-red-50 dark:bg-red-900/30 transition-transform duration-300 ease-out"
                        style={{
                            width: "calc((100% - 0.75rem) / 3)",
                            transform: `translateX(${MOBILE_TAB_ORDER.indexOf(mobileView) * 100}%)`,
                        }}
                    />
                    {([
                        { id: "tasks", label: t.tabTasks, icon: ListChecks },
                        { id: "agenda", label: t.tabAgenda, icon: Calendar },
                        { id: "performance", label: t.tabPerformance, icon: BarChart3 },
                    ] as const).map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            onClick={() => setMobileView(id)}
                            className={`relative z-10 flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl text-xs font-bold active:scale-95 transition-[color,transform] ${
                                mobileView === id
                                    ? "text-red-600 dark:text-red-400"
                                    : "text-gray-500 dark:text-gray-500"
                            }`}
                        >
                            <Icon size={20} strokeWidth={2.5} />
                            {label}
                        </button>
                    ))}
                </div>
            )}
        </div>
        </PageTransition>
    );
};
