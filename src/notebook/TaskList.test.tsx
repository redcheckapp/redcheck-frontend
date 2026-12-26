import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { dailyAnalysis, getTodaysAnalysis, pollForAnalysis } from "../api/smartCheckApi";
import { getSubjectsWithTasks } from "../api/subjectApi";
import { getUsername } from "../api/userApi";
import DashboardPage from "../pages/DashboardPage";
import type { SmartCheckAiData } from "../types";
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
vi.mock("../api/smartCheckApi", () => ({ getTodaysAnalysis: vi.fn(), dailyAnalysis: vi.fn(), pollForAnalysis: vi.fn() }));

const plan: SmartCheckAiData = {
    nivelRiesgo: "HIGH",
    mensajeApoyo: "Start with the unit, then the lab.",
    planDeHoy: [
        { id: 11, ordenDefinido: 2, razonPrioridad: "It is late already" },
        { id: 20, ordenDefinido: 1, razonPrioridad: "The exam is close" },
    ],
};

const titles = ["Finish the lab", "Read the RFC", "Study unit 4", "Buy a notebook"];
const shownTitles = () => {
    const list = screen.getByRole("region", { name: "Tasks" });
    return within(list).getAllByRole("checkbox").map(box => titles.find(title => box.getAttribute("aria-label")?.includes(title)));
};
const openPlan = () => fireEvent.click(screen.getByRole("button", { name: /Today's plan/ }));

describe("TaskList", () => {
    beforeEach(() => {
        startInEnglish();
        vi.mocked(getUsername).mockResolvedValue(profile);
        vi.mocked(getTodaysAnalysis).mockReset().mockRejectedValue(new Error("404"));
        vi.mocked(dailyAnalysis).mockReset().mockResolvedValue(undefined as never);
        vi.mocked(pollForAnalysis).mockReset().mockResolvedValue(plan);
        vi.mocked(getSubjectsWithTasks).mockReset().mockResolvedValue([
            makeSubject(1, "Networks", [
                makeTask(10, "Read the RFC"),
                makeTask(11, "Finish the lab", { overdue: true, deadline: "2026-12-01T18:00:00" }),
            ]),
            makeSubject(2, "Statistics", [makeTask(20, "Study unit 4"), makeTask(21, "Buy a notebook")]),
        ]);
    });

    it("puts overdue tasks above the subjects, and only there", async () => {
        renderInApp(<DashboardPage />);
        await screen.findByText("Finish the lab");
        expect(shownTitles()).toEqual(["Finish the lab", "Read the RFC", "Study unit 4", "Buy a notebook"]);
        expect(within(screen.getByRole("region", { name: "Overdue" })).getByText(/Overdue since Dec 1/)).toBeInTheDocument();
    });

    it("reads today's plan once on load and shows it in its order, with the rest last", async () => {
        vi.mocked(getTodaysAnalysis).mockResolvedValue(JSON.stringify(plan));
        renderInApp(<DashboardPage />);
        await screen.findByText("Finish the lab");
        openPlan();

        expect(await screen.findByText("Start with the unit, then the lab.")).toBeInTheDocument();
        expect(screen.getByText("High risk")).toBeInTheDocument();
        expect(shownTitles()).toEqual(["Study unit 4", "Finish the lab", "Read the RFC", "Buy a notebook"]);
        expect(screen.getByText("The exam is close")).toBeInTheDocument();
        expect(screen.getByText(/Overdue since/)).toBeInTheDocument();
        const outside = within(screen.getByRole("region", { name: "Not in the plan" }));
        expect(outside.getByText("Read the RFC")).toBeInTheDocument();
        expect(outside.queryByText("Study unit 4")).toBeNull();
        expect(getTodaysAnalysis).toHaveBeenCalledOnce();
    });

    it("sorts only by subject", async () => {
        renderInApp(<DashboardPage />);
        await screen.findByText("Finish the lab");
        expect(screen.getByTitle("Sort tasks by priority")).toBeInTheDocument();
        openPlan();
        expect(screen.queryByTitle("Sort tasks by priority")).toBeNull();
    });

    it("asks for a plan when there is none, and marks the selector until it is opened", async () => {
        renderInApp(<DashboardPage />);
        await screen.findByText("Finish the lab");
        openPlan();
        let finish!: (plan: SmartCheckAiData) => void;
        vi.mocked(pollForAnalysis).mockReturnValue(new Promise(resolve => { finish = resolve; }));
        fireEvent.click(screen.getByRole("button", { name: "Ask for the plan" }));
        expect(await screen.findByText(/SmartCheck is putting your tasks in order/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "By subject" }));
        expect(shownTitles()).toHaveLength(4);
        await waitFor(() => expect(pollForAnalysis).toHaveBeenCalled());
        finish(plan);

        expect(await screen.findByText("There is a new plan")).toBeInTheDocument();
        expect(screen.queryByText("High risk")).toBeNull();
        openPlan();
        expect(screen.getByText("High risk")).toBeInTheDocument();
        expect(screen.queryByText("There is a new plan")).toBeNull();
    });

    it("explains why a plan can't be asked for with nothing pending", async () => {
        vi.mocked(getSubjectsWithTasks).mockResolvedValue([makeSubject(1, "Networks", [])]);
        renderInApp(<DashboardPage />);
        await screen.findByText("Nothing pending here.");
        openPlan();
        expect(screen.getByRole("button", { name: "Ask for the plan" })).toBeDisabled();
        expect(screen.getByText("Add a pending task to be able to ask for it.")).toBeInTheDocument();
    });
});
