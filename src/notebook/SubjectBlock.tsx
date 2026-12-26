import type { ReactNode } from "react";
import { Archive, Pencil, Plus, Repeat, Trash2 } from "lucide-react";
import type { Dashboard } from "../hooks/useDashboard";
import { useLongPress } from "../hooks/useLongPress";
import type { SubjectWithTasks, TaskResponse } from "../types";
import { CheckMark } from "./CheckMark";
import { iconButton, QUIET, RULE, selected } from "./styles";
import { SubjectForm, TaskForm } from "./TaskForm";
import { useText } from "./text";

interface SubjectBlockProps {
    dashboard: Dashboard;
    subject: SubjectWithTasks;
    roomy: boolean;
    renderTask: (task: TaskResponse) => ReactNode;
    onOpenRoutines: () => void;
}

export const SubjectBlock = ({ dashboard: d, subject, roomy, renderTask, onOpenRoutines }: SubjectBlockProps) => {
    const { t } = useText();
    const isSelecting = d.subjectSelectionMode;
    const isSelected = d.selectedSubjectIds.has(subject.id);
    const isCollapsed = d.deletingSubjects.includes(subject.id) || d.addingSubjects.includes(subject.id);
    const longPress = useLongPress(() => d.handleLongPressSelectSubject(subject.id), isSelecting);
    // Overdue ones are above, in their own section.
    const tasks = subject.tasks.filter(task => !task.overdue);
    const line = roomy ? "leading-(--rc-line)" : "leading-5";

    const openEdit = () => {
        d.setUpdatedSubject({ name: subject.name, description: subject.description || "" });
        d.setOpenFormUpdateSubject(subject.id);
    };

    return (
        <section
            aria-label={subject.name}
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${isCollapsed ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]"}`}
        >
            <div className="min-h-0 overflow-hidden">
                {/* A blank line of the notebook before each subject. */}
                <div className={roomy ? "rc-ruled h-(--rc-line)" : "h-4"} />
                <div
                    {...longPress}
                    data-anchor={`subject-${subject.id}`}
                    onClick={() => { if (isSelecting) d.handleToggleSelectSubject(subject.id); }}
                    className={`rc-row group relative flex items-start gap-3 no-hover:select-none no-hover:[-webkit-touch-callout:none] ${
                        roomy ? "rc-ruled" : `py-1 border-b ${RULE}`
                    } ${isSelecting ? "cursor-pointer" : ""}`}
                >
                    {isSelecting && isSelected && <div aria-hidden="true" className={`absolute inset-0 pointer-events-none ${selected}`} />}
                    {isSelecting && (
                        <button
                            type="button"
                            role="checkbox"
                            aria-checked={isSelected}
                            aria-label={`${t.selectSubject}, ${subject.name}`}
                            className={`shrink-0 flex items-center ${roomy ? "h-(--rc-line)" : "h-7"}`}
                        >
                            <CheckMark checked={isSelected} tone="selected" />
                        </button>
                    )}
                    <div className="flex-1 min-w-0">
                        <h2 className={`font-bold break-words ${roomy ? "text-xl leading-(--rc-line)" : "text-base leading-7"}`}>{subject.name}</h2>
                        {subject.description && <p className={`text-sm break-words ${line} ${QUIET}`}>{subject.description}</p>}
                    </div>
                    {!isSelecting && (
                        <div className="relative flex shrink-0 max-md:-my-1.5">
                            {/* Out of the flow, so the text keeps the full width until they show. */}
                            <div className="absolute right-full top-0 pl-2 bg-papel dark:bg-mesa hidden can-hover:flex opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                <button type="button" onClick={openEdit} title={t.editSubject} aria-label={`${t.editSubject}, ${subject.name}`} className={iconButton}><Pencil size={16} /></button>
                                <button type="button" onClick={() => d.handleArchiveSubject(subject.id)} title={t.archiveSubject} aria-label={`${t.archiveSubject}, ${subject.name}`} className={iconButton}><Archive size={16} /></button>
                                <button type="button" onClick={() => d.handleDeleteSubject(subject.id)} title={t.deleteSubject} aria-label={`${t.deleteSubject}, ${subject.name}`} className={iconButton}><Trash2 size={16} /></button>
                            </div>
                            {/* No bulk toolbar covers this one, so it always shows. */}
                            <button type="button" onClick={onOpenRoutines} title={t.subjectRoutines} aria-label={`${t.subjectRoutines}, ${subject.name}`} className={iconButton}><Repeat size={16} /></button>
                        </div>
                    )}
                </div>

                {d.openFormUpdateSubject === subject.id && (
                    <SubjectForm
                        heading={t.editSubject}
                        values={d.updatedSubject}
                        onChange={d.handleChangeUpdateSubject}
                        error={d.error}
                        onSubmit={(e) => d.handleUpdateSubject(e, subject.id)}
                        onCancel={() => { d.clearError(); d.setOpenFormUpdateSubject(null); }}
                    />
                )}

                {tasks.length > 0
                    ? <ul className={roomy ? "" : `divide-y divide-mesa/12 dark:divide-papel/12`}>{tasks.map(renderTask)}</ul>
                    : <p className={`text-sm ${QUIET} ${roomy ? "rc-ruled leading-(--rc-line)" : "py-2 leading-6"}`}>{t.noTasks}</p>}

                {d.openFormSubjectId === subject.id ? (
                    <TaskForm
                        heading={`${t.newTaskFor} ${subject.name}`}
                        values={d.newTask}
                        onChange={d.handleChangeTask}
                        onChangeRecurrence={d.handleChangeNewTaskRecurrence}
                        error={d.error}
                        onSubmit={(e) => d.handleSubmitTask(e, subject.id)}
                        onCancel={() => { d.clearError(); d.setOpenFormSubjectId(null); }}
                    />
                ) : (
                    <div className={roomy ? "rc-ruled" : ""}>
                        <button
                            type="button"
                            onClick={() => d.setOpenFormSubjectId(subject.id)}
                            aria-label={`${t.addTask}, ${subject.name}`}
                            className={`flex items-center gap-2 pr-3 text-sm font-semibold ${QUIET} hover:text-mesa dark:hover:text-papel transition-colors ${
                                roomy ? "h-(--rc-line) max-md:h-[calc(var(--rc-line)*2)]" : "h-9"
                            }`}
                        >
                            <span className="flex justify-center w-[22px] mr-3 md:mr-1"><Plus size={16} /></span>
                            {t.addTask}
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
};
