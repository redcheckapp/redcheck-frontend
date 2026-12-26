import { useState, type ReactNode } from "react";
import type { Dashboard } from "../hooks/useDashboard";
import { orderByPlan, riskLevel, type PlanEntry } from "../utils/dailyPlan";
import { outlineButton, primaryButton, QUIET, RULE } from "./styles";
import { useText } from "./text";

interface PlanListProps {
    dashboard: Dashboard;
    roomy: boolean;
    renderTask: (entry: PlanEntry) => ReactNode;
}

// The same tasks in SmartCheck's order. Takes the place of its dialog.
export const PlanList = ({ dashboard: d, roomy, renderTask }: PlanListProps) => {
    const { t } = useText();
    const plan = d.aiPlanData;

    // Outside the plan only pending tasks matter, but one completed right here
    // has to stay to be struck.
    const [alreadyDone] = useState(() => new Set(d.subjects.flatMap(s => s.tasks).filter(task => task.completed).map(task => task.id)));

    if (!plan) {
        const nothingPending = d.totalPending === 0;
        return (
            <div className="py-6 flex flex-col items-start gap-4">
                <p role={d.isAiLoading ? "status" : undefined} className="text-base leading-6 max-w-prose">{d.isAiLoading ? t.planWorking : t.noPlan}</p>
                {!d.isAiLoading && (
                    <button type="button" onClick={d.handleGenerateAiPlan} disabled={nothingPending} className={primaryButton}>{t.askPlan}</button>
                )}
                {!d.isAiLoading && nothingPending && <p className={`text-sm ${QUIET}`}>{t.nothingToPlan}</p>}
            </div>
        );
    }

    // Numbers come from the whole list, so a search doesn't change them.
    const visible = new Set(d.filteredSubjects.flatMap(s => s.tasks).map(task => task.id));
    const { inPlan, outside } = orderByPlan(d.subjects, plan);
    const shownInPlan = inPlan.filter(entry => visible.has(entry.task.id));
    const shownOutside = outside.filter(entry => visible.has(entry.task.id) && !(entry.task.completed && alreadyDone.has(entry.task.id)));
    const divided = roomy ? "" : "divide-y divide-mesa/12 dark:divide-papel/12";
    const risk = riskLevel(plan.nivelRiesgo);

    return (
        <>
            <div className={`py-4 flex flex-col items-start gap-2 border-b ${RULE}`}>
                <p className="flex items-center text-base font-bold leading-6">
                    {risk === "high" && <span aria-hidden="true" className="w-[3px] h-[1em] mr-2 bg-boli" />}
                    {risk === "high" ? t.riskHigh : risk === "medium" ? t.riskMedium : risk === "low" ? t.riskLow : plan.nivelRiesgo}
                </p>
                <p className="text-base leading-6 max-w-prose">{plan.mensajeApoyo}</p>
                {d.isAiLoading
                    ? <p role="status" className={`text-sm ${QUIET}`}>{t.planWorking}</p>
                    : <button type="button" onClick={d.handleGenerateAiPlan} disabled={d.totalPending === 0} className={`${outlineButton} mt-1`}>{t.askPlanAgain}</button>}
            </div>
            <ol aria-label={t.byPlan} className={divided}>{shownInPlan.map(renderTask)}</ol>
            {shownOutside.length > 0 && (
                <section aria-label={t.outsidePlan}>
                    <div className={roomy ? "rc-ruled h-(--rc-line)" : "h-4"} />
                    <h2 className={`font-bold ${roomy ? "rc-ruled text-xl leading-(--rc-line)" : `text-base leading-7 py-1 border-b ${RULE}`}`}>{t.outsidePlan}</h2>
                    <ul className={divided}>{shownOutside.map(renderTask)}</ul>
                </section>
            )}
        </>
    );
};
