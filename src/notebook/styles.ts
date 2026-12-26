import type { Urgency } from "../utils/deadlines";

// The few looks Cuaderno repeats. Colors are the tokens of index.css, except
// for urgency and priority; rules at 12%, quiet text at 64%, radius 3px.

export const RULE = "border-mesa/12 dark:border-papel/12";
export const QUIET = "text-mesa/64 dark:text-papel/64";

// How close a deadline is, with Legacy's colors. They are what tells the person
// what to do first, so they are the only loud thing in a row.
const label = "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] font-semibold leading-5";
export const URGENCY_LABEL: Record<Urgency, string> = {
    overdue: `${label} bg-boli text-papel`,
    today: `${label} bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-300`,
    tomorrow: `${label} bg-yellow-100 text-yellow-900 dark:bg-yellow-900/40 dark:text-yellow-300`,
    dayAfter: `${label} bg-green-100 text-green-900 dark:bg-green-900/40 dark:text-green-300`,
    later: "leading-5 py-0.5",
};
export const PRIORITY_LABEL = {
    HIGH: `${label} bg-orange-100 text-orange-900 dark:bg-orange-900/40 dark:text-orange-300`,
    LOW: `${label} bg-mesa/8 dark:bg-papel/10`,
};

export const NO_SCROLLBAR = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

// One rule between tasks and one under each group's heading. Lines anywhere
// else, such as under every line of text, saturate the page.
export const DIVIDED = "divide-y divide-mesa/12 dark:divide-papel/12";
export const groupGap = (roomy: boolean) => (roomy ? "h-8" : "h-4");
export const groupHeading = (roomy: boolean) => `font-bold border-b ${RULE} ${roomy ? "pb-1 text-xl leading-8" : "py-1 text-base leading-7"}`;

const button ="inline-flex items-center justify-center gap-2 min-h-11 md:min-h-9 px-3 rounded-[3px] text-sm font-semibold whitespace-nowrap transition-colors disabled:opacity-40 disabled:pointer-events-none";

// Red, for the one main action of a form or an empty state.
export const primaryButton = `${button} bg-boli text-papel hover:bg-boli/88`;
export const strongButton = `${button} bg-mesa text-papel dark:bg-papel dark:text-mesa hover:bg-mesa/88 dark:hover:bg-papel/88`;
export const outlineButton = `${button} border border-mesa/24 dark:border-papel/24 hover:bg-mesa/6 dark:hover:bg-papel/8`;
export const quietButton = `${button} ${QUIET} hover:text-mesa dark:hover:text-papel hover:bg-mesa/6 dark:hover:bg-papel/8`;

export const iconButton = `inline-flex items-center justify-center shrink-0 w-11 h-11 md:w-8 md:h-8 rounded-[3px] ${QUIET} hover:text-mesa dark:hover:text-papel hover:bg-mesa/6 dark:hover:bg-papel/8 transition-colors`;

export const field = "w-full min-h-11 md:min-h-10 px-3 rounded-[3px] border border-mesa/24 dark:border-papel/24 bg-papel dark:bg-mesa text-base [color-scheme:light] dark:[color-scheme:dark] disabled:opacity-50";

// Menus and other things that really float.
export const floating = `rounded-[4px] border ${RULE} bg-papel dark:bg-carpeta text-mesa dark:text-papel shadow-xl`;

// The text color at 8%, with a border that takes no space.
export const selected = "bg-mesa/8 dark:bg-papel/8 ring-1 ring-inset ring-mesa/32 dark:ring-papel/32";
