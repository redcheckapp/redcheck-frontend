import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { getSubjectsWithTasks } from "../api/subjectApi";
import { toggleTask } from "../api/taskApi";
import { getUsername } from "../api/userApi";
import DashboardPage from "../pages/DashboardPage";
import { makeSubject, makeTask, profile, renderInApp, startInEnglish } from "./testing";

vi.mock("../api/axiosConfig", () => ({
    default: {
        get: vi.fn().mockResolvedValue({ data: [] }),
        post: vi.fn().mockResolvedValue({ data: {} }),
        put: vi.fn().mockResolvedValue({ data: {} }),
        patch: vi.fn().mockResolvedValue({ data: {} }),
        delete: vi.fn().mockResolvedValue({ data: {} }),
    },
}));
vi.mock("../api/subjectApi", async (original) => ({ ...(await original<typeof import("../api/subjectApi")>()), getSubjectsWithTasks: vi.fn() }));
vi.mock("../api/taskApi", async (original) => ({ ...(await original<typeof import("../api/taskApi")>()), toggleTask: vi.fn() }));
vi.mock("../api/userApi", async (original) => ({ ...(await original<typeof import("../api/userApi")>()), getUsername: vi.fn() }));

const calendar = () => screen.queryByRole("region", { name: "Calendar" });
const list = () => screen.getByRole("region", { name: "Tasks" });
const enterFocus = () => fireEvent.click(screen.getByRole("button", { name: "Focus Mode" }));
const backToPlanning = () => fireEvent.click(screen.getByRole("button", { name: "Back to planning" }));

describe("NotebookDashboard", () => {
    beforeEach(() => {
        startInEnglish();
        vi.mocked(getUsername).mockResolvedValue(profile);
        vi.mocked(toggleTask).mockReset().mockResolvedValue(undefined as never);
        vi.mocked(getSubjectsWithTasks).mockReset().mockResolvedValue([
            makeSubject(1, "Networks", [makeTask(10, "Finish the lab")]),
            makeSubject(2, "Statistics", [makeTask(20, "Study unit 4")]),
        ]);
    });

    it("opens for planning, with the calendar and the tasks side by side", async () => {
        renderInApp(<DashboardPage />);
        expect(await screen.findByText("Finish the lab")).toBeVisible();
        expect(calendar()).toBeVisible();
        expect(document.documentElement).toHaveClass("ui-new");
    });

    it("takes the calendar away in Focus Mode and keeps the same list", async () => {
        renderInApp(<DashboardPage />);
        const task = await screen.findByText("Finish the lab");
        enterFocus();
        expect(calendar()).toBeNull();
        expect(screen.getByText("Finish the lab")).toBe(task);
        expect(screen.getByRole("heading", { level: 1, name: /Sam$/ })).toBeVisible();
    });

    it("comes back to planning with the search and the open form as they were", async () => {
        renderInApp(<DashboardPage />);
        await screen.findByText("Finish the lab");
        fireEvent.change(screen.getByPlaceholderText("Search tasks or subjects..."), { target: { value: "networks" } });
        fireEvent.click(screen.getByRole("button", { name: "Add task, Networks" }));
        fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Half written" } });
        const listBefore = list();

        enterFocus();
        backToPlanning();

        expect(calendar()).toBeVisible();
        expect(list()).toBe(listBefore);
        expect(screen.getByPlaceholderText("Search tasks or subjects...")).toHaveValue("networks");
        expect(screen.queryByText("Study unit 4")).toBeNull();
        expect(screen.getByLabelText("Title")).toHaveValue("Half written");
    });

    it("keeps the selection when the moment changes", async () => {
        renderInApp(<DashboardPage />);
        await screen.findByText("Finish the lab");
        fireEvent.click(screen.getByRole("button", { name: "Select" }));
        fireEvent.click(screen.getByRole("checkbox", { name: "Select task, Finish the lab" }));
        enterFocus();
        expect(screen.getByRole("checkbox", { name: "Select task, Finish the lab" })).toBeChecked();
    });

    it("draws the large check when the last task is done, and not before", async () => {
        renderInApp(<DashboardPage />);
        fireEvent.click(await screen.findByRole("checkbox", { name: "Mark as complete, Finish the lab" }));
        await screen.findByRole("checkbox", { name: "Mark as pending, Finish the lab" });
        expect(screen.queryByTestId("day-done")).toBeNull();
        fireEvent.click(screen.getByRole("checkbox", { name: "Mark as complete, Study unit 4" }));
        expect(await screen.findByTestId("day-done")).toBeInTheDocument();
    });

    it("says so when the data can't be loaded", async () => {
        localStorage.setItem("rc_ui_style", "NEW");
        vi.mocked(getUsername).mockRejectedValue(new Error("offline"));
        renderInApp(<DashboardPage />);
        await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Error loading data"));
    });
});
