import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { LanguageProvider } from "../context/LanguageContext";
import { ThemeProvider } from "../context/ThemeContext";
import { NotesModal } from "./NotesModal";
import { createNote, getNotes } from "../api/noteApi";
import type { NoteResponse } from "../types";

vi.mock("../api/noteApi");

const makeNote = (id: number, content: string): NoteResponse => ({
    id,
    content,
    createdAt: "2026-12-05T10:00:00",
    updatedAt: "2026-12-05T10:00:00",
});

const renderModal = () =>
    render(
        <LanguageProvider>
            <ThemeProvider>
                <NotesModal isOpen onClose={vi.fn()} />
            </ThemeProvider>
        </LanguageProvider>
    );

describe("NotesModal", () => {
    beforeEach(() => {
        vi.mocked(getNotes).mockReset();
        vi.mocked(createNote).mockReset();
    });

    it("shows the empty state when there are no notes", async () => {
        vi.mocked(getNotes).mockResolvedValue([]);
        renderModal();
        expect(await screen.findByText("No notes yet")).toBeTruthy();
    });

    it("lists the notes by their first line", async () => {
        vi.mocked(getNotes).mockResolvedValue([
            makeNote(1, "Weekend priorities\nAlgebra III and Stochastics"),
            makeNote(2, "Buy a new notebook"),
        ]);
        renderModal();
        expect(await screen.findByText("Weekend priorities")).toBeTruthy();
        expect(screen.getByText("Buy a new notebook")).toBeTruthy();
        expect(screen.queryByText("No notes yet")).toBeNull();
    });

    it("creates a note with the typed content", async () => {
        vi.mocked(getNotes).mockResolvedValue([]);
        vi.mocked(createNote).mockResolvedValue(makeNote(3, "Algebra III and Stochastics"));
        renderModal();

        fireEvent.click(await screen.findByText("New note"));
        fireEvent.change(screen.getByPlaceholderText("Write here..."), {
            target: { value: "Algebra III and Stochastics" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        await waitFor(() => expect(createNote).toHaveBeenCalledWith({ content: "Algebra III and Stochastics" }));
        expect(await screen.findByText("Algebra III and Stochastics")).toBeTruthy();
    });

    it("disables Save while the note is blank", async () => {
        vi.mocked(getNotes).mockResolvedValue([]);
        renderModal();

        fireEvent.click(await screen.findByText("New note"));
        const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
        expect(save.disabled).toBe(true);

        fireEvent.change(screen.getByPlaceholderText("Write here..."), { target: { value: "   " } });
        expect(save.disabled).toBe(true);
        expect(createNote).not.toHaveBeenCalled();
    });
});
