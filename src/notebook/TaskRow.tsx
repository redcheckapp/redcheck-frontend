import { useState, type ReactNode } from "react";
import { Check, Flag, Pencil, Trash2 } from "lucide-react";
import { useLongPress } from "../hooks/useLongPress";
import { useSwipeActions } from "../hooks/useSwipeActions";
import type { TaskResponse } from "../types";
import { deadlineUrgency, describeDeadline } from "../utils/deadlines";
import { CheckMark } from "./CheckMark";
import { PlanNumber } from "./PlanNumber";
import { iconButton, PRIORITY_LABEL, QUIET, selected, URGENCY_LABEL } from "./styles";
import { useText } from "./text";

export interface TaskRowProps {
    task: TaskResponse;
    // Focus Mode and phones; larger text and more room.
    roomy: boolean;
    // Said under the title when the row isn't under its subject.
    subjectName?: string;
    // Only in the plan.
    number?: number;
    reason?: string;
    isSelecting: boolean;
    isSelected: boolean;
    // Being added or deleted, so the row opens or closes.
    isCollapsed: boolean;
    onToggle: () => void;
    onToggleSelect: () => void;
    onLongPress: () => void;
    onEdit: () => void;
    onDelete: () => void;
    // The edit form, when it is open.
    children?: ReactNode;
}

