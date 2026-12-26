import { Suspense, lazy } from "react";
import type { Calendar } from "../hooks/useCalendar";

// Only needed once something is created or edited from the calendar.
const CalendarTaskModal = lazy(() => import("./CalendarTaskModal").then(m => ({ default: m.CalendarTaskModal })));
const CalendarEventModal = lazy(() => import("./CalendarEventModal").then(m => ({ default: m.CalendarEventModal })));

// The task and event dialogs, the same for both calendars.
export const CalendarDialogs = ({ calendar }: { calendar: Calendar }) => {
    const { subjects, taskModalState: task, setTaskModalState, eventModalState: event, setEventModalState } = calendar;

    return (
        <>
            <Suspense fallback={null}>
                <CalendarTaskModal
                    isOpen={task !== null}
                    onClose={() => setTaskModalState(null)}
                    subjects={subjects}
                    mode={task?.mode ?? "create"}
                    initialDate={task?.mode === "create" ? task.date : undefined}
                    defaultSubjectId={task?.mode === "create" ? task.defaultSubjectId : undefined}
                    task={task?.mode === "edit" ? task.task : undefined}
                    onCreate={calendar.handleCreateTask}
                    onUpdate={calendar.handleUpdateTask}
                    onDelete={calendar.handleDeleteTask}
                />
            </Suspense>
            <Suspense fallback={null}>
                <CalendarEventModal
                    isOpen={event !== null}
                    onClose={() => setEventModalState(null)}
                    categories={calendar.categories}
                    onCategoriesChanged={calendar.fetchCategories}
                    mode={event?.mode ?? "create"}
                    initialDate={event?.mode === "create" ? event.date : undefined}
                    initialEndDate={event?.mode === "create" ? event.endDate : undefined}
                    event={event?.mode === "edit" ? event.event : undefined}
                    onCreate={calendar.handleCreateEvent}
                    onCreateRecurring={calendar.handleCreateRecurringEvent}
                    onUpdate={calendar.handleUpdateEvent}
                    onDelete={calendar.handleDeleteEvent}
                />
            </Suspense>
        </>
    );
};
