import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { LanguageProvider } from "../context/LanguageContext";
import { ThemeProvider } from "../context/ThemeContext";
import { NotesModal } from "./NotesModal";
import { createNote, getNotes, updateNote } from "../api/noteApi";
import type { NoteResponse } from "../types";

vi.mock("../api/noteApi");

const makeNote = (id: number, content: string): NoteResponse => ({
    id,
    content,
    createdAt: "2026-12-05T10:00:00",
    updatedAt: "2026-12-05T10:00:00",
});

const renderModal = (onClose = vi.fn()) => {
    render(
        <LanguageProvider>
            <ThemeProvider>
                <NotesModal isOpen onClose={onClose} />
            </ThemeProvider>
        </LanguageProvider>
    );
    return onClose;
};

// The dimmed backdrop: the parent of the dialog's card.
const backdrop = () => screen.getByRole("heading", { name: "Notes" }).closest(".rounded-t-3xl")!.parentElement!;
const clickBackdrop = () => {
    fireEvent.mouseDown(backdrop());
    fireEvent.click(backdrop());
};

describe("NotesModal", () => {
    beforeEach(() => {
        vi.mocked(getNotes).mockReset();
        vi.mocked(createNote).mockReset();
        vi.mocked(updateNote).mockReset();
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
        fireEvent.change(screen.getByRole("textbox", { name: "Note" }), {
            target: { value: "Algebra III and Stochastics" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        await waitFor(() => expect(createNote).toHaveBeenCalledWith({ content: "Algebra III and Stochastics" }));
        // Saving shows the note, rendered.
        expect(await screen.findByText("Algebra III and Stochastics")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
    });

    it("disables Save while the note is blank", async () => {
        vi.mocked(getNotes).mockResolvedValue([]);
        renderModal();

        fireEvent.click(await screen.findByText("New note"));
        const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
        expect(save.disabled).toBe(true);

        fireEvent.change(screen.getByRole("textbox", { name: "Note" }), { target: { value: "   " } });
        expect(save.disabled).toBe(true);
        expect(createNote).not.toHaveBeenCalled();
    });

    it("lists a Markdown note by its plain first line", async () => {
        vi.mocked(getNotes).mockResolvedValue([makeNote(1, "## **Weekend** priorities\n- [ ] gym")]);
        renderModal();
        expect(await screen.findByText("Weekend priorities")).toBeTruthy();
    });

    it("opens a note rendered, and edits it from there", async () => {
        vi.mocked(getNotes).mockResolvedValue([makeNote(1, "## Weekend\n- [ ] gym")]);
        renderModal();

        fireEvent.click(await screen.findByText("Weekend"));
        expect(screen.getByRole("heading", { name: "Weekend" })).toBeTruthy();
        expect(screen.queryByRole("textbox")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Edit" }));
        expect((screen.getByRole("textbox", { name: "Note" }) as HTMLTextAreaElement).value).toBe("## Weekend\n- [ ] gym");

        // Cancel goes back to the rendered note, Back to the list.
        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        fireEvent.click(screen.getByRole("button", { name: "Back to notes" }));
        expect(screen.getByText("New note")).toBeTruthy();
    });

    it("ticks a checklist item while reading and saves it at once", async () => {
        vi.mocked(getNotes).mockResolvedValue([makeNote(1, "Weekend\n- [ ] gym\n- [ ] shop")]);
        vi.mocked(updateNote).mockImplementation(async (id, { content }) => makeNote(id, content));
        renderModal();

        fireEvent.click(await screen.findByText("Weekend"));
        const [gym] = screen.getAllByRole("checkbox") as HTMLInputElement[];
        fireEvent.click(gym);

        expect(updateNote).toHaveBeenCalledWith(1, { content: "Weekend\n- [x] gym\n- [ ] shop" });
        await waitFor(() => expect((screen.getAllByRole("checkbox")[0] as HTMLInputElement).checked).toBe(true));
    });

    it("closes on a click outside on the list and on a rendered note", async () => {
        vi.mocked(getNotes).mockResolvedValue([makeNote(1, "Weekend")]);
        const onClose = renderModal();
        await screen.findByText("Weekend");

        // A click inside the card doesn't count.
        fireEvent.mouseDown(screen.getByText("New note"));
        fireEvent.click(screen.getByText("Weekend"));
        expect(onClose).not.toHaveBeenCalled();

        clickBackdrop();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("stays open on a click outside while writing or editing a note", async () => {
        vi.mocked(getNotes).mockResolvedValue([makeNote(1, "Weekend")]);
        const onClose = renderModal();

        fireEvent.click(await screen.findByText("New note"));
        clickBackdrop();
        expect(onClose).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        fireEvent.click(screen.getByText("Weekend"));
        fireEvent.click(screen.getByRole("button", { name: "Edit" }));
        clickBackdrop();
        expect(onClose).not.toHaveBeenCalled();
    });

    it("doesn't close when a text selection ends outside", async () => {
        vi.mocked(getNotes).mockResolvedValue([makeNote(1, "Weekend")]);
        const onClose = renderModal();
        await screen.findByText("Weekend");
        fireEvent.mouseDown(screen.getByText("Weekend"));
        fireEvent.click(backdrop());
        expect(onClose).not.toHaveBeenCalled();
    });

    it("puts the box back when that save fails", async () => {
        vi.mocked(getNotes).mockResolvedValue([makeNote(1, "Weekend\n- [ ] gym")]);
        vi.mocked(updateNote).mockRejectedValue(new Error("offline"));
        renderModal();

        fireEvent.click(await screen.findByText("Weekend"));
        fireEvent.click(screen.getByRole("checkbox"));

        await waitFor(() => expect(updateNote).toHaveBeenCalled());
        await waitFor(() => expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(false));
    });
});
