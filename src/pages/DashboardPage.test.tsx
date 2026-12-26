import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { getSubjectsWithTasks } from "../api/subjectApi";
import { getUsername } from "../api/userApi";
import { CheckboxStyleProvider } from "../context/CheckboxStyleContext";
import { AccessibilityProvider } from "../context/AccessibilityContext";
import { ConfirmProvider } from "../context/ConfirmContext";
import { LanguageProvider } from "../context/LanguageContext";
import { ThemeProvider } from "../context/ThemeContext";
import { UiPreferencesProvider } from "../context/UiPreferencesContext";
import type { SubjectWithTasks, UserResponse } from "../types";
import DashboardPage from "./DashboardPage";

vi.mock("../api/axiosConfig", () => ({
    default: {
        get: vi.fn().mockResolvedValue({ data: [] }),
        post: vi.fn().mockResolvedValue({ data: {} }),
        put: vi.fn().mockResolvedValue({ data: {} }),
        patch: vi.fn().mockResolvedValue({ data: {} }),
        delete: vi.fn().mockResolvedValue({ data: {} }),
    },
}));
vi.mock("../api/subjectApi", async (original) => ({
    ...(await original<typeof import("../api/subjectApi")>()),
    getSubjectsWithTasks: vi.fn(),
}));
vi.mock("../api/userApi", async (original) => ({
    ...(await original<typeof import("../api/userApi")>()),
    getUsername: vi.fn(),
}));

const subjects: SubjectWithTasks[] = [{
    id: 1,
    name: "Networks",
    description: null,
    deleted: false,
    archived: false,
    tasks: [{
        id: 10,
        title: "Finish the lab",
        description: null,
        assignedDate: "2026-12-05",
        deadline: null,
        completedDate: null,
        completed: false,
        deleted: false,
        overdue: false,
        subjectId: 1,
        priority: "MEDIUM",
    }],
}];

const renderDashboard = () =>
    render(
        <LanguageProvider>
            <ThemeProvider>
                <AccessibilityProvider>
                    <CheckboxStyleProvider>
                        <UiPreferencesProvider>
                            <MemoryRouter initialEntries={["/dashboard"]}>
                                <ConfirmProvider>
                                    <DashboardPage />
                                </ConfirmProvider>
                            </MemoryRouter>
                        </UiPreferencesProvider>
                    </CheckboxStyleProvider>
                </AccessibilityProvider>
            </ThemeProvider>
        </LanguageProvider>
    );

describe("DashboardPage", () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem("language", "en");
        localStorage.setItem("rc_onboarding_seen", "true");
        vi.mocked(getSubjectsWithTasks).mockReset().mockResolvedValue(subjects);
        vi.mocked(getUsername).mockReset().mockResolvedValue({
            username: "sam",
            alias: "Sam",
            email: "sam@example.com",
            hasPassword: true,
            isAdmin: false,
        });
    });

    it("shows Legacy with the loaded data, fetched once", async () => {
        renderDashboard();
        expect(await screen.findByRole("heading", { name: /Sam$/ })).toBeInTheDocument();
        expect(screen.getByText("Networks", { selector: "h2, h3" })).toBeInTheDocument();
        expect(screen.getByText("Finish the lab")).toBeInTheDocument();
        expect(getSubjectsWithTasks).toHaveBeenCalledOnce();
        expect(document.documentElement).not.toHaveClass("ui-new");
    });

    it("turns Focus Mode on and off", async () => {
        renderDashboard();
        fireEvent.click(await screen.findByTitle("Hide agenda (Focus Mode)"));
        fireEvent.click(screen.getByTitle("Show agenda"));
        expect(screen.getByTitle("Hide agenda (Focus Mode)")).toBeInTheDocument();
    });

    it("filters the list from the search box", async () => {
        renderDashboard();
        const search = await screen.findByPlaceholderText("Search tasks or subjects...");
        fireEvent.change(search, { target: { value: "nothing like this" } });
        expect(screen.getByText(/No tasks or subjects match/)).toBeInTheDocument();
        expect(screen.queryByText("Finish the lab")).toBeNull();
    });

    describe("choosing the interface", () => {
        afterEach(() => { vi.unstubAllEnvs(); });

        const signIn = (profile: Partial<UserResponse>) => vi.mocked(getUsername).mockResolvedValue({
            username: "sam", alias: "Sam", email: "sam@example.com", hasPassword: true, isAdmin: false, ...profile,
        });
        const openSettings = async () => {
            fireEvent.click(await screen.findByRole("button", { name: "Settings" }));
            await screen.findByText("Dark Mode");
        };

        it("is only for admins until the release", async () => {
            vi.stubEnv("DEV", false);
            // Stored, but not allowed yet.
            signIn({ uiStyle: "NEW" });
            renderDashboard();
            await openSettings();
            expect(screen.queryByRole("group", { name: "Interface" })).toBeNull();
            expect(document.documentElement).not.toHaveClass("ui-new");
        });

        it("switches both ways without loading the data again", async () => {
            vi.stubEnv("DEV", false);
            signIn({ isAdmin: true });
            renderDashboard();
            await openSettings();
            fireEvent.click(screen.getByRole("button", { name: "New" }));
            // Behind the dialog, and once its chunk has loaded, which on a busy
            // machine can take more than the default second.
            expect(await screen.findByRole("region", { name: "Tasks", hidden: true }, { timeout: 10000 })).toHaveTextContent("Finish the lab");
            expect(document.documentElement).toHaveClass("ui-new");

            // Settings stays open, now over the other interface.
            fireEvent.click(await screen.findByRole("button", { name: "Legacy" }));
            await waitFor(() => expect(document.documentElement).not.toHaveClass("ui-new"));
            expect(screen.getByText("Finish the lab")).toBeInTheDocument();
            expect(getSubjectsWithTasks).toHaveBeenCalledOnce();
            expect(getUsername).toHaveBeenCalledOnce();
        }, 20000);
    });

    it("shows the error when the profile can't be loaded", async () => {
        vi.mocked(getUsername).mockRejectedValue(new Error("offline"));
        renderDashboard();
        expect(await screen.findByText("Error loading data")).toBeInTheDocument();
    });
});
