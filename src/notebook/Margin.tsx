import { NotebookPen } from "lucide-react";
import { ConnectAiCard } from "../components/ConnectAiCard";
import { ProgressHeatmap } from "../components/ProgressHeatmap";
import type { Dashboard } from "../hooks/useDashboard";
import { outlineButton, QUIET } from "./styles";
import { useText } from "./text";

// The page's margin in Focus Mode, and the Progress tab on phones.
export const Margin = ({ dashboard: d }: { dashboard: Dashboard }) => {
    const { t } = useText();
    const tasks = d.subjects.filter(subject => !subject.archived).flatMap(subject => subject.tasks);
    const done = tasks.filter(task => task.completed).length;

    return (
        <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-2">
                <p className="text-lg font-bold">{tasks.length === 0 ? t.nothingToday : t.doneOf(done, tasks.length)}</p>
                {tasks.length > 0 && (
                    <div aria-hidden="true" className="h-1.5 bg-mesa/12 dark:bg-papel/12">
                        <div style={{ width: `${(done / tasks.length) * 100}%` }} className="h-full bg-hecho transition-[width] duration-300" />
                    </div>
                )}
            </div>
            <div className={`rc-heatmap ${QUIET}`}><ProgressHeatmap /></div>
            <button type="button" onClick={() => d.setShowNotesModal(true)} className={`${outlineButton} self-start`}>
                <NotebookPen size={16} /> {t.notes}
            </button>
            {/* Waits for the profile, so a demo account is never asked for its apps. */}
            {d.userEmail && (
                <ConnectAiCard
                    onShowGuide={() => d.setIsConnectAiOpen(true)}
                    isDemoAccount={d.userEmail === "demo-es@redcheck.com" || d.userEmail === "demo-en@redcheck.com"}
                />
            )}
        </div>
    );
};
