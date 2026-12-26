import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { LanguageProvider } from "../context/LanguageContext";
import { ThemeProvider } from "../context/ThemeContext";
import { CheckboxStyleProvider } from "../context/CheckboxStyleContext";
import { OverdueTaskRow } from "./OverdueTaskRow";
import type { TaskResponse } from "../types";

const makeTask = (id: number): TaskResponse => ({
    id,
    title: `Overdue ${id}`,
    description: null,
    assignedDate: "2026-12-01",
    deadline: "2026-12-02T10:00:00",
    completedDate: null,
    completed: false,
    deleted: false,
    overdue: true,
    subjectId: 1,
    priority: "MEDIUM",
});

const updatedTask = { title: "Edited", description: "Notes", deadline: "2026-12-10T09:00", priority: "LOW" as const };

const renderRow = (task: TaskResponse) => (
    <OverdueTaskRow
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

describe("OverdueTaskRow edit form", () => {
    it("associates every label with its field", () => {
        renderWithProviders(renderRow(makeTask(1)));

        expect(screen.getByLabelText(TITLE)).toHaveValue("Edited");
        expect(screen.getByLabelText(DESCRIPTION)).toHaveValue("Notes");
        expect(screen.getByLabelText(DEADLINE)).toHaveValue("2026-12-10T09:00");
        expect(screen.getByLabelText(PRIORITY)).toHaveValue("LOW");
    });

    it("gives each rendered row its own field ids", () => {
        renderWithProviders(
            <>
                {renderRow(makeTask(1))}
                {renderRow(makeTask(2))}
            </>
        );

        const titles = screen.getAllByLabelText(TITLE);
        expect(titles).toHaveLength(2);
        expect(titles[0].id).not.toBe(titles[1].id);
    });
});
