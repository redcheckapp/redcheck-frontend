// Pure Markdown helpers for notes: the editor's toolbar formats and list
// continuation, ticking a checklist line from the rendered note, and the
// plain first line the list shows. Positions are string offsets, like a
// textarea's selectionStart/selectionEnd; lines are 1-based, like the
// source positions react-markdown reports.

export type NoteFormat =
    | "bold" | "italic" | "code" | "link"
    | "heading" | "bullet" | "numbered" | "checklist" | "quote";

export interface Edit {
    content: string;
    selectionStart: number;
    selectionEnd: number;
}

const INLINE_MARKERS: Record<"bold" | "italic" | "code", string> = {
    bold: "**",
    // `_` rather than `*`, so italic can't be mistaken for half of a bold.
    italic: "_",
    code: "`",
};

// Any block prefix a line can have, so switching between formats replaces
// the old one instead of stacking them ("- 1. item").
const ANY_BLOCK_PREFIX = /^(#{1,6} |> |[-*+] \[[ xX]\] |[-*+] |\d+\. )/;

const BLOCK_PREFIX_OF: Record<"heading" | "bullet" | "numbered" | "checklist" | "quote", RegExp> = {
    heading: /^#{1,6} /,
    bullet: /^[-*+] (?!\[[ xX]\] )/,
    numbered: /^\d+\. /,
    checklist: /^[-*+] \[[ xX]\] /,
    quote: /^> /,
};

const blockPrefix = (format: keyof typeof BLOCK_PREFIX_OF, index: number) => {
    switch (format) {
        case "heading": return "## ";
        case "bullet": return "- ";
        case "numbered": return `${index + 1}. `;
        case "checklist": return "- [ ] ";
        case "quote": return "> ";
    }
};

const toggleInline = (content: string, start: number, end: number, marker: string): Edit => {
    const n = marker.length;
    const selected = content.slice(start, end);
    // Markers just outside the selection: unwrap them.
    if (content.slice(start - n, start) === marker && content.slice(end, end + n) === marker && start >= n) {
        return {
            content: content.slice(0, start - n) + selected + content.slice(end + n),
            selectionStart: start - n,
            selectionEnd: end - n,
        };
    }
    // Markers inside the selection: unwrap them.
    if (selected.length >= 2 * n && selected.startsWith(marker) && selected.endsWith(marker)) {
        const inner = selected.slice(n, selected.length - n);
        return {
            content: content.slice(0, start) + inner + content.slice(end),
            selectionStart: start,
            selectionEnd: start + inner.length,
        };
    }
    // Wrap; with nothing selected the cursor lands between the markers.
    return {
        content: content.slice(0, start) + marker + selected + marker + content.slice(end),
        selectionStart: start + n,
        selectionEnd: end + n,
    };
};

const LINK = /^\[([^\]]*)\]\(([^)]*)\)$/;
const URL_PLACEHOLDER = "https://";

const toggleLink = (content: string, start: number, end: number): Edit => {
    const selected = content.slice(start, end);
    const existing = LINK.exec(selected);
    if (existing) {
        const text = existing[1];
        return { content: content.slice(0, start) + text + content.slice(end), selectionStart: start, selectionEnd: start + text.length };
    }
    const inserted = `[${selected}](${URL_PLACEHOLDER})`;
    const next = content.slice(0, start) + inserted + content.slice(end);
    if (!selected) {
        // Cursor inside the brackets, to type the link's text.
        return { content: next, selectionStart: start + 1, selectionEnd: start + 1 };
    }
    // The URL placeholder selected, to type over it.
    const urlStart = start + selected.length + 3;
    return { content: next, selectionStart: urlStart, selectionEnd: urlStart + URL_PLACEHOLDER.length };
};

const toggleBlock = (content: string, start: number, end: number, format: keyof typeof BLOCK_PREFIX_OF): Edit => {
    const blockStart = content.lastIndexOf("\n", start - 1) + 1;
    // A selection ending right at the start of a line doesn't include it.
    const effectiveEnd = end > start && content[end - 1] === "\n" ? end - 1 : end;
    const nextBreak = content.indexOf("\n", effectiveEnd);
    const blockEnd = nextBreak === -1 ? content.length : nextBreak;

    const lines = content.slice(blockStart, blockEnd).split("\n");
    const single = lines.length === 1;
    const formatted = (line: string) => BLOCK_PREFIX_OF[format].test(line);
    const counts = (line: string) => single || line.trim() !== "";
    const removing = lines.filter(counts).every(formatted);

    let index = 0;
    let firstDelta = 0;
    const changed = lines.map((line, i) => {
        if (!counts(line)) return line;
        const bare = removing ? line.replace(BLOCK_PREFIX_OF[format], "") : line.replace(ANY_BLOCK_PREFIX, "");
        const next = removing ? bare : blockPrefix(format, index++) + bare;
        if (i === 0) firstDelta = next.length - line.length;
        return next;
    });
    const replaced = changed.join("\n");
    const totalDelta = replaced.length - (blockEnd - blockStart);

    return {
        content: content.slice(0, blockStart) + replaced + content.slice(blockEnd),
        selectionStart: Math.max(blockStart, start + firstDelta),
        selectionEnd: Math.max(blockStart, end + totalDelta),
    };
};

