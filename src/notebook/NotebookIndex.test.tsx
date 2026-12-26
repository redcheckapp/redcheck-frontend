import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { getSubjectsWithTasks } from "../api/subjectApi";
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
vi.mock("../api/userApi", async (original) => ({ ...(await original<typeof import("../api/userApi")>()), getUsername: vi.fn() }));

const logo = () => screen.getByRole("button", { name: "RedCheck, go to today's tasks" });

describe("NotebookIndex", () => {
    beforeEach(() => {
        startInEnglish();
        vi.mocked(getUsername).mockResolvedValue(profile);
        vi.mocked(getSubjectsWithTasks).mockResolvedValue([makeSubject(1, "Networks", [makeTask(10, "Finish the lab")])]);
    });

    it("always shows the logo, and its name only with labels", async () => {
        renderInApp(<DashboardPage />);
        await screen.findByText("Finish the lab");
        expect(logo().querySelector(".bg-boli svg")).not.toBeNull();
        expect(within(logo()).queryByText("REDCHECK")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Expand the index" }));
        expect(within(logo()).getByText("REDCHECK")).toBeVisible();
        expect(logo().querySelector(".bg-boli svg")).not.toBeNull();
    });

    it("goes back to today's tasks from another page", async () => {
        renderInApp(<DashboardPage />);
        await screen.findByText("Finish the lab");
        fireEvent.click(screen.getByRole("button", { name: "Trash" }));
        expect(screen.queryByRole("region", { name: "Tasks" })).toBeNull();
        fireEvent.click(logo());
        expect(screen.getByRole("region", { name: "Tasks" })).toBeVisible();
    });
});
