import { Suspense, lazy, useState } from "react";
import { Plus, X } from "lucide-react";
import type { Dashboard } from "../hooks/useDashboard";
import type { SubjectWithTasks, TaskResponse } from "../types";
import { toDatetimeLocal } from "../utils/deadlines";
import { ListTools, SearchBox } from "./ListTools";
import type { ListOrder } from "./OrderTabs";
import { PlanList } from "./PlanList";
import { iconButton, outlineButton, QUIET, RULE } from "./styles";
import { SubjectBlock } from "./SubjectBlock";
import { SubjectForm, TaskForm } from "./TaskForm";
import { TaskRow } from "./TaskRow";
import { useText } from "./text";

const RecurringTasksModal = lazy(() => import("../components/RecurringTasksModal").then(m => ({ default: m.RecurringTasksModal })));

interface TaskListProps {
    dashboard: Dashboard;
    order: ListOrder;
    // Focus Mode and phones.
    roomy: boolean;
}

// Today's list, the same one while planning and in Focus Mode.
export const TaskList = ({ dashboard: d, order, roomy }: TaskListProps) => {
    const { t } = useText();
    // The subject stays after closing, so the dialog keeps its name on the way out.
    const [routines, setRoutines] = useState<{ subject: SubjectWithTasks; isOpen: boolean } | null>(null);

    const subjects = d.displaySubjects.filter(subject => !subject.archived);
    const overdue = subjects.flatMap(subject => subject.tasks.filter(task => task.overdue).map(task => ({ subject, task })));
    const isFormOpen = d.openFormNewSubject || d.openFormSubjectId !== null || d.openFormUpdateSubject !== null || d.openFormSubjectIdTaskId !== null;
    const isEmptyAccount = d.subjects.length === 0;

    const renderTask = (task: TaskResponse, subjectId: number, extra: { subjectName?: string; number?: number; reason?: string } = {}) => {
        const isEditing = d.openFormSubjectIdTaskId?.taskId === task.id && d.openFormSubjectIdTaskId.subjectId === subjectId;
        return (
            <TaskRow
                key={task.id}
                task={task}
                roomy={roomy}
                {...extra}
                isSelecting={d.selectionMode}
                isSelected={d.selectedTaskKeys.has(`${subjectId}:${task.id}`)}
                isCollapsed={d.addingTasks.includes(task.id) || d.deletingTasks.includes(task.id)}
                onToggle={() => d.handleToggleTask(subjectId, task.id)}
                onToggleSelect={() => d.handleToggleSelectTask(subjectId, task.id)}
                onLongPress={() => d.handleLongPressSelectTask(subjectId, task.id)}
                onEdit={() => {
                    d.setUpdatedTask({ title: task.title, description: task.description || "", deadline: toDatetimeLocal(task.deadline), priority: task.priority });
                    d.setOpenFormSubjectIdTaskId({ subjectId, taskId: task.id });
                }}
                onDelete={() => d.handleDeleteTask(subjectId, task.id)}
            >
                {isEditing && (
                    <TaskForm
                        heading={t.editTask}
                        values={d.updatedTask}
                        onChange={d.handleChangeUpdateTask}
                        error={d.error}
                        onSubmit={(e) => d.handleUpdateTask(e, subjectId, task.id)}
                        onCancel={() => { d.clearError(); d.setOpenFormSubjectIdTaskId(null); }}
                    />
                )}
            </TaskRow>
        );
    };

    return (
        <div>
            {d.error && !isFormOpen && (
                <div role="alert" className="mb-3 flex items-center gap-2 border-l-4 border-boli pl-3 text-sm font-semibold">
                    <p className="flex-1">{d.error}</p>
                    <button type="button" onClick={d.clearError} title={t.dismiss} aria-label={t.dismiss} className={iconButton}><X size={16} /></button>
                </div>
            )}

            {!isEmptyAccount && (
                <div className={`flex flex-col gap-2 pb-2 border-b ${RULE}`}>
                    <SearchBox dashboard={d} />
                    {!(d.selectionMode || d.subjectSelectionMode) && <ListTools dashboard={d} order={order} />}
                </div>
            )}
            {/* Outside that block, so it can stick along the whole list. */}
            {(d.selectionMode || d.subjectSelectionMode) && <ListTools dashboard={d} order={order} />}

            {d.searchQuery && d.filteredSubjects.every(subject => subject.archived) && (
                <p className={`py-8 text-base ${QUIET}`}>{d.t.searchNoResults} "{d.searchQuery}"</p>
            )}

            {isEmptyAccount && !d.error && (
                <div className="py-6 flex flex-col gap-2">
                    <h2 className="text-xl font-bold">{d.t.welcomeTitle}</h2>
                    <p className="text-base leading-6 max-w-prose">{d.t.welcomeDesc}</p>
                </div>
            )}

            {order === "plan" ? (
                <PlanList dashboard={d} roomy={roomy} renderTask={({ task, subjectId, subjectName, number, reason }) => renderTask(task, subjectId, { subjectName, number, reason })} />
            ) : (
                <>
                    {overdue.length > 0 && (
                        <section aria-label={t.overdue}>
                            <div className={roomy ? "rc-ruled h-(--rc-line)" : "h-4"} />
                            <h2 className={`font-bold ${roomy ? "rc-ruled text-xl leading-(--rc-line)" : `text-base leading-7 py-1 border-b ${RULE}`}`}>{t.overdue}</h2>
                            <ul className={roomy ? "" : "divide-y divide-mesa/12 dark:divide-papel/12"}>
                                {overdue.map(({ subject, task }) => renderTask(task, subject.id, { subjectName: subject.name }))}
                            </ul>
                        </section>
                    )}
                    {subjects.map(subject => (
                        <SubjectBlock
                            key={subject.id}
                            dashboard={d}
                            subject={subject}
                            roomy={roomy}
                            renderTask={(task) => renderTask(task, subject.id)}
                            onOpenRoutines={() => setRoutines({ subject, isOpen: true })}
                        />
                    ))}
                    <div className="pt-6">
                        {d.openFormNewSubject ? (
                            <SubjectForm
                                heading={d.t.newSubjectTitle}
                                values={d.newSubject}
                                onChange={d.handleChangeSubject}
                                error={d.error}
                                onSubmit={d.handleSubmitSubject}
                                onCancel={() => { d.clearError(); d.setOpenFormNewSubject(false); }}
                            />
                        ) : (
                            <button type="button" onClick={() => d.setOpenFormNewSubject(true)} className={outlineButton}>
                                <Plus size={16} /> {d.t.addNewSubject}
                            </button>
                        )}
                    </div>
                </>
            )}

            {routines && (
                <Suspense fallback={null}>
                    <RecurringTasksModal
                        isOpen={routines.isOpen}
                        onClose={() => setRoutines({ ...routines, isOpen: false })}
                        subjectId={routines.subject.id}
                        subjectName={routines.subject.name}
                    />
                </Suspense>
            )}
        </div>
    );
};
