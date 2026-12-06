import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { Bold, Code, Heading, HelpCircle, Italic, Link, List, ListChecks, ListOrdered, Quote, Table } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { applyFormat, continueList, insertTable, type Edit, type NoteFormat } from "../utils/noteMarkdown";
import { NoteMarkdown } from "./NoteMarkdown";

interface NoteEditorProps {
    value: string;
    onChange: (value: string) => void;
    maxLength: number;
    autoFocus?: boolean;
}

const translations = {
    es: {
        lblNote: "Nota",
        toolbar: "Formato",
        phNote: "Escribe aquí... (admite Markdown)",
        column: "Columna",
        write: "Escribir",
        preview: "Vista previa",
        previewEmpty: "Nada que mostrar todavía.",
        help: "Ayuda de formato",
        helpTitle: "Formato rápido",
        helpHint: "Escribe así a la izquierda y se verá como a la derecha. También puedes usar los botones.",
        formats: {
            bold: "Negrita", italic: "Cursiva", heading: "Título", bullet: "Lista", numbered: "Lista numerada",
            checklist: "Lista de tareas", link: "Enlace", quote: "Cita", code: "Código", table: "Tabla",
        },
        cheats: [
            ["**negrita**", "**negrita**"],
            ["_cursiva_", "_cursiva_"],
            ["## Título", "**Título**"],
            ["- elemento", "• elemento"],
            ["1. primero", "1. primero"],
            ["- [ ] tarea", "☐ tarea"],
            ["[texto](https://…)", "[texto](https://example.com)"],
            ["> cita", "> cita"],
            ["| a | b |", "Tabla (botón de la barra)"],
        ],
    },
    en: {
        lblNote: "Note",
        toolbar: "Formatting",
        phNote: "Write here... (Markdown works)",
        column: "Column",
        write: "Write",
        preview: "Preview",
        previewEmpty: "Nothing to preview yet.",
        help: "Formatting help",
        helpTitle: "Quick formatting",
        helpHint: "Type it like the left side and it shows like the right. The buttons do it for you too.",
        formats: {
            bold: "Bold", italic: "Italic", heading: "Heading", bullet: "List", numbered: "Numbered list",
            checklist: "Checklist", link: "Link", quote: "Quote", code: "Code", table: "Table",
        },
        cheats: [
            ["**bold**", "**bold**"],
            ["_italic_", "_italic_"],
            ["## Heading", "**Heading**"],
            ["- item", "• item"],
            ["1. first", "1. first"],
            ["- [ ] task", "☐ task"],
            ["[text](https://…)", "[text](https://example.com)"],
            ["> quote", "> quote"],
            ["| a | b |", "Table (button in the bar)"],
        ],
    },
};

type ToolbarAction = NoteFormat | "table";

const TOOLBAR: { format: ToolbarAction; icon: typeof Bold; shortcut?: string }[] = [
    { format: "bold", icon: Bold, shortcut: "B" },
    { format: "italic", icon: Italic, shortcut: "I" },
    { format: "heading", icon: Heading },
    { format: "bullet", icon: List },
    { format: "numbered", icon: ListOrdered },
    { format: "checklist", icon: ListChecks },
    { format: "link", icon: Link, shortcut: "K" },
    { format: "quote", icon: Quote },
    { format: "code", icon: Code },
    { format: "table", icon: Table },
];

const SHORTCUTS: Record<string, NoteFormat> = { b: "bold", i: "italic", k: "link" };

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

// Applies an edit to the textarea as the browser's own text insertion, so
// Ctrl+Z undoes a toolbar change like it undoes typing. Only the part that
// changed is replaced. Falls back to setting the value where execCommand
// isn't available (it's deprecated, but still the only way to keep undo).
const insertAsTyping = (textarea: HTMLTextAreaElement, before: string, after: string): boolean => {
    let prefix = 0;
    while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix++;
    let suffix = 0;
    while (
        suffix < before.length - prefix && suffix < after.length - prefix &&
        before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
    ) suffix++;
    const inserted = after.slice(prefix, after.length - suffix);
    textarea.focus();
    textarea.setSelectionRange(prefix, before.length - suffix);
    try {
        const ok = typeof document.execCommand === "function" &&
            (inserted ? document.execCommand("insertText", false, inserted) : document.execCommand("delete"));
        return Boolean(ok) && textarea.value === after;
    } catch {
        return false;
    }
};

