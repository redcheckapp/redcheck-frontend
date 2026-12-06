import { createContext, useContext, type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";

interface NoteMarkdownProps {
    content: string;
    // Ticking a checklist item; gets the item's 1-based source line. Left
    // out (the editor's preview), checkboxes are shown but can't be ticked.
    onToggleTask?: (line: number) => void;
    className?: string;
}

// Which source line the checklist item being rendered starts on. Set by
// `li`, read by its checkbox (`input`), since only the item's node carries
// a source position.
const TaskLineContext = createContext<number | null>(null);

const TaskCheckbox = ({ checked, onToggleTask }: { checked: boolean; onToggleTask?: (line: number) => void }) => {
    const line = useContext(TaskLineContext);
    const interactive = Boolean(onToggleTask) && line !== null;
    return (
        <input
            type="checkbox"
            checked={checked}
            disabled={!interactive}
            onChange={() => { if (interactive) onToggleTask!(line!); }}
            className="mr-2 -mt-0.5 align-middle w-4 h-4 accent-red-500 cursor-pointer disabled:cursor-default"
        />
    );
};

const components = (onToggleTask?: (line: number) => void): Components => ({
    h1: ({ children }) => <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mt-4 mb-2 first:mt-0">{children}</h3>,
    h2: ({ children }) => <h4 className="text-base font-bold text-gray-900 dark:text-gray-100 mt-4 mb-2 first:mt-0">{children}</h4>,
    h3: ({ children }) => <h5 className="text-sm font-bold text-gray-900 dark:text-gray-100 mt-3 mb-1.5 first:mt-0">{children}</h5>,
    h4: ({ children }) => <h6 className="text-sm font-semibold text-gray-800 dark:text-gray-200 mt-3 mb-1.5 first:mt-0">{children}</h6>,
    h5: ({ children }) => <h6 className="text-sm font-semibold text-gray-800 dark:text-gray-200 mt-3 mb-1.5 first:mt-0">{children}</h6>,
    h6: ({ children }) => <h6 className="text-sm font-semibold text-gray-800 dark:text-gray-200 mt-3 mb-1.5 first:mt-0">{children}</h6>,
    p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0">{children}</p>,
    strong: ({ children }) => <strong className="font-bold text-gray-900 dark:text-gray-50">{children}</strong>,
    del: ({ children }) => <del className="text-gray-500 dark:text-gray-500">{children}</del>,
    ul: ({ className, children }) => (
        <ul className={`my-2 space-y-1 ${className?.includes("contains-task-list") ? "list-none pl-1" : "list-disc pl-5"}`}>{children}</ul>
    ),
    ol: ({ children, start }) => <ol start={start} className="my-2 space-y-1 list-decimal pl-5">{children}</ol>,
    li: ({ node, className, children }) => {
        const item = <li className={`marker:text-gray-400 dark:marker:text-gray-500 ${className?.includes("task-list-item") ? "list-none" : ""}`}>{children}</li>;
        const line = node?.position?.start.line;
        return className?.includes("task-list-item") && line !== undefined
            ? <TaskLineContext.Provider value={line}>{item}</TaskLineContext.Provider>
            : item;
    },
    input: ({ type, checked }) =>
        type === "checkbox" ? <TaskCheckbox checked={Boolean(checked)} onToggleTask={onToggleTask} /> : null,
    blockquote: ({ children }) => (
        <blockquote className="my-2 pl-3 border-l-2 border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400">{children}</blockquote>
    ),
    code: ({ children }) => (
        <code className="px-1 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-[0.85em] font-mono text-gray-800 dark:text-gray-200">{children}</code>
    ),
    pre: ({ children }) => (
        <pre className="my-2 p-3 rounded-xl bg-gray-100 dark:bg-gray-800 overflow-x-auto text-xs font-mono [&_code]:p-0 [&_code]:bg-transparent">{children}</pre>
    ),
    // Unsafe URLs (javascript: and the like) come through emptied by
    // react-markdown's default URL check: shown as plain text then.
    a: ({ href, children }) =>
        href ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className="text-red-600 dark:text-red-400 underline underline-offset-2 decoration-red-300 dark:decoration-red-800 hover:decoration-current break-words">
                {children}
            </a>
        ) : <span>{children}</span>,
    // Images are never loaded, so a note can't pull in outside content.
    img: ({ alt }) => (alt ? <span className="text-gray-500 dark:text-gray-400">{alt}</span> : null),
    table: ({ children }) => (
        <div className="my-2 overflow-x-auto">
            <table className="text-xs border-collapse">{children}</table>
        </div>
    ),
    th: ({ children }) => <th className="px-2 py-1 border border-gray-200 dark:border-gray-700 font-semibold text-left bg-gray-50 dark:bg-gray-800/60">{children}</th>,
    td: ({ children }) => <td className="px-2 py-1 border border-gray-200 dark:border-gray-700">{children}</td>,
    hr: () => <hr className="my-3 border-gray-200 dark:border-gray-700" />,
});

// A note's Markdown, rendered in the app's style. No raw HTML plugin: HTML
// in a note shows as text. remark-breaks keeps single line breaks, so notes
// written as plain text before Markdown look the same as they did.
export const NoteMarkdown = ({ content, onToggleTask, className = "" }: NoteMarkdownProps): ReactNode => (
    <div className={`text-sm leading-relaxed text-gray-700 dark:text-gray-200 break-words ${className}`}>
        <Markdown remarkPlugins={[remarkGfm, remarkBreaks]} components={components(onToggleTask)}>
            {content}
        </Markdown>
    </div>
);