// Applies a toolbar format to the selection: inline formats wrap it (or
// unwrap it if already formatted), block formats prefix every line it
// touches (or remove the prefix if every line already has it).
export const applyFormat = (content: string, selectionStart: number, selectionEnd: number, format: NoteFormat): Edit => {
    const start = Math.min(selectionStart, selectionEnd);
    const end = Math.max(selectionStart, selectionEnd);
    switch (format) {
        case "bold":
        case "italic":
        case "code":
            return toggleInline(content, start, end, INLINE_MARKERS[format]);
        case "link":
            return toggleLink(content, start, end);
        default:
            return toggleBlock(content, start, end, format);
    }
};

// Inserts a 2x2 table as its own block after the selection (the selected
// text is kept), separated by blank lines so Markdown sees a table, with
// the first header cell selected to type over. `header` is the localized
// word for a column ("Column" -> "Column 1", "Column 2").
export const insertTable = (content: string, selectionStart: number, selectionEnd: number, header: string): Edit => {
    const at = Math.max(selectionStart, selectionEnd);
    const before = content.slice(0, at);
    const after = content.slice(at);
    const lead = before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const trail = after === "" || after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
    const first = `${header} 1`;
    const table = `| ${first} | ${header} 2 |\n| --- | --- |\n|  |  |`;
    const cell = at + lead.length + 2;
    return {
        content: before + lead + table + trail + after,
        selectionStart: cell,
        selectionEnd: cell + first.length,
    };
};

const LIST_ITEM =/^(\s*)([-*+] \[[ xX]\] |([-*+]) |(\d+)\. )(.*)$/;

// Enter inside a list item: starts the next item (numbers count up, new
// checklist items are unticked), or ends the list on an empty item. null
// when the cursor isn't in a list item's text, so Enter does its usual thing.
export const continueList = (content: string, cursor: number): Edit | null => {
    const lineStart = content.lastIndexOf("\n", cursor - 1) + 1;
    const nextBreak = content.indexOf("\n", cursor);
    const lineEnd = nextBreak === -1 ? content.length : nextBreak;
    const match = LIST_ITEM.exec(content.slice(lineStart, lineEnd));
    if (!match) return null;

    const [, indent, prefix, bullet, number, text] = match;
    const prefixEnd = lineStart + indent.length + prefix.length;
    if (cursor < prefixEnd) return null;

    if (text.trim() === "") {
        // Empty item: Enter leaves the list, dropping the empty prefix.
        return {
            content: content.slice(0, lineStart) + indent + content.slice(lineEnd),
            selectionStart: lineStart + indent.length,
            selectionEnd: lineStart + indent.length,
        };
    }

    const nextPrefix = number !== undefined ? `${Number(number) + 1}. `
        : bullet !== undefined ? `${bullet} `
        : `${prefix[0]} [ ] `;
    const inserted = `\n${indent}${nextPrefix}`;
    const position = cursor + inserted.length;
    return {
        content: content.slice(0, cursor) + inserted + content.slice(cursor),
        selectionStart: position,
        selectionEnd: position,
    };
};

const TASK_BOX = /^(\s*(?:[-*+]|\d+\.)\s+)\[([ xX])\]/;

// Flips a checklist item's box on the given 1-based line. Anything else is
// left as it is.
export const toggleTaskAtLine = (content: string, line: number): string => {
    const lines = content.split("\n");
    const current = lines[line - 1];
    if (current === undefined) return content;
    const match = TASK_BOX.exec(current);
    if (!match) return content;
    const ticked = match[2] !== " ";
    lines[line - 1] = current.replace(TASK_BOX, `${match[1]}[${ticked ? " " : "x"}]`);
    return lines.join("\n");
};

// The first non-empty line, without Markdown syntax: what the notes list
// shows as each note's title.
export const plainFirstLine = (content: string): string => {
    const line = content.split("\n").find(l => l.trim())?.trim() ?? "";
    let text = line;
    let previous;
    do {
        previous = text;
        text = text.replace(ANY_BLOCK_PREFIX, "").trimStart();
    } while (text !== previous);
    text = text
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/(\*\*|__|~~|`)/g, "")
        .replace(/(^|[^\w*])[*_]([^*_\s][^*_]*?)[*_](?=[^\w*]|$)/g, "$1$2")
        .trim();
    return text || line;
};
