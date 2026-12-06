import { describe, it, expect, vi, beforeEach } from "vitest";
import { AxiosError, AxiosHeaders } from "axios";
import api from "./axiosConfig";
import { getDayHistory } from "./historyApi";

vi.mock("./axiosConfig", () => ({ default: { get: vi.fn() } }));

const notFound = () => new AxiosError("Not found", "ERR_BAD_REQUEST", undefined, undefined, {
    status: 404, statusText: "Not Found", data: null, headers: {}, config: { headers: new AxiosHeaders() },
});

describe("getDayHistory", () => {
    beforeEach(() => {
        vi.mocked(api.get).mockReset();
    });

    it("fetches a day once and serves it from the cache after", async () => {
        vi.mocked(api.get).mockResolvedValue({ data: { date: "2026-12-01" } });
        await getDayHistory("2026-12-01");
        await getDayHistory("2026-12-01");
        expect(api.get).toHaveBeenCalledTimes(1);
        expect(api.get).toHaveBeenCalledWith("/tasks/history/2026-12-01");
    });

    it("returns null for a day without a snapshot", async () => {
        vi.mocked(api.get).mockRejectedValue(notFound());
        expect(await getDayHistory("2026-12-02")).toBeNull();
    });

    it("forgets a failed request so it can be retried", async () => {
        vi.mocked(api.get).mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ data: { date: "2026-12-03" } });
        await expect(getDayHistory("2026-12-03")).rejects.toThrow("offline");
        expect(await getDayHistory("2026-12-03")).toEqual({ date: "2026-12-03" });
    });
});
