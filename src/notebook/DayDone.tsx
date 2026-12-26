import { useEffect, useState } from "react";
import { PenCheck } from "../components/PenCheck";

// The large check drawn over the page when the last task is done.
export const DayDone = ({ trigger }: { trigger: number }) => {
    const [lastTrigger, setLastTrigger] = useState(trigger);
    const [isVisible, setIsVisible] = useState(false);
    if (trigger !== lastTrigger) {
        setLastTrigger(trigger);
        setIsVisible(true);
    }
    useEffect(() => {
        if (!isVisible) return;
        const timer = setTimeout(() => setIsVisible(false), 1800);
        return () => clearTimeout(timer);
    }, [isVisible, trigger]);

    if (!isVisible) return null;
    return (
        <div data-testid="day-done" className="fixed inset-0 z-[80] flex items-center justify-center pointer-events-none">
            <PenCheck key={trigger} animate delay="0.35s" duration="0.6s" className="w-[min(60vw,28rem)]" />
        </div>
    );
};
