import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AccessibilityProvider } from "../context/AccessibilityContext";
import { CheckboxStyleProvider } from "../context/CheckboxStyleContext";
import { ConfirmProvider } from "../context/ConfirmContext";
import { LanguageProvider } from "../context/LanguageContext";
import { ThemeProvider } from "../context/ThemeContext";
import { UiPreferencesProvider } from "../context/UiPreferencesContext";
import type { SubjectWithTasks, TaskResponse } from "../types";

// For the tests in this folder only.

export const profile = { username: "sam", alias: "Sam", email: "sam@example.com", hasPassword: true, isAdmin: false, uiStyle: "NEW" as const };

export const makeTask = (id: number, title: string, extra: Partial<TaskResponse> = {}): TaskResponse => ({
    id, title, description: null, assignedDate: "2026-12-05", deadline: null, completedDate: null,
    completed: false, deleted: false, overdue: false, subjectId: 1, priority: "MEDIUM", ...extra,
});

export const makeSubject = (id: number, name: string, tasks: TaskResponse[]): SubjectWithTasks => ({
    id, name, description: null, deleted: false, archived: false, tasks: tasks.map(task => ({ ...task, subjectId: id })),
});

export const startInEnglish = () => {
    localStorage.clear();
    // The preferences read their cookie first.
    for (const cookie of document.cookie.split("; ")) document.cookie = `${cookie.split("=")[0]}=; max-age=0; path=/`;
    localStorage.setItem("language", "en");
    localStorage.setItem("rc_onboarding_seen", "true");
};

export const renderInApp = (ui: ReactElement) =>
    render(
        <LanguageProvider>
            <ThemeProvider>
                <AccessibilityProvider>
                    <CheckboxStyleProvider>
                        <UiPreferencesProvider>
                            <MemoryRouter initialEntries={["/dashboard"]}>
                                <ConfirmProvider>{ui}</ConfirmProvider>
                            </MemoryRouter>
                        </UiPreferencesProvider>
                    </CheckboxStyleProvider>
                </AccessibilityProvider>
            </ThemeProvider>
        </LanguageProvider>
    );
