import { Suspense, lazy } from "react";
import { useNavigate } from "react-router-dom";
import type { Dashboard } from "../hooks/useDashboard";
import type { CommandAction } from "./CommandPalette";

// Only needed after a deliberate action, so each is its own chunk.
const SettingsModal = lazy(() => import("./SettingsModal").then(m => ({ default: m.SettingsModal })));
const CommandPalette = lazy(() => import("./CommandPalette").then(m => ({ default: m.CommandPalette })));
const OnboardingTour = lazy(() => import("./OnboardingTour").then(m => ({ default: m.OnboardingTour })));
const FeedbackModal = lazy(() => import("./FeedbackModal").then(m => ({ default: m.FeedbackModal })));
const ChangePasswordModal = lazy(() => import("./ChangePasswordModal").then(m => ({ default: m.ChangePasswordModal })));
const EditAliasModal = lazy(() => import("./EditAliasModal").then(m => ({ default: m.EditAliasModal })));
const NotesModal = lazy(() => import("./NotesModal").then(m => ({ default: m.NotesModal })));
const ConnectAiModal = lazy(() => import("./ConnectAiModal").then(m => ({ default: m.ConnectAiModal })));

interface DashboardDialogsProps {
    dashboard: Dashboard;
    paletteActions: CommandAction[];
}

// Every dialog a new dashboard opens. Legacy is frozen and keeps its own copy,
// which also has SmartCheck's; here the plan is in the list.
export const DashboardDialogs = ({ dashboard: d, paletteActions }: DashboardDialogsProps) => {
    const navigate = useNavigate();
    const { t } = d;

    return (
        <>
            <Suspense fallback={null}>
                <SettingsModal
                    isOpen={d.isSettingsOpen}
                    onClose={() => d.setIsSettingsOpen(false)}
                    handleDeleteAccount={d.handleDeleteAccount}
                    userEmail={d.userEmail}
                    alias={d.alias}
                    onOpenEditAlias={d.handleOpenEditAlias}
                    hasPassword={d.hasPassword}
                    onOpenChangePassword={d.handleOpenChangePassword}
                    remindersEnabled={d.remindersEnabled}
                    onToggleReminders={d.handleToggleReminders}
                    taskFeedbackEnabled={d.taskFeedbackEnabled}
                    onToggleTaskFeedback={d.handleToggleTaskFeedback}
                    showTasksInCalendar={d.showTasksInCalendar}
                    onToggleShowTasksInCalendar={d.handleToggleShowTasksInCalendar}
                    heatmapEnabled={d.heatmapEnabled}
                    onToggleHeatmap={d.handleToggleHeatmap}
                    onOpenFeedback={d.handleOpenFeedback}
                    onOpenConnectAi={d.hasMcp ? d.handleOpenConnectAi : undefined}
                    isAdmin={d.isAdmin}
                    onOpenDeveloperDashboard={() => navigate("/developer")}
                />
            </Suspense>
            <Suspense fallback={null}>
                <CommandPalette
                    isOpen={d.paletteOpen}
                    onClose={() => d.setPaletteOpen(false)}
                    actions={paletteActions}
                    subjects={d.subjects}
                    onSelectTask={d.handleSelectTaskFromPalette}
                    onSelectSubject={d.handleSelectSubjectFromPalette}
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
                <OnboardingTour isOpen={d.showOnboarding} onClose={d.handleCloseOnboarding} />
                <ConnectAiModal
                    isOpen={d.isConnectAiOpen}
                    onClose={() => d.setIsConnectAiOpen(false)}
                    onOpenSettings={d.handleOpenSettingsFromConnectAi}
                />
            </Suspense>
            <Suspense fallback={null}>
                <FeedbackModal isOpen={d.showFeedbackModal} onClose={() => d.setShowFeedbackModal(false)} />
            </Suspense>
            <Suspense fallback={null}>
                <ChangePasswordModal isOpen={d.showChangePasswordModal} onClose={() => d.setShowChangePasswordModal(false)} hasPassword={d.hasPassword} />
            </Suspense>
            <Suspense fallback={null}>
                <NotesModal isOpen={d.showNotesModal} onClose={() => d.setShowNotesModal(false)} />
            </Suspense>
            <Suspense fallback={null}>
                <EditAliasModal
                    isOpen={d.showEditAliasModal}
                    onClose={() => d.setShowEditAliasModal(false)}
                    username={d.username}
                    currentAlias={d.alias === d.username ? "" : d.alias}
                    onAliasUpdated={d.setAlias}
                />
            </Suspense>
        </>
    );
};
