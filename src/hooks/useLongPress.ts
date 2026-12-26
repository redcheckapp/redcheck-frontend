import { useEffect, useRef, type TouchEvent } from "react";
import { triggerHapticFeedback } from "../utils/feedback";

const LONG_PRESS_MS = 500;
const MOVE_THRESHOLD_PX = 10;

// Press and hold on touch, as in a photo gallery. Moving the finger means a
// scroll or a swipe, so it cancels the hold.
export const useLongPress = (onLongPress: () => void, disabled = false) => {
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const startRef = useRef({ x: 0, y: 0 });

    const cancel = () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = null;
    };
    useEffect(() => () => {
        if (timerRef.current) clearTimeout(timerRef.current);
    }, []);

    return {
        onTouchStart: (e: TouchEvent) => {
            if (disabled) return;
            startRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            timerRef.current = setTimeout(() => {
                timerRef.current = null;
                if (localStorage.getItem("taskFeedbackEnabled") !== "false") triggerHapticFeedback();
                onLongPress();
            }, LONG_PRESS_MS);
        },
        onTouchMove: (e: TouchEvent) => {
            const { clientX, clientY } = e.touches[0];
            if (Math.abs(clientX - startRef.current.x) > MOVE_THRESHOLD_PX || Math.abs(clientY - startRef.current.y) > MOVE_THRESHOLD_PX) cancel();
        },
        onTouchEnd: cancel,
        onTouchCancel: cancel,
    };
};
