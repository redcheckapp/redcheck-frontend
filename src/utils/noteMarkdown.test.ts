import { describe, it, expect } from "vitest";
import { applyFormat, continueList, insertTable, plainFirstLine, toggleTaskAtLine, type Edit, type NoteFormat } from "./noteMarkdown";

// "a[b]c" marks the selection with brackets and "a|c" a collapsed cursor,
// so each case reads as before -> after.
const parse = (marked: string): Edit => {
    const cursor = marked.indexOf("|");
    if (cursor !== -1) {
        return { content: marked.slice(0, cursor) + marked.slice(cursor + 1), selectionStart: cursor, selectionEnd: cursor };
    }
    const start = marked.indexOf("[[");
    const end = marked.indexOf("]]");
    return { content: marked.slice(0, start) + marked.slice(start + 2, end) + marked.slice(end + 2), selectionStart: start, selectionEnd: end - 2 };
};
const show = ({ content, selectionStart, selectionEnd }: Edit) =>
    selectionStart === selectionEnd
        ? content.slice(0, selectionStart) + "|" + content.slice(selectionStart)
        : content.slice(0, selectionStart) + "[[" + content.slice(selectionStart, selectionEnd) + "]]" + content.slice(selectionEnd);
const format = (marked: string, kind: NoteFormat) => {
    const { content, selectionStart, selectionEnd } = parse(marked);
    return show(applyFormat(content, selectionStart, selectionEnd, kind));
};

describe("applyFormat: inline", () => {
    it("wraps the selection and unwraps it again", () => {
        expect(format("a [[word]] b", "bold")).toBe("a **[[word]]** b");
        expect(format("a **[[word]]** b", "bold")).toBe("a [[word]] b");
        expect(format("a [[**word**]] b", "bold")).toBe("a [[word]] b");
    });

    it("puts the cursor between the markers with nothing selected", () => {
        expect(format("a |b", "bold")).toBe("a **|**b");
        expect(format("a |b", "italic")).toBe("a _|_b");
        expect(format("a |b", "code")).toBe("a `|`b");
    });

    it("keeps italic and bold apart", () => {
        expect(format("**[[word]]**", "italic")).toBe("**_[[word]]_**");
        expect(format("_[[word]]_", "italic")).toBe("[[word]]");
    });
});

describe("applyFormat: link", () => {
    it("selects the URL placeholder around selected text", () => {
        expect(format("see [[docs]] now", "link")).toBe("see [docs]([[https://]]) now");
    });

    it("puts the cursor in the brackets with nothing selected", () => {
        expect(format("see |", "link")).toBe("see [|](https://)");
    });

    it("unwraps a selected link back to its text", () => {
        expect(format("see [[[docs](https://x.y)]] now", "link")).toBe("see [[docs]] now");
    });
});

describe("applyFormat: blocks", () => {
    it("prefixes the current line from a collapsed cursor", () => {
        expect(format("one\ntw|o", "heading")).toBe("one\n## tw|o");
        expect(format("tw|o", "quote")).toBe("> tw|o");
    });

    it("removes the prefix when the line already has it", () => {
        expect(format("## tw|o", "heading")).toBe("tw|o");
        expect(format("- [ ] tw|o", "checklist")).toBe("tw|o");
    });

    it("prefixes every touched line, numbering them and skipping blank ones", () => {
        const { content } = parse("[[a\nb\n\nc]]");
        expect(applyFormat(content, 0, content.length, "numbered").content).toBe("1. a\n2. b\n\n3. c");
        expect(applyFormat(content, 0, content.length, "bullet").content).toBe("- a\n- b\n\n- c");
        expect(applyFormat(content, 0, content.length, "checklist").content).toBe("- [ ] a\n- [ ] b\n\n- [ ] c");
    });

    it("toggles off only when every line has the format", () => {
        const mixed = "- a\nb";
        expect(applyFormat(mixed, 0, mixed.length, "bullet").content).toBe("- a\n- b");
        const all = "- a\n- b";
        expect(applyFormat(all, 0, all.length, "bullet").content).toBe("a\nb");
    });

    it("switches formats instead of stacking them", () => {
        expect(format("- it|em", "numbered")).toBe("1. it|em");
        expect(format("1. it|em", "checklist")).toBe("- [ ] it|em");
        expect(format("- [x] it|em", "bullet")).toBe("- it|em");
    });

    it("leaves the next line alone when the selection ends at its start", () => {
        const content = "a\nb";
        expect(applyFormat(content, 0, 2, "quote").content).toBe("> a\nb");
    });
});

