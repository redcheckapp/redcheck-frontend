import { isAxiosError } from "axios";
import api from "./axiosConfig";
import type { DayHistory, DayHistoryBounds } from "../types";

// Read-only on purpose: past days are final snapshots, and the backend only
// serves GETs for them. Nothing here (or anywhere) can change one.

export const getHistoryBounds = async (): Promise<DayHistoryBounds> => {
    const response = await api.get("/tasks/history");
    return response.data;
};

// A snapshot never changes once stored, so each day is fetched at most once
// per session: the cache keeps the promise (so a prefetch and a real request
// for the same day share one call) and only forgets a day whose request failed.
// null = the backend has no snapshot for that day (404).
const dayCache = new Map<string, Promise<DayHistory | null>>();

export const getDayHistory = (date: string): Promise<DayHistory | null> => {
    const cached = dayCache.get(date);
    if (cached) return cached;

    const request = api.get(`/tasks/history/${date}`)
        .then(response => response.data as DayHistory)
        .catch(error => {
            if (isAxiosError(error) && error.response?.status === 404) return null;
            dayCache.delete(date);
            throw error;
        });
    dayCache.set(date, request);
    return request;
};
