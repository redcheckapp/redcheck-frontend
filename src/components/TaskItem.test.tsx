import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { LanguageProvider } from "../context/LanguageContext";
import { ThemeProvider } from "../context/ThemeContext";
import { CheckboxStyleProvider } from "../context/CheckboxStyleContext";
import { TaskItem } from "./TaskItem";
import type { TaskResponse } from "../types";

const makeTask = (id: number): TaskResponse => ({
    id,
    title: `Task ${id}`,
    description: null,
    assignedDate: "2026-12-05",
    deadline: null,
    completedDate: null,
    completed: false,
    deleted: false,
    overdue: false,
    subjectId: 1,
    priority: "MEDIUM",
});

const updatedTask = { title: "Edited", description: "Notes", deadline: "", priority: "HIGH" as const };

const renderTaskItem = (task: TaskResponse) => (
    <TaskItem
        key={task.id}
        subjectId={1}
        task={task}
        handleToggleTask={vi.fn()}
        handleDeleteTask={vi.fn()}
        setOpenFormSubjectIdTaskId={vi.fn()}
        // Opens the edit form for this task.
        openFormSubjectIdTaskId={{ subjectId: 1, taskId: task.id }}
        handleUpdateTask={vi.fn()}
        updatedTask={updatedTask}
        handleChangeUpdateTask={vi.fn()}
        setUpdatedTask={vi.fn()}
        loading={false}
        error={null}
    />
);

const renderWithProviders = (ui: React.ReactNode) =>
    render(
        <LanguageProvider>
            <ThemeProvider>
                <CheckboxStyleProvider>{ui}</CheckboxStyleProvider>
            </ThemeProvider>
        </LanguageProvider>
    );

// Labels in either UI language — LanguageProvider picks one from the
// browser locale, which the test shouldn't depend on.
const TITLE = /^(task title|título de la tarea)$/i;
const DESCRIPTION = /^(description|descripción)$/i;
const DEADLINE = /^(deadline|fecha límite)$/i;
const PRIORITY = /^(priority|prioridad)$/i;

describe("TaskItem edit form", () => {
    it("associates every label with its field", () => {
        renderWithProviders(renderTaskItem(makeTask(1)));

        expect(screen.getByLabelText(TITLE)).toHaveValue("Edited");
        expect(screen.getByLabelText(DESCRIPTION)).toHaveValue("Notes");
        expect(screen.getByLabelText(DEADLINE)).toHaveAttribute("type", "datetime-local");
        expect(screen.getByLabelText(PRIORITY)).toHaveValue("HIGH");
    });

    it("gives each rendered task its own field ids", () => {
        renderWithProviders(
            <>
                {renderTaskItem(makeTask(1))}
                {renderTaskItem(makeTask(2))}
            </>
        );

        const titles = screen.getAllByLabelText(TITLE);
        expect(titles).toHaveLength(2);
        expect(titles[0].id).not.toBe(titles[1].id);
    });
});
