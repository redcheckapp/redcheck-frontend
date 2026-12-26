// The value a datetime-local input expects, in local time. Empty for no date.
export const toDatetimeLocal = (deadline: string | null): string => {
    if (!deadline) return "";
    const d = new Date(deadline);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
};

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

// Whole calendar days, not hours. Rounded because a day can last 23 or 25.
const daysUntil = (date: Date, now: Date) => Math.round((startOfDay(date).getTime() - startOfDay(now).getTime()) / 86400000);

export type Urgency = "overdue" | "today" | "tomorrow" | "dayAfter" | "later";

export const deadlineUrgency = (deadline: string, now: Date): Urgency => {
    const days = daysUntil(new Date(deadline), now);
    if (days < 0) return "overdue";
    return (["today", "tomorrow", "dayAfter"] as const)[days] ?? "later";
};

// A deadline as short as it can be said; "Today, 18:00", "Friday, 9:00" within
// the week and "12 Jan" after that. Midnight means it has no time.
export const describeDeadline = (
    deadline: string,
    now: Date,
    words: { today: string; tomorrow: string; dayAfter: string },
    locale: string
): string => {
    const date = new Date(deadline);
    const days = daysUntil(date, now);
    const hasTime = date.getHours() !== 0 || date.getMinutes() !== 0;

    let day: string;
    if (days === 0) day = words.today;
    else if (days === 1) day = words.tomorrow;
    else if (days === 2) day = words.dayAfter;
    else if (days > 2 && days < 7) {
        const name = date.toLocaleDateString(locale, { weekday: "long" });
        day = name.charAt(0).toUpperCase() + name.slice(1);
    } else {
        day = date.toLocaleDateString(locale, {
            day: "numeric", month: "short", ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
        });
    }
    return hasTime ? `${day}, ${date.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })}` : day;
};