describe("insertTable", () => {
    const table = (marked: string) => {
        const { content, selectionStart, selectionEnd } = parse(marked);
        return show(insertTable(content, selectionStart, selectionEnd, "Col"));
    };
    const TABLE = "| [[Col 1]] | Col 2 |\n| --- | --- |\n|  |  |";

    it("inserts a table selecting its first header cell", () => {
        expect(table("|")).toBe(TABLE);
    });

    it("keeps blank lines around it so it parses as a table", () => {
        expect(table("intro|")).toBe(`intro\n\n${TABLE}`);
        expect(table("intro\n|")).toBe(`intro\n\n${TABLE}`);
        expect(table("intro|\nnext")).toBe(`intro\n\n${TABLE}\n\nnext`);
        expect(table("intro\n\n|\n\nnext")).toBe(`intro\n\n${TABLE}\n\nnext`);
    });

    it("keeps the selected text and goes after it", () => {
        expect(table("[[keep]]")).toBe(`keep\n\n${TABLE}`);
    });
});

describe("continueList", () => {
    const enter = (marked: string) => {
        const { content, selectionStart } = parse(marked);
        const result = continueList(content, selectionStart);
        return result && show(result);
    };

    it("continues bullets, numbers and checklists", () => {
        expect(enter("- milk|")).toBe("- milk\n- |");
        expect(enter("* milk|")).toBe("* milk\n* |");
        expect(enter("2. milk|")).toBe("2. milk\n3. |");
        expect(enter("- [x] milk|")).toBe("- [x] milk\n- [ ] |");
        expect(enter("  - nested|")).toBe("  - nested\n  - |");
    });

    it("splits an item when Enter is in the middle", () => {
        expect(enter("- mi|lk")).toBe("- mi\n- |lk");
    });

    it("ends the list on an empty item", () => {
        expect(enter("- milk\n- |")).toBe("- milk\n|");
        expect(enter("- milk\n- [ ] |\nafter")).toBe("- milk\n|\nafter");
    });

    it("does nothing outside a list item's text", () => {
        expect(enter("plain|")).toBeNull();
        expect(enter("|- milk")).toBeNull();
    });
});

describe("toggleTaskAtLine", () => {
    it("flips the box on the given line only", () => {
        const content = "# Weekend\n- [ ] gym\n- [x] shop";
        expect(toggleTaskAtLine(content, 2)).toBe("# Weekend\n- [x] gym\n- [x] shop");
        expect(toggleTaskAtLine(content, 3)).toBe("# Weekend\n- [ ] gym\n- [ ] shop");
        expect(toggleTaskAtLine("1. [X] done", 1)).toBe("1. [ ] done");
    });

    it("leaves other lines and missing lines alone", () => {
        expect(toggleTaskAtLine("# Weekend\n- gym", 1)).toBe("# Weekend\n- gym");
        expect(toggleTaskAtLine("- [ ] gym", 5)).toBe("- [ ] gym");
    });
});

describe("plainFirstLine", () => {
    it("strips the syntax from the first non-empty line", () => {
        expect(plainFirstLine("\n## **Weekend** priorities\nmore")).toBe("Weekend priorities");
        expect(plainFirstLine("- [ ] call _mum_")).toBe("call mum");
        expect(plainFirstLine("> see [the docs](https://x.y) and `code`")).toBe("see the docs and code");
        expect(plainFirstLine("1. ~~old~~ new")).toBe("old new");
    });

    it("keeps plain text and snake_case as they are", () => {
        expect(plainFirstLine("Buy milk")).toBe("Buy milk");
        expect(plainFirstLine("rename my_var_name")).toBe("rename my_var_name");
    });

    it("falls back to the raw line when nothing is left", () => {
        expect(plainFirstLine("**")).toBe("**");
    });
});