const TaskMeta = ({ task, className }: { task: TaskResponse; className: string }) => {
    const { t, locale } = useText();
    // Nothing is urgent once it is done, and medium is what nobody chose.
    const priority = task.completed || task.priority === "MEDIUM" ? null : task.priority;
    if (!task.deadline && !priority) return null;

    const now = new Date();
    const urgency = !task.deadline || task.completed ? "later" : task.overdue ? "overdue" : deadlineUrgency(task.deadline, now);

    return (
        <p className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm ${className} ${QUIET}`}>
            {task.deadline && (
                <span className={URGENCY_LABEL[urgency]}>
                    {urgency === "overdue"
                        ? `${t.overdueSince} ${new Date(task.deadline).toLocaleDateString(locale, { day: "numeric", month: "short" })}`
                        : describeDeadline(task.deadline, now, t, locale)}
                </span>
            )}
            {priority && (
                <span className={PRIORITY_LABEL[priority]}>
                    {priority === "HIGH" && <Flag size={13} fill="currentColor" aria-hidden="true" className="shrink-0" />}
                    {priority === "HIGH" ? t.highPriority : t.lowPriority}
                </span>
            )}
        </p>
    );
};

export const TaskRow = ({
    task, roomy, subjectName, number, reason, isSelecting, isSelected, isCollapsed,
    onToggle, onToggleSelect, onLongPress, onEdit, onDelete, children,
}: TaskRowProps) => {
    const { t } = useText();

    // The pen only draws when the task is completed here. One that was already
    // completed when it appeared is just struck.
    const [wasCompleted, setWasCompleted] = useState(task.completed);
    const [draws, setDraws] = useState(false);
    if (task.completed !== wasCompleted) {
        setWasCompleted(task.completed);
        setDraws(task.completed);
    }

    const longPress = useLongPress(onLongPress, isSelecting);
    const { rowRef, leftActionRef, rightActionRef, handlers: swipe } = useSwipeActions({
        onSwipeRight: !isSelecting && !task.completed ? onToggle : undefined,
        onSwipeLeft: !isSelecting ? onDelete : undefined,
        disabled: isSelecting,
    });

    const checkLabel = isSelecting ? t.selectTask : task.completed ? t.markPending : t.markDone;

    return (
        <li
            data-anchor={`task-${task.id}`}
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${isCollapsed ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]"}`}
        >
            <div className="min-h-0 overflow-hidden">
                <div className="rc-row relative overflow-hidden">
                    {!isSelecting && !task.completed && (
                        <div ref={leftActionRef} aria-hidden="true" className="absolute inset-y-0 left-0 w-0 overflow-hidden flex items-center bg-hecho text-mesa">
                            <Check size={20} strokeWidth={2.5} className="shrink-0 ml-4" />
                        </div>
                    )}
                    {!isSelecting && (
                        <div ref={rightActionRef} aria-hidden="true" className="absolute inset-y-0 right-0 w-0 overflow-hidden flex items-center justify-end bg-boli text-papel">
                            <Trash2 size={20} className="shrink-0 mr-4" />
                        </div>
                    )}

                    <div
                        ref={rowRef}
                        onClick={() => { if (isSelecting) onToggleSelect(); }}
                        onTouchStart={(e) => { longPress.onTouchStart(e); swipe.onTouchStart(e); }}
                        onTouchMove={(e) => { longPress.onTouchMove(e); swipe.onTouchMove(e); }}
                        onTouchEnd={() => { longPress.onTouchEnd(); swipe.onTouchEnd(); }}
                        onTouchCancel={() => { longPress.onTouchCancel(); swipe.onTouchCancel(); }}
                        className={`group relative flex touch-pan-y bg-papel dark:bg-mesa no-hover:select-none no-hover:[-webkit-touch-callout:none] ${
                            roomy ? "py-2.5" : "py-2"
                        } ${isSelecting ? "cursor-pointer" : ""}`}
                    >
                        {isSelecting && isSelected && <div aria-hidden="true" className={`absolute inset-0 pointer-events-none ${selected}`} />}

                        <button
                            type="button"
                            role="checkbox"
                            aria-checked={isSelecting ? isSelected : task.completed}
                            aria-label={`${checkLabel}, ${task.title}`}
                            title={checkLabel}
                            // While selecting, the click goes up to the row.
                            onClick={() => { if (!isSelecting) onToggle(); }}
                            // Over the row's padding, so a short row is still 44px to the finger.
                            className={`shrink-0 self-stretch flex items-start justify-start w-11 md:w-9 ${roomy ? "-my-2.5 py-2.5" : ""}`}
                        >
                            <span className={`flex items-center ${roomy ? "h-7" : "h-6"}`}>
                                <CheckMark checked={isSelecting ? isSelected : task.completed} tone={isSelecting ? "selected" : "done"} />
                            </span>
                        </button>

                        {number !== undefined && (
                            <span className={`shrink-0 flex items-center justify-start pr-3 ${roomy ? "h-7 text-lg" : "h-6 text-base"}`}>
                                <PlanNumber value={number} />
                            </span>
                        )}

                        <div className={`flex-1 min-w-0 ${roomy ? "md:flex md:gap-6" : ""}`}>
                            <div className="flex-1 min-w-0">
                                <p className={`break-words transition-colors duration-300 ${draws ? "delay-300" : ""} ${roomy ? "text-lg leading-7" : "text-base leading-6"} ${task.completed ? QUIET : ""}`}>
                                    <span className={task.completed ? `pen-strike ${draws ? "pen-strike-draw" : ""}` : ""}>{task.title}</span>
                                </p>
                                {subjectName && <p className={`text-sm font-semibold break-words leading-5 ${QUIET}`}>{subjectName}</p>}
                                {task.description && !task.completed && (
                                    <p className={`text-sm leading-5 ${QUIET} ${roomy ? "break-words" : "truncate"}`}>{task.description}</p>
                                )}
                                {reason && !task.completed && <p className={`text-sm break-words leading-5 ${QUIET}`}>{reason}</p>}
                            </div>
                            <TaskMeta task={task} className={roomy ? "max-md:mt-1 md:self-start md:min-h-7 md:shrink-0 md:justify-end md:max-w-[45%]" : "mt-0.5"} />
                        </div>

                        {/* Mouse only; on touch, holding a task and the toolbar do this. */}
                        {!isSelecting && (
                            <div className={`absolute right-0 hidden can-hover:flex opacity-0 group-hover:opacity-100 focus-within:opacity-100 bg-papel dark:bg-mesa pl-2 ${roomy ? "top-2" : "top-1"}`}>
                                <button type="button" onClick={onEdit} title={t.editTask} aria-label={`${t.editTask}, ${task.title}`} className={iconButton}>
                                    <Pencil size={16} />
                                </button>
                                <button type="button" onClick={onDelete} title={t.deleteTask} aria-label={`${t.deleteTask}, ${task.title}`} className={iconButton}>
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        )}
                    </div>
                </div>
                {children}
            </div>
        </li>
    );
};
