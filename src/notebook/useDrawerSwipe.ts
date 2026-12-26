import { useRef, useState, type TouchEvent } from "react";

export const DRAWER_WIDTH = 280;
const COMMIT_RATIO = 0.3;
const START_PX = 10;

// The index on phones; dragged in from the screen's left edge and back out.
export const useDrawerSwipe = (isOpen: boolean, onOpen: () => void, onClose: () => void) => {
    const startRef = useRef<{ x: number; y: number } | null>(null);
    // How far the drawer is from fully open while a finger has it.
    const [offset, setOffset] = useState<number | null>(null);

    const onTouchStart = (e: TouchEvent) => {
        startRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const onTouchMove = (e: TouchEvent) => {
        if (!startRef.current) return;
        const deltaX = e.touches[0].clientX - startRef.current.x;
        const deltaY = e.touches[0].clientY - startRef.current.y;
        // Only a clear drag the right way, so scrolling the index isn't one.
        if (offset === null && ((isOpen ? deltaX > 0 : deltaX < 0) || Math.abs(deltaX) < START_PX || Math.abs(deltaX) < Math.abs(deltaY))) return;
        setOffset(Math.min(0, Math.max(-DRAWER_WIDTH, (isOpen ? 0 : -DRAWER_WIDTH) + deltaX)));
    };
    const onTouchEnd = () => {
        if (offset !== null) {
            if (isOpen && offset < -DRAWER_WIDTH * COMMIT_RATIO) onClose();
            if (!isOpen && offset > -DRAWER_WIDTH * (1 - COMMIT_RATIO)) onOpen();
        }
        startRef.current = null;
        setOffset(null);
    };

    return { offset, handlers: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: onTouchEnd } };
};
