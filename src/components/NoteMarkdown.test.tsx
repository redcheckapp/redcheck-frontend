import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NoteMarkdown } from "./NoteMarkdown";

describe("NoteMarkdown", () => {
    it("renders headings, emphasis and lists", () => {
        render(<NoteMarkdown content={"# Weekend\n\n**gym** and _rest_\n\n- one\n- two\n\n1. first"} />);
        expect(screen.getByRole("heading", { name: "Weekend" })).toBeTruthy();
        expect(screen.getByText("gym").tagName).toBe("STRONG");
        expect(screen.getByText("rest").tagName).toBe("EM");
        expect(screen.getAllByRole("listitem").map(li => li.textContent)).toEqual(["one", "two", "first"]);
    });

    it("keeps the line breaks of a note written as plain text", () => {
        const { container } = render(<NoteMarkdown content={"buy milk\ncall mum\npay rent"} />);
        expect(container.querySelectorAll("br")).toHaveLength(2);
        expect(container.textContent).toContain("buy milk");
        expect(container.textContent).toContain("pay rent");
    });

    it("shows HTML as text, never as elements", () => {
        const { container } = render(<NoteMarkdown content={'<b>bold</b> <script>alert(1)</script> <img src="x" onerror="alert(1)">'} />);
        expect(container.querySelector("b, script, img")).toBeNull();
        expect(container.textContent).toContain("<b>bold</b>");
    });

    it("drops javascript: links and opens real ones in a new tab", () => {
        render(<NoteMarkdown content={"[bad](javascript:alert(1)) [good](https://example.com)"} />);
        expect(screen.getByText("bad").closest("a")).toBeNull();
        const good = screen.getByRole("link", { name: "good" });
        expect(good.getAttribute("href")).toBe("https://example.com");
        expect(good.getAttribute("target")).toBe("_blank");
        expect(good.getAttribute("rel")).toBe("noopener noreferrer");
    });

    it("never loads images, showing their alt text", () => {
        const { container } = render(<NoteMarkdown content={"![a cat](https://example.com/cat.png)"} />);
        expect(container.querySelector("img")).toBeNull();
        expect(screen.getByText("a cat")).toBeTruthy();
    });

    it("ticks a checklist item by its source line", () => {
        const onToggleTask = vi.fn();
        render(<NoteMarkdown content={"# Weekend\n\n- [ ] gym\n- [x] shop"} onToggleTask={onToggleTask} />);
        const [gym, shop] = screen.getAllByRole("checkbox") as HTMLInputElement[];
        expect(gym.checked).toBe(false);
        expect(shop.checked).toBe(true);
        fireEvent.click(shop);
        expect(onToggleTask).toHaveBeenCalledWith(4);
    });

    it("shows checkboxes that can't be ticked without a handler", () => {
        render(<NoteMarkdown content={"- [ ] gym"} />);
        expect(screen.getByRole("checkbox")).toBeDisabled();
    });

    it("renders tables", () => {
        render(<NoteMarkdown content={"| a | b |\n|---|---|\n| 1 | 2 |"} />);
        expect(screen.getByRole("table")).toBeTruthy();
        expect(screen.getAllByRole("cell").map(c => c.textContent)).toEqual(["1", "2"]);
    });
});
