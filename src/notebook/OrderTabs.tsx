import { useText } from "./text";

export type ListOrder = "subject" | "plan";

interface OrderTabsProps {
    order: ListOrder;
    onChange: (order: ListOrder) => void;
    // A plan arrived and nobody has opened it yet.
    planUnread: boolean;
}

export const OrderTabs = ({ order, onChange, planUnread }: OrderTabsProps) => {
    const { t } = useText();
    const tab = (value: ListOrder, label: string) => (
        <button
            type="button"
            onClick={() => onChange(value)}
            aria-pressed={order === value}
            className={`relative min-h-11 md:min-h-9 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${
                order === value
                    ? "border-current"
                    : "border-transparent text-mesa/64 dark:text-papel/64 hover:text-mesa dark:hover:text-papel"
            }`}
        >
            {label}
            {value === "plan" && planUnread && (
                <span role="status" className="absolute top-1.5 -right-2.5 w-2 h-2 rounded-full bg-boli">
                    <span className="sr-only">{t.planUnread}</span>
                </span>
            )}
        </button>
    );
    return (
        <div role="group" aria-label={t.order} className="flex gap-4">
            {tab("subject", t.bySubject)}
            {tab("plan", t.byPlan)}
        </div>
    );
};