// The note editor: a Markdown textarea with help for people who don't know
// Markdown (toolbar, shortcuts, lists that continue on Enter, a preview and
// a cheat sheet). The rules live in utils/noteMarkdown.ts.
export const NoteEditor = ({ value, onChange, maxLength, autoFocus = false }: NoteEditorProps) => {
    const { language } = useLanguage();
    const t = translations[language as keyof typeof translations];
    const [tab, setTab] = useState<"write" | "preview">("write");
    const [helpOpen, setHelpOpen] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    // Where the selection goes once the new value has rendered.
    const pendingSelection = useRef<[number, number] | null>(null);

    useLayoutEffect(() => {
        const selection = pendingSelection.current;
        const textarea = textareaRef.current;
        if (!selection || !textarea) return;
        pendingSelection.current = null;
        textarea.focus();
        textarea.setSelectionRange(selection[0], selection[1]);
    }, [value]);

    const apply = (edit: Edit) => {
        const textarea = textareaRef.current;
        if (!textarea || edit.content.length > maxLength) return;
        pendingSelection.current = [edit.selectionStart, edit.selectionEnd];
        if (edit.content === value) {
            textarea.focus();
            textarea.setSelectionRange(edit.selectionStart, edit.selectionEnd);
            pendingSelection.current = null;
            return;
        }
        // On success the browser fires input, which calls onChange itself.
        if (!insertAsTyping(textarea, value, edit.content)) onChange(edit.content);
    };

    const format = (kind: ToolbarAction) => {
        const textarea = textareaRef.current;
        if (!textarea) return;
        apply(kind === "table"
            ? insertTable(value, textarea.selectionStart, textarea.selectionEnd, t.column)
            : applyFormat(value, textarea.selectionStart, textarea.selectionEnd, kind));
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        const target = e.currentTarget;
        if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
            const kind = SHORTCUTS[e.key.toLowerCase()];
            if (kind) {
                e.preventDefault();
                format(kind);
            }
            return;
        }
        if (e.key === "Enter" && !e.shiftKey && !e.altKey && target.selectionStart === target.selectionEnd) {
            const edit = continueList(value, target.selectionStart);
            if (edit) {
                e.preventDefault();
                apply(edit);
            }
        }
    };

    // Escape closes the cheat sheet only; the modal's own Escape listener
    // is on window, so stopping it here keeps the modal open.
    const handleEditorKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === "Escape" && helpOpen) {
            e.stopPropagation();
            setHelpOpen(false);
        }
    };

    const tabClass = (active: boolean) =>
        `px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors duration-200 ${
            active
                ? "bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 shadow-sm"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
        }`;
    const toolClass = "shrink-0 flex items-center justify-center w-8 h-8 rounded-lg text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-95 transition-all duration-150";
    const mod = isMac ? "⌘" : "Ctrl+";

    return (
        <div className="flex flex-col gap-2 min-h-0" onKeyDown={handleEditorKeyDown}>
            <div className="flex items-center justify-between gap-2 px-0.5">
                <div role="tablist" className="flex items-center gap-0.5 p-0.5 rounded-xl bg-gray-100 dark:bg-gray-800">
                    <button type="button" role="tab" aria-selected={tab === "write"} onClick={() => setTab("write")} className={tabClass(tab === "write")}>
                        {t.write}
                    </button>
                    <button type="button" role="tab" aria-selected={tab === "preview"} onClick={() => setTab("preview")} className={tabClass(tab === "preview")}>
                        {t.preview}
                    </button>
                </div>
                <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-gray-400 dark:text-gray-600 tabular-nums">{value.length}/{maxLength}</span>
                    <button
                        type="button"
                        onClick={() => setHelpOpen(open => !open)}
                        aria-label={t.help}
                        aria-expanded={helpOpen}
                        title={t.help}
                        className={`${toolClass} ${helpOpen ? "text-gray-900 dark:text-gray-100 bg-gray-100 dark:bg-gray-800" : ""}`}
                    >
                        <HelpCircle size={16} />
                    </button>
                </div>
            </div>

            {helpOpen && (
                <div role="region" aria-label={t.helpTitle} className="rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/40 p-3 animate-soft-fade">
                    <p className="text-xs font-bold text-gray-700 dark:text-gray-200">{t.helpTitle}</p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 mb-2">{t.helpHint}</p>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                        {t.cheats.map(([syntax, result]) => (
                            <div key={syntax} className="contents">
                                <dt><code className="font-mono text-gray-600 dark:text-gray-300">{syntax}</code></dt>
                                <dd className="text-gray-700 dark:text-gray-200">
                                    <NoteMarkdown content={result} className="text-xs [&_p]:my-0 [&_blockquote]:my-0" />
                                </dd>
                            </div>
                        ))}
                    </dl>
                </div>
            )}

            {tab === "write" ? (
                <>
                    <div role="toolbar" aria-label={t.toolbar}className="flex items-center gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-0.5">
                        {TOOLBAR.map(({ format: kind, icon: Icon, shortcut }) => {
                            const label = t.formats[kind];
                            return (
                                <button
                                    key={kind}
                                    type="button"
                                    // Keeps the textarea's selection while clicking.
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => format(kind)}
                                    aria-label={label}
                                    title={shortcut ? `${label} (${mod}${shortcut})` : label}
                                    className={toolClass}
                                >
                                    <Icon size={16} strokeWidth={2.25} />
                                </button>
                            );
                        })}
                    </div>
                    <textarea
                        ref={textareaRef}
                        value={value}
                        onChange={(e) => onChange(e.target.value.slice(0, maxLength))}
                        onKeyDown={handleKeyDown}
                        placeholder={t.phNote}
                        aria-label={t.lblNote}
                        rows={10}
                        autoFocus={autoFocus}
                        className="w-full md:min-h-[24rem]bg-gray-50 dark:bg-gray-800/60 border border-transparent text-gray-800 dark:text-gray-100 rounded-xl p-3 text-sm font-mono leading-relaxed placeholder:font-sans placeholder:text-gray-500 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-red-300/70 dark:focus:ring-red-500/40 focus:bg-white dark:focus:bg-gray-900 focus:border-red-200 dark:focus:border-red-900/50 transition-all duration-200 resize-none"
                    />
                </>
            ) : (
                <div role="tabpanel" aria-label={t.preview} className="min-h-[15rem] md:min-h-[24rem] max-h-[50vh] md:max-h-[60vh] overflow-y-auto rounded-xl border border-gray-100 dark:border-gray-800 p-3">
                    {value.trim()
                        ? <NoteMarkdown content={value} />
                        : <p className="text-sm text-gray-400 dark:text-gray-500">{t.previewEmpty}</p>}
                </div>
            )}
        </div>
    );
};
