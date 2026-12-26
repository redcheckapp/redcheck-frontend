import { Suspense, lazy } from "react";
import { useUiPreferences } from "../context/UiPreferencesContext";
import { useDashboard } from "../hooks/useDashboard";
import { DashboardSkeleton } from "../legacy/DashboardSkeleton";
import { NotebookSkeleton } from "../notebook/NotebookSkeleton";
import { canChooseUi } from "../utils/uiRelease";

// Each interface is its own chunk, so nobody downloads the one they don't use.
const LegacyDashboard = lazy(() => import("../legacy/LegacyDashboard").then(m => ({ default: m.LegacyDashboard })));
const NotebookDashboard = lazy(() => import("../notebook/NotebookDashboard").then(m => ({ default: m.NotebookDashboard })));

// The state lives here and not in the interfaces, so switching between them
// keeps the data, the open day and any open form.
const DashboardPage = () => {
    const dashboard = useDashboard();
    const { uiStyle } = useUiPreferences();

    if (uiStyle === "NEW" && canChooseUi(dashboard.isAdmin)) {
        return (
            <Suspense fallback={<NotebookSkeleton />}>
                <NotebookDashboard dashboard={dashboard} />
            </Suspense>
        );
    }
    return (
        <Suspense fallback={<DashboardSkeleton />}>
            <LegacyDashboard dashboard={dashboard} />
        </Suspense>
    );
};

export default DashboardPage;
