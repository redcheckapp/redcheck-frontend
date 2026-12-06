import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { useState } from "react";
import { LanguageProvider } from "../context/LanguageContext";
import { NoteEditor } from "./NoteEditor";

const Harness = ({ initial }: { initial: string }) => {
    const [value, setValue] = useState(initial);
    return <NoteEditor value={value} onChange={setValue} maxLength={5000} />;
};

const renderEditor = (initial = "") => {
    render(
        <LanguageProvider>
            <Harness initial={initial} />
        </LanguageProvider>
    );
    return screen.getByRole("textbox", { name: "Note" }) as HTMLTextAreaElement;
};

const select = (textarea: HTMLTextAreaElement, start: number, end = start) => {
    textarea.focus();
    textarea.setSelectionRange(start, end);
};

describe("NoteEditor", () => {
    afterEach(() => vi.restoreAllMocks());

    it("formats the selection from the toolbar and undoes it on a second press", () => {
        const textarea = renderEditor("buy milk");
        select(textarea, 4, 8);
        fireEvent.click(screen.getByRole("button", { name: "Bold" }));
        expect(textarea.value).toBe("buy **milk**");

        select(textarea, 6, 10);
        fireEvent.click(screen.getByRole("button", { name: "Bold" }));
        expect(textarea.value).toBe("buy milk");
    });

    it("turns lines into a checklist", () => {
        const textarea = renderEditor("gym\nshop");
        select(textarea, 0, 8);
        fireEvent.click(screen.getByRole("button", { name: "Checklist" }));
        expect(textarea.value).toBe("- [ ] gym\n- [ ] shop");
    });

    it("inserts a table from the toolbar", () => {
        const textarea = renderEditor("Plan");
        select(textarea, 4);
        fireEvent.click(screen.getByRole("button", { name: "Table" }));
        expect(textarea.value).toBe("Plan\n\n| Column 1 | Column 2 |\n| --- | --- |\n|  |  |");
    });

    it("says discreetly that Markdown works", () => {
        const textarea = renderEditor();
        expect(textarea.placeholder).toMatch(/Markdown/);
    });

    it("has the shortcuts in the buttons' titles", () => {
        renderEditor();
        expect(screen.getByRole("button", { name: "Bold" }).getAttribute("title")).toMatch(/B\)$/);
        expect(screen.getByRole("button", { name: "Link" }).getAttribute("title")).toMatch(/K\)$/);
    });

    it("formats with Ctrl+B, Ctrl+I and Ctrl+K", () => {
        const textarea = renderEditor("word");
        select(textarea, 0, 4);
        fireEvent.keyDown(textarea, { key: "i", ctrlKey: true });
        expect(textarea.value).toBe("_word_");

        select(textarea, 1, 5);
        fireEvent.keyDown(textarea, { key: "b", ctrlKey: true });
        expect(textarea.value).toBe("_**word**_");

        select(textarea, 0, 0);
        fireEvent.keyDown(textarea, { key: "k", metaKey: true });
        expect(textarea.value).toBe("[](https://)_**word**_");
    });

    it("continues a list on Enter and ends it on an empty item", () => {
        const textarea = renderEditor("- milk");
        select(textarea, 6);
        fireEvent.keyDown(textarea, { key: "Enter" });
        expect(textarea.value).toBe("- milk\n- ");

        select(textarea, textarea.value.length);
        fireEvent.keyDown(textarea, { key: "Enter" });
        expect(textarea.value).toBe("- milk\n");
    });

    it("leaves Enter alone outside a list", () => {
        const textarea = renderEditor("plain");
        select(textarea, 5);
        expect(fireEvent.keyDown(textarea, { key: "Enter" })).toBe(true);
        expect(textarea.value).toBe("plain");
    });

    it("previews the note rendered", () => {
        renderEditor("## Weekend\n- [ ] gym");
        fireEvent.click(screen.getByRole("tab", { name: "Preview" }));
        expect(screen.getByRole("heading", { name: "Weekend" })).toBeTruthy();
        expect(screen.getByRole("checkbox")).toBeDisabled();
        expect(screen.queryByRole("textbox")).toBeNull();

        fireEvent.click(screen.getByRole("tab", { name: "Write" }));
        expect((screen.getByRole("textbox", { name: "Note" }) as HTMLTextAreaElement).value).toBe("## Weekend\n- [ ] gym");
    });

    it("opens the cheat sheet and closes it with Escape without closing the modal", () => {
        const windowEscape = vi.fn();
        window.addEventListener("keydown", windowEscape);
        renderEditor();

        fireEvent.click(screen.getByRole("button", { name: "Formatting help" }));
        expect(screen.getByRole("region", { name: "Quick formatting" })).toBeTruthy();

        fireEvent.keyDown(screen.getByRole("button", { name: "Formatting help" }), { key: "Escape" });
        expect(screen.queryByRole("region", { name: "Quick formatting" })).toBeNull();
        expect(windowEscape).not.toHaveBeenCalled();

        // Closed, Escape goes on to the modal as before.
        fireEvent.keyDown(screen.getByRole("button", { name: "Formatting help" }), { key: "Escape" });
        expect(windowEscape).toHaveBeenCalled();
        window.removeEventListener("keydown", windowEscape);
    });

    it("toggles the cheat sheet with its button", () => {
        renderEditor();
        const help = screen.getByRole("button", { name: "Formatting help" });
        fireEvent.click(help);
        fireEvent.click(help);
        expect(screen.queryByRole("region", { name: "Quick formatting" })).toBeNull();
    });
});
