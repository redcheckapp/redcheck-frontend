import { Suspense, lazy } from "react";
import { useDashboard } from "../hooks/useDashboard";
import { DashboardSkeleton } from "../legacy/DashboardSkeleton";

// Each interface is its own chunk, so nobody downloads the one they don't use.
const LegacyDashboard = lazy(() => import("../legacy/LegacyDashboard").then(m => ({ default: m.LegacyDashboard })));

// The state lives here and not in the interfaces, so switching between them
// keeps the data, the open day and any open form.
const DashboardPage = () => {
    const dashboard = useDashboard();

    return (
        <Suspense fallback={<DashboardSkeleton />}>
            <LegacyDashboard dashboard={dashboard} />
        </Suspense>
    );
};

export default DashboardPage;
