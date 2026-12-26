import type { SmartCheckAiData, SubjectWithTasks, TaskResponse } from "../types";

// SmartCheck's plan as the backend has it, which may be the object or the same
// object as text. Null for anything that isn't a plan with tasks in it.
export const parsePlan = (raw: unknown): SmartCheckAiData | null => {
    let data = raw;
    if (typeof raw === "string") {
        try {
            data = JSON.parse(raw);
        } catch {
            return null;
        }
    }
    const plan = data as SmartCheckAiData | null | undefined;
    return Array.isArray(plan?.planDeHoy) && plan.planDeHoy.length > 0 ? plan : null;
};

export interface PlanEntry {
    task: TaskResponse;
    subjectId: number;
    subjectName: string;
    // Only for tasks in the plan.
    number?: number;
    reason?: string;
}

// The same tasks as the list by subject, in SmartCheck's order. Numbers count
// the tasks that still exist, so a deleted one leaves no gap.
export const orderByPlan = (subjects: SubjectWithTasks[], plan: SmartCheckAiData) => {
    const entries = new Map<number, PlanEntry>();
    for (const subject of subjects) {
        if (subject.archived) continue;
        for (const task of subject.tasks) {
            entries.set(task.id, { task, subjectId: subject.id, subjectName: subject.name });
        }
    }

    const inPlan: PlanEntry[] = [];
    for (const item of [...plan.planDeHoy].sort((a, b) => a.ordenDefinido - b.ordenDefinido)) {
        const entry = entries.get(item.id);
        if (!entry) continue;
        entries.delete(item.id);
        inPlan.push({ ...entry, number: inPlan.length + 1, reason: item.razonPrioridad });
    }
    return { inPlan, outside: [...entries.values()] };
};

export type RiskLevel = "high" | "medium" | "low";

// The engine answers in the language it was asked in.
export const riskLevel = (value: string | undefined): RiskLevel | null => {
    switch (value?.toUpperCase()) {
        case "ALTO": case "HIGH": return "high";
        case "MEDIO": case "MEDIUM": return "medium";
        case "BAJO": case "LOW": return "low";
        default: return null;
    }
};
