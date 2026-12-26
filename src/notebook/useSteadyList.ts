import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";

const MOVE_MS = 300;

// From the page's edge and ignoring transforms, so a move in progress
// doesn't change it.
const pageLeft = (element: HTMLElement) => {
    let left = 0;
    for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) left += node.offsetLeft;
    return left;
};

// Keeps the reader's place when the list goes between planning and Focus Mode.
// The new layout is applied at once; what was on top of the list stays there,
// and the whole section slides from where it was.
export const useSteadyList = (
    sectionRef: RefObject<HTMLElement | null>,
    scrollRef: RefObject<HTMLElement | null>,
    contentRef: RefObject<HTMLElement | null>,
    roomy: boolean
) => {
    const last = useRef<{ roomy: boolean; left: number | null; anchor: HTMLElement | null; offset: number }>({ roomy, left: null, anchor: null, offset: 0 });

    const rememberPlace = useCallback(() => {
        const scroller = scrollRef.current;
        if (!scroller?.offsetWidth) return;
        const top = scroller.getBoundingClientRect().top;
        const anchor = scroller.scrollTop < 8 ? undefined
            : [...scroller.querySelectorAll<HTMLElement>("[data-anchor]")].find(row => row.getBoundingClientRect().bottom > top);
        last.current.anchor = anchor ?? null;
        last.current.offset = anchor ? anchor.getBoundingClientRect().top - top : 0;
    }, [scrollRef]);

    useLayoutEffect(() => {
        const [section, scroller, content] = [sectionRef.current, scrollRef.current, contentRef.current];
        if (!section || !scroller?.offsetWidth || !content) return;
        const before = last.current;
        const left = pageLeft(content);

        if (before.roomy !== roomy) {
            if (before.anchor?.isConnected) {
                scroller.scrollTop += before.anchor.getBoundingClientRect().top - scroller.getBoundingClientRect().top - before.offset;
            }
            if (before.left !== null && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                section.animate(
                    [{ transform: `translateX(${before.left - left}px)` }, { transform: "none" }],
                    { duration: MOVE_MS, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
                );
            }
        }
        last.current = { ...before, roomy, left };
        rememberPlace();
    });

    return rememberPlace;
};
