import api from "./axiosConfig";
import type { NoteRequest, NoteResponse } from "../types";

// Most recently updated first (the backend orders them).
export const getNotes = async (): Promise<NoteResponse[]> => {
    const response = await api.get("/notes");
    return response.data;
};

export const createNote = async (data: NoteRequest): Promise<NoteResponse> => {
    const response = await api.post("/notes", data);
    return response.data;
};

export const updateNote = async (noteId: number, data: NoteRequest): Promise<NoteResponse> => {
    const response = await api.put(`/notes/${noteId}`, data);
    return response.data;
};

export const deleteNote = async (noteId: number): Promise<void> => {
    await api.delete(`/notes/${noteId}`);
};
